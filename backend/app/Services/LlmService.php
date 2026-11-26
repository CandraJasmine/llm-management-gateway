<?php

namespace App\Services;

use App\Models\LlmModel;
use App\Models\LlmUsageLog;
use App\Models\User;
use App\Models\UserLlmAccess;
use Exception;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class LlmService
{
    /**
     * Handle user chat request via proxy gateway
     */
    public function handleChat(User $user, string $modelCode, array $messages, array $options = []): array
    {
        $startTime = microtime(true);

        // 1. Verify model exists & is active
        $model = LlmModel::where('model_code', $modelCode)->where('is_active', true)->first();
        if (!$model) {
            $this->logUsage($user->id, null, $modelCode, 0, 0, 'failed', 0, "Model '{$modelCode}' tidak ditemukan atau nonaktif.");
            return [
                'success' => false,
                'status'  => 404,
                'message' => "Model '{$modelCode}' tidak tersedia.",
            ];
        }

        // 2. Verify user access
        $access = $user->getAccessForModel($modelCode);
        if (!$access) {
            $this->logUsage($user->id, $model->id, $modelCode, 0, 0, 'forbidden', 0, "Pengguna tidak memiliki hak akses ke model.");
            return [
                'success' => false,
                'status'  => 403,
                'message' => "Akses Ditolak: Anda tidak memiliki izin untuk menggunakan model {$model->name}.",
            ];
        }

        // 3. Verify limitations (Daily Request Limit)
        $access->checkAndResetDailyUsage();
        if (!$access->canMakeRequest()) {
            $this->logUsage($user->id, $model->id, $modelCode, 0, 0, 'rate_limited', 0, "Limit request harian habis.");
            return [
                'success' => false,
                'status'  => 429,
                'message' => "Limitasi Tercapai: Anda telah menggunakan {$access->daily_requests_used} dari maksimal {$access->daily_request_limit} request hari ini.",
                'limits'  => $this->formatLimits($access),
            ];
        }

        // 4. Verify limitations (Monthly Token Quota)
        if (!$access->hasTokenQuota()) {
            $this->logUsage($user->id, $model->id, $modelCode, 0, 0, 'rate_limited', 0, "Kuota token bulanan habis.");
            return [
                'success' => false,
                'status'  => 429,
                'message' => "Limitasi Tercapai: Kuota token bulanan Anda telah habis ({$access->monthly_tokens_used}/{$access->monthly_token_limit} token).",
                'limits'  => $this->formatLimits($access),
            ];
        }

        // 5. Send request to internal AI server
        $endpoint = $model->api_endpoint ?: (config('llm.internal.base_url') . '/api/chat');
        $apiKey = config('llm.internal.api_key');
        $timeout = config('llm.internal.timeout', 60);

        try {
            $requestPayload = [
                'model'    => $model->model_code,
                'messages' => $messages,
                'stream'   => false,
            ];

            $httpClient = Http::timeout($timeout);
            if (!empty($apiKey)) {
                $httpClient = $httpClient->withToken($apiKey);
            }

            $response = $httpClient->post($endpoint, $requestPayload);
            $responseTimeMs = (int) round((microtime(true) - $startTime) * 1000);

            if ($response->failed()) {
                $errorMsg = "Server AI Error ({$response->status()}): " . $response->body();
                Log::error("LLM Gateway request failed: " . $errorMsg);
                $this->logUsage($user->id, $model->id, $modelCode, 0, 0, 'failed', $responseTimeMs, $errorMsg);

                return [
                    'success' => false,
                    'status'  => 502,
                    'message' => "Gagal menghubungi server AI internal: " . ($response->json('error') ?? $response->reason()),
                ];
            }

            $responseData = $response->json();

            // Extract content and tokens (Supports Ollama format and OpenAI format)
            $content = '';
            if (isset($responseData['message']['content'])) {
                // Native Ollama
                $content = $responseData['message']['content'];
            } elseif (isset($responseData['choices'][0]['message']['content'])) {
                // OpenAI compatible format
                $content = $responseData['choices'][0]['message']['content'];
            } else {
                $content = json_encode($responseData);
            }

            // Extract tokens
            $promptTokens = $responseData['prompt_eval_count'] ?? ($responseData['usage']['prompt_tokens'] ?? 0);
            $completionTokens = $responseData['eval_count'] ?? ($responseData['usage']['completion_tokens'] ?? 0);
            $totalTokens = $responseData['total_tokens'] ?? ($promptTokens + $completionTokens);

            // Fallback estimation if remote provider didn't return token stats
            if ($totalTokens === 0) {
                // Rough estimate: ~4 chars per token
                $promptText = collect($messages)->pluck('content')->implode(' ');
                $promptTokens = max(1, (int) round(strlen($promptText) / 4));
                $completionTokens = max(1, (int) round(strlen($content) / 4));
                $totalTokens = $promptTokens + $completionTokens;
            }

            // 6. Record usage & decrement limits
            $access->recordUsage($totalTokens);
            $this->logUsage($user->id, $model->id, $modelCode, $promptTokens, $completionTokens, 'success', $responseTimeMs);

            return [
                'success' => true,
                'status'  => 200,
                'data'    => [
                    'model'   => $model->model_code,
                    'message' => [
                        'role'    => 'assistant',
                        'content' => $content,
                    ],
                    'usage' => [
                        'prompt_tokens'            => $promptTokens,
                        'completion_tokens'        => $completionTokens,
                        'total_tokens'             => $totalTokens,
                        'daily_requests_used'      => $access->daily_requests_used,
                        'daily_request_limit'      => $access->daily_request_limit,
                        'daily_requests_remaining' => max(0, $access->daily_request_limit - $access->daily_requests_used),
                        'monthly_tokens_used'      => $access->monthly_tokens_used,
                        'monthly_token_limit'      => $access->monthly_token_limit,
                        'monthly_tokens_remaining' => max(0, $access->monthly_token_limit - $access->monthly_tokens_used),
                        'response_time_ms'         => $responseTimeMs,
                    ],
                ],
            ];
        } catch (Exception $e) {
            $responseTimeMs = (int) round((microtime(true) - $startTime) * 1000);
            $errorMsg = $e->getMessage();
            Log::error("LLM Gateway exception: " . $errorMsg);

            // Jika server kantor tidak terjangkau (misal saat testing di rumah) dan mock_offline aktif
            if (config('llm.mock_offline', true)) {
                $lastMsg = end($messages)['content'] ?? 'Halo';
                $content = "Halo {$user->name}! Saya model {$model->name} ({$modelCode}). Pesan Anda: \"{$lastMsg}\" berhasil diterima oleh Gateway Laravel menggunakan Bearer Token pribadi Anda. (Catatan: Ini respon simulasi karena IP 10.20.0.87 berada di jaringan kantor)";

                $promptText = collect($messages)->pluck('content')->implode(' ');
                $promptTokens = max(1, (int) round(strlen($promptText) / 4));
                $completionTokens = max(1, (int) round(strlen($content) / 4));
                $totalTokens = $promptTokens + $completionTokens;

                $access->recordUsage($totalTokens);
                $this->logUsage($user->id, $model->id, $modelCode, $promptTokens, $completionTokens, 'success', $responseTimeMs);

                return [
                    'success' => true,
                    'status'  => 200,
                    'data'    => [
                        'model'   => $model->model_code,
                        'message' => [
                            'role'    => 'assistant',
                            'content' => $content,
                        ],
                        'usage' => [
                            'prompt_tokens'            => $promptTokens,
                            'completion_tokens'        => $completionTokens,
                            'total_tokens'             => $totalTokens,
                            'daily_requests_used'      => $access->daily_requests_used,
                            'daily_request_limit'      => $access->daily_request_limit,
                            'daily_requests_remaining' => max(0, $access->daily_request_limit - $access->daily_requests_used),
                            'monthly_tokens_used'      => $access->monthly_tokens_used,
                            'monthly_token_limit'      => $access->monthly_token_limit,
                            'monthly_tokens_remaining' => max(0, $access->monthly_token_limit - $access->monthly_tokens_used),
                            'response_time_ms'         => $responseTimeMs,
                            'offline_fallback'         => true,
                        ],
                    ],
                ];
            }

            $this->logUsage($user->id, $model->id, $modelCode, 0, 0, 'failed', $responseTimeMs, $errorMsg);

            return [
                'success' => false,
                'status'  => 500,
                'message' => "Kesalahan saat memproses request AI: " . $errorMsg,
            ];
        }
    }

    /**
     * Get user's permitted models with limit info
     */
    public function getUserAccessOverview(User $user): array
    {
        $accesses = UserLlmAccess::with('llmModel')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->get();

        return $accesses->map(function (UserLlmAccess $access) {
            $access->checkAndResetDailyUsage();
            return [
                'access_id'                => $access->id,
                'model_id'                 => $access->llm_model_id,
                'model_name'               => $access->llmModel->name,
                'model_code'               => $access->llmModel->model_code,
                'provider'                 => $access->llmModel->provider,
                'description'              => $access->llmModel->description,
                'daily_request_limit'      => $access->daily_request_limit,
                'daily_requests_used'      => $access->daily_requests_used,
                'daily_requests_remaining' => max(0, $access->daily_request_limit - $access->daily_requests_used),
                'monthly_token_limit'      => $access->monthly_token_limit,
                'monthly_tokens_used'      => $access->monthly_tokens_used,
                'monthly_tokens_remaining' => max(0, $access->monthly_token_limit - $access->monthly_tokens_used),
                'last_used_at'             => $access->last_used_at?->toIso8601String(),
                'is_active'                => $access->is_active,
            ];
        })->toArray();
    }

    private function formatLimits(UserLlmAccess $access): array
    {
        return [
            'daily_request_limit'      => $access->daily_request_limit,
            'daily_requests_used'      => $access->daily_requests_used,
            'daily_requests_remaining' => max(0, $access->daily_request_limit - $access->daily_requests_used),
            'monthly_token_limit'      => $access->monthly_token_limit,
            'monthly_tokens_used'      => $access->monthly_tokens_used,
            'monthly_tokens_remaining' => max(0, $access->monthly_token_limit - $access->monthly_tokens_used),
        ];
    }

    private function logUsage(
        int $userId,
        ?int $modelId,
        string $modelCode,
        int $promptTokens,
        int $completionTokens,
        string $status,
        int $responseTimeMs = 0,
        ?string $errorMessage = null
    ): void {
        try {
            LlmUsageLog::create([
                'user_id'           => $userId,
                'llm_model_id'      => $modelId,
                'model_requested'   => $modelCode,
                'prompt_tokens'     => $promptTokens,
                'completion_tokens' => $completionTokens,
                'total_tokens'      => $promptTokens + $completionTokens,
                'status'            => $status,
                'response_time_ms'  => $responseTimeMs,
                'error_message'     => $errorMessage,
            ]);
        } catch (Exception $e) {
            Log::warning("Could not write LLM usage log: " . $e->getMessage());
        }
    }
}

