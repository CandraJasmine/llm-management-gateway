import { apiClient } from './client';
import type { ApiResponse } from '../types/api';
import type {
  LlmModel,
  UserLlmAccessOverview,
  UserLlmAccessRule,
  LlmUsageLogItem,
  ChatMessage,
  ChatResponseData,
} from '../types/llm';

export const llmApi = {
  // --- User-Facing Methods (Uses User's Sanctum Bearer Token) ---
  
  /**
   * Fetch current user's permitted models & quota usage
   */
  getMyAccess: async (): Promise<ApiResponse<UserLlmAccessOverview[]>> => {
    return apiClient.get<UserLlmAccessOverview[]>('/v1/llm/my-access');
  },

  /**
   * Send a chat prompt through the LLM gateway
   */
  chat: async (
    model: string,
    messages: ChatMessage[]
  ): Promise<ApiResponse<ChatResponseData>> => {
    return apiClient.post<ChatResponseData>('/v1/llm/chat', {
      model,
      messages,
    });
  },

  // --- Admin-Facing Methods (Role: super-admin or admin) ---

  /**
   * Fetch all registered LLM models
   */
  getModels: async (): Promise<ApiResponse<LlmModel[]>> => {
    return apiClient.get<LlmModel[]>('/v1/admin/llm/models');
  },

  /**
   * Register a new LLM model
   */
  createModel: async (data: {
    name: string;
    model_code: string;
    provider?: string;
    api_endpoint?: string;
    description?: string;
    is_active?: boolean;
  }): Promise<ApiResponse<LlmModel>> => {
    return apiClient.post<LlmModel>('/v1/admin/llm/models', data);
  },

  /**
   * Update an existing LLM model
   */
  updateModel: async (
    id: number,
    data: Partial<LlmModel>
  ): Promise<ApiResponse<LlmModel>> => {
    return apiClient.put<LlmModel>(`/v1/admin/llm/models/${id}`, data);
  },

  /**
   * Delete an LLM model
   */
  deleteModel: async (id: number): Promise<ApiResponse<null>> => {
    return apiClient.delete<null>(`/v1/admin/llm/models/${id}`);
  },

  /**
   * Get all user access permissions & limits across the system
   */
  getUserAccesses: async (): Promise<ApiResponse<UserLlmAccessRule[]>> => {
    return apiClient.get<UserLlmAccessRule[]>('/v1/admin/llm/user-access');
  },

  /**
   * Assign or update a user's model access & limits
   */
  assignUserAccess: async (data: {
    user_id: number;
    llm_model_id: number;
    daily_request_limit: number;
    monthly_token_limit: number;
    is_active?: boolean;
  }): Promise<ApiResponse<UserLlmAccessRule>> => {
    return apiClient.post<UserLlmAccessRule>('/v1/admin/llm/user-access', data);
  },

  /**
   * Reset user's daily & monthly usage counters
   */
  resetUserUsage: async (accessId: number): Promise<ApiResponse<UserLlmAccessRule>> => {
    return apiClient.post<UserLlmAccessRule>(`/v1/admin/llm/user-access/${accessId}/reset`);
  },

  /**
   * Revoke a user's model access
   */
  revokeUserAccess: async (accessId: number): Promise<ApiResponse<null>> => {
    return apiClient.delete<null>(`/v1/admin/llm/user-access/${accessId}`);
  },

  /**
   * Get paginated audit/usage logs
   */
  getUsageLogs: async (userId?: number): Promise<ApiResponse<{ data: LlmUsageLogItem[]; total: number }>> => {
    return apiClient.get<{ data: LlmUsageLogItem[]; total: number }>(
      '/v1/admin/llm/logs',
      userId ? { params: { user_id: userId } } : undefined
    );
  },
};

