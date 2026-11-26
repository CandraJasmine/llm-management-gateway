<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\LlmManagementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LlmAdminController extends Controller
{
    public function __construct(
        private LlmManagementService $managementService
    ) {}

    /**
     * List all models
     * GET /api/v1/admin/llm/models
     */
    public function models(): JsonResponse
    {
        $models = $this->managementService->getAllModels();
        return $this->success($models, 'Daftar model LLM berhasil diambil.');
    }

    /**
     * Create a new model
     * POST /api/v1/admin/llm/models
     */
    public function storeModel(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'         => ['required', 'string', 'max:255'],
            'model_code'   => ['required', 'string', 'max:255', 'unique:llm_models,model_code'],
            'provider'     => ['nullable', 'string', 'max:100'],
            'api_endpoint' => ['nullable', 'string', 'max:500'],
            'description'  => ['nullable', 'string'],
            'is_active'    => ['nullable', 'boolean'],
        ]);

        $model = $this->managementService->createModel($validated);
        return $this->success($model, 'Model LLM baru berhasil didaftarkan.', 201);
    }

    /**
     * Update model
     * PUT /api/v1/admin/llm/models/{id}
     */
    public function updateModel(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'name'         => ['sometimes', 'required', 'string', 'max:255'],
            'model_code'   => ['sometimes', 'required', 'string', 'max:255', 'unique:llm_models,model_code,' . $id],
            'provider'     => ['nullable', 'string', 'max:100'],
            'api_endpoint' => ['nullable', 'string', 'max:500'],
            'description'  => ['nullable', 'string'],
            'is_active'    => ['sometimes', 'boolean'],
        ]);

        $model = $this->managementService->updateModel($id, $validated);
        return $this->success($model, 'Data model LLM berhasil diperbarui.');
    }

    /**
     * Delete model
     * DELETE /api/v1/admin/llm/models/{id}
     */
    public function destroyModel(int $id): JsonResponse
    {
        $this->managementService->deleteModel($id);
        return $this->success(null, 'Model LLM berhasil dihapus.');
    }

    /**
     * List all user access rules and limits
     * GET /api/v1/admin/llm/user-access
     */
    public function userAccesses(): JsonResponse
    {
        $accesses = $this->managementService->getAllUserAccesses();
        return $this->success($accesses, 'Data izin akses LLM pengguna berhasil diambil.');
    }

    /**
     * Assign or update user access to model with limits
     * POST /api/v1/admin/llm/user-access
     */
    public function assignUserAccess(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id'             => ['required', 'exists:users,id'],
            'llm_model_id'        => ['required', 'exists:llm_models,id'],
            'daily_request_limit' => ['required', 'integer', 'min:1'],
            'monthly_token_limit' => ['required', 'integer', 'min:100'],
            'is_active'           => ['nullable', 'boolean'],
        ]);

        $access = $this->managementService->assignOrUpdateUserAccess($validated);
        $access->load(['user:id,name,email', 'llmModel:id,name,model_code']);

        return $this->success($access, 'Hak akses dan limitasi pengguna berhasil diperbarui.');
    }

    /**
     * Reset user usage counters
     * POST /api/v1/admin/llm/user-access/{id}/reset
     */
    public function resetUsage(int $id): JsonResponse
    {
        $access = $this->managementService->resetUsage($id);
        return $this->success($access, 'Penghitung penggunaan berhasil direset.');
    }

    /**
     * Revoke user access
     * DELETE /api/v1/admin/llm/user-access/{id}
     */
    public function revokeUserAccess(int $id): JsonResponse
    {
        $this->managementService->revokeUserAccess($id);
        return $this->success(null, 'Hak akses pengguna ke model berhasil dicabut.');
    }

    /**
     * Get usage audit logs
     * GET /api/v1/admin/llm/logs
     */
    public function usageLogs(Request $request): JsonResponse
    {
        $userId = $request->query('user_id') ? (int) $request->query('user_id') : null;
        $logs = $this->managementService->getUsageLogs($userId, 50);

        return $this->success($logs, 'Log pemakaian LLM berhasil diambil.');
    }
}

