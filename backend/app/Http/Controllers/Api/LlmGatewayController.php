<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\LlmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LlmGatewayController extends Controller
{
    public function __construct(
        private LlmService $llmService
    ) {}

    /**
     * Get the logged-in user's LLM access list & remaining limits.
     * GET /api/v1/llm/my-access
     */
    public function myAccess(Request $request): JsonResponse
    {
        $overview = $this->llmService->getUserAccessOverview($request->user());

        return $this->success(
            data: $overview,
            message: 'Daftar akses LLM Anda berhasil diambil.'
        );
    }

    /**
     * Send a prompt/chat to LLM using user's Bearer token.
     * POST /api/v1/llm/chat
     *
     * Body format:
     * {
     *   "model": "qwen2.5:3b",
     *   "messages": [
     *     {"role": "user", "content": "Halo apa kabar?"}
     *   ]
     * }
     */
    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'model'      => ['required', 'string'],
            'messages'   => ['required', 'array', 'min:1'],
            'messages.*.role'    => ['required', 'string', 'in:system,user,assistant'],
            'messages.*.content' => ['required', 'string'],
        ]);

        $result = $this->llmService->handleChat(
            user: $request->user(),
            modelCode: $validated['model'],
            messages: $validated['messages']
        );

        if (!$result['success']) {
            return $this->error(
                errors: $result['limits'] ?? null,
                message: $result['message'],
                status: $result['status']
            );
        }

        return $this->success(
            data: $result['data'],
            message: 'Respon dari model berhasil diterima.'
        );
    }
}

