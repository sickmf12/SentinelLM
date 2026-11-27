export interface ClientApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  rawKeySecret?: string;
  maskedKey?: string;
  allowedModels: string[];
  createdAt: string;
  lastUsedAt?: string;
  status: 'active' | 'revoked';
}

export interface ModelScopeOption {
  id: string;
  name: string;
  provider: string;
  description: string;
  category: 'chat' | 'safety' | 'rag' | 'custom';
}

export const GATEWAY_MODELS: ModelScopeOption[] = [
  {
    id: '*',
    name: 'All Gateway Models (*)',
    provider: 'Global Wildcard',
    description: 'Unrestricted model access across all connected inference providers and pipelines.',
    category: 'custom',
  },
  {
    id: 'nvidia-chat',
    name: 'nvidia-chat (Nemotron 3.5 Lightning)',
    provider: 'NVIDIA NIM',
    description: 'High-throughput conversational LLM for reasoning and text completion.',
    category: 'chat',
  },
  {
    id: 'meta/llama-3.1-8b-instruct',
    name: 'meta/llama-3.1-8b-instruct',
    provider: 'NVIDIA NIM / Meta',
    description: 'General-purpose instruction-tuned 8B foundation model.',
    category: 'chat',
  },
  {
    id: 'nemotron-content-safety',
    name: 'nemotron-content-safety (Llama 3.1 8B)',
    provider: 'NVIDIA NIM',
    description: 'Specialized content safety and hate/violence/harassment moderation classifier.',
    category: 'safety',
  },
  {
    id: 'safety-guard-8b',
    name: 'safety-guard-8b (Prompt Safety Classifier)',
    provider: 'NVIDIA NIM',
    description: 'Prompt injection, jailbreak and adversarial attack detection classifier.',
    category: 'safety',
  },
  {
    id: 'rag-threat-intel',
    name: 'rag-threat-intel (BGE-M3 Retrieval)',
    provider: 'FastAPI / ChromaDB',
    description: '1024-dim dense and sparse threat intelligence retrieval pipeline.',
    category: 'rag',
  },
];

export interface ProbeResult {
  status: 'idle' | 'running' | 'success' | 'error';
  httpStatus?: number;
  latencyMs?: number;
  message?: string;
  requestId?: string;
  timestamp?: string;
  authVerdict?: 'AUTHORIZED' | 'DENIED_REVOKED' | 'UNAUTHENTICATED';
}
