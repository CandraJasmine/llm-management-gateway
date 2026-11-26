<?php

namespace App\Services;

use App\Models\LlmModel;
use App\Models\LlmUsageLog;
use App\Models\User;
use App\Models\UserLlmAccess;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;

class LlmManagementService
{
    /**
     * Get all registered LLM models
     */
    public function getAllModels(): Collection
    {
        return LlmModel::withCount('userAccesses')->get();
    }

    /**
     * Create a new LLM model
     */
    public function createModel(array $data): LlmModel
    {
        return LlmModel::create([
            'name'         => $data['name'],
            'model_code'   => $data['model_code'],
            'provider'     => $data['provider'] ?? 'internal_ollama',
            'api_endpoint' => $data['api_endpoint'] ?? null,
            'description'  => $data['description'] ?? null,
            'is_active'    => $data['is_active'] ?? true,
        ]);
    }

    /**
     * Update an existing LLM model
     */
    public function updateModel(int $id, array $data): LlmModel
    {
        $model = LlmModel::findOrFail($id);
        $model->update($data);
        return $model;
    }

    /**
     * Delete an LLM model
     */
    public function deleteModel(int $id): bool
    {
        $model = LlmModel::findOrFail($id);
        return $model->delete();
    }

    /**
     * Get all user accesses with related user and model details
     */
    public function getAllUserAccesses(): Collection
    {
        $accesses = UserLlmAccess::with(['user:id,name,email', 'llmModel:id,name,model_code,provider'])
            ->latest('updated_at')
            ->get();

        // Refresh daily usage counts if needed
        foreach ($accesses as $access) {
            $access->checkAndResetDailyUsage();
        }

        return $accesses;
    }

    /**
     * Assign or update user's access & limitation for a model
     */
    public function assignOrUpdateUserAccess(array $data): UserLlmAccess
    {
        $userId = (int) $data['user_id'];
        $modelId = (int) $data['llm_model_id'];

        return UserLlmAccess::updateOrCreate(
            ['user_id' => $userId, 'llm_model_id' => $modelId],
            [
                'daily_request_limit' => $data['daily_request_limit'] ?? 50,
                'monthly_token_limit' => $data['monthly_token_limit'] ?? 100000,
                'is_active'           => $data['is_active'] ?? true,
                'last_reset_date'     => Carbon::today()->toDateString(),
            ]
        );
    }

    /**
     * Reset usage counters for a user access
     */
    public function resetUsage(int $accessId): UserLlmAccess
    {
        $access = UserLlmAccess::findOrFail($accessId);
        $access->update([
            'daily_requests_used' => 0,
            'monthly_tokens_used' => 0,
            'last_reset_date'     => Carbon::today()->toDateString(),
        ]);
        return $access;
    }

    /**
     * Revoke access
     */
    public function revokeUserAccess(int $accessId): bool
    {
        $access = UserLlmAccess::findOrFail($accessId);
        return $access->delete();
    }

    /**
     * Get usage logs
     */
    public function getUsageLogs(?int $userId = null, int $perPage = 50)
    {
        $query = LlmUsageLog::with(['user:id,name,email', 'llmModel:id,name,model_code'])
            ->latest();

        if ($userId) {
            $query->where('user_id', $userId);
        }

        return $query->paginate($perPage);
    }
}

