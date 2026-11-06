import { LLMCompletionResponse, NormalizedLLMRequest, ProviderAdapter } from './types.ts';

export class OpenAICompatibleAdapter implements ProviderAdapter {
  public id = 'compatible';
  public name = 'OpenAI-Compatible / Local Endpoint';
  private customBaseUrl: string;
  private customApiKey: string;

  constructor(customBaseUrl?: string, customApiKey?: string) {
    this.customBaseUrl = customBaseUrl || process.env.COMPATIBLE_BASE_URL || 'http://localhost:11434/v1';
    this.customApiKey = customApiKey || process.env.COMPATIBLE_API_KEY || '';
  }

  public setEndpoint(url: string, key?: string) {
    // Basic SSRF protection
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Endpoint must use http or https protocol.');
    }
    this.customBaseUrl = url.replace(/\/+$/, '');
    if (key !== undefined) this.customApiKey = key;
  }

  public getEndpoint() {
    return this.customBaseUrl;
  }

  public isConfigured(): boolean {
    return Boolean(this.customBaseUrl);
  }

  public getSupportedFeatures() {
    return {
      streaming: false,
      tools: false,
      vision: false,
    };
  }

  public async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.customApiKey) headers['Authorization'] = `Bearer ${this.customApiKey}`;

      const res = await fetch(`${this.customBaseUrl}/models`, {
        headers,
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;

      if (res.ok) {
        return { ok: true, latencyMs, message: `Connected to compatible endpoint (${this.customBaseUrl}).` };
      }
      return { ok: false, latencyMs, message: `Endpoint returned HTTP ${res.status}.` };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, latencyMs, message: `Could not reach ${this.customBaseUrl}: ${msg}` };
    }
  }

  public async generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse> {
    const start = Date.now();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.customApiKey) headers['Authorization'] = `Bearer ${this.customApiKey}`;

    const res = await fetch(`${this.customBaseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Compatible endpoint error (${res.status}): ${err.slice(0, 200)}`);
    }

    const data = await res.json();
    return {
      id: data.id || `chatcmpl-compat-${Date.now()}`,
      model: request.model,
      created: data.created || Math.floor(Date.now() / 1000),
      choices: data.choices || [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: data.message?.content || data.response || 'Completion received.',
          },
          finish_reason: 'stop',
        },
      ],
      usage: data.usage,
      provider: 'Compatible / Local LLM',
      latencyMs,
    };
  }
}
