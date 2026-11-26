export interface LlmModel {
  id: number;
  name: string;
  model_code: string;
  provider: string;
  api_endpoint?: string | null;
  description?: string | null;
  is_active: boolean;
  user_accesses_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface UserLlmAccessOverview {
  access_id: number;
  model_id: number;
  model_name: string;
  model_code: string;
  provider: string;
  description?: string | null;
  daily_request_limit: number;
  daily_requests_used: number;
  daily_requests_remaining: number;
  monthly_token_limit: number;
  monthly_tokens_used: number;
  monthly_tokens_remaining: number;
  last_used_at?: string | null;
  is_active: boolean;
}

export interface UserLlmAccessRule {
  id: number;
  user_id: number;
  llm_model_id: number;
  daily_request_limit: number;
  daily_requests_used: number;
  monthly_token_limit: number;
  monthly_tokens_used: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
  llm_model?: {
    id: number;
    name: string;
    model_code: string;
    provider: string;
  };
}

export interface LlmUsageLogItem {
  id: number;
  user_id: number;
  llm_model_id?: number | null;
  model_requested: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  status: 'success' | 'forbidden' | 'rate_limited' | 'failed';
  response_time_ms?: number | null;
  error_message?: string | null;
  created_at: string;
  user?: {
    id: number;
    name: string;
    email: string;
  };
  llm_model?: {
    id: number;
    name: string;
    model_code: string;
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatUsageStats {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  daily_requests_used: number;
  daily_request_limit: number;
  daily_requests_remaining: number;
  monthly_tokens_used: number;
  monthly_token_limit: number;
  monthly_tokens_remaining: number;
  response_time_ms: number;
}

export interface ChatResponseData {
  model: string;
  message: {
    role: 'assistant';
    content: string;
  };
  usage: ChatUsageStats;
}

