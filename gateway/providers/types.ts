import { ChatMessage } from '../core/types.ts';

export interface NormalizedLLMRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  tools?: unknown[];
}

export interface LLMCompletionResponse {
  id: string;
  model: string;
  created: number;
  choices: Array<{
    index: number;
    message: {
      role: 'assistant';
      content: string;
      tool_calls?: unknown[];
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  provider: string;
  latencyMs: number;
}

export interface ProviderAdapter {
  id: string;
  name: string;
  isConfigured(): boolean;
  generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse>;
  testConnection(model?: string): Promise<{ ok: boolean; latencyMs: number; message: string; model?: string; httpStatus?: number; status?: 'online' | 'offline' | 'unconfigured' }>;
  getSupportedFeatures(): { streaming: boolean; tools: boolean; vision: boolean };
}
