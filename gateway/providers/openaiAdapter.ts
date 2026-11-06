import { LLMCompletionResponse, NormalizedLLMRequest, ProviderAdapter } from './types.ts';

export class OpenAIAdapter implements ProviderAdapter {
  public id = 'openai';
  public name = 'OpenAI';
  private baseUrl = 'https://api.openai.com/v1';

  private getApiKey(): string | undefined {
    return process.env.OPENAI_API_KEY;
  }

  public isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key.trim() !== '' && !key.includes('MY_OPENAI_API_KEY'));
  }

  public getSupportedFeatures() {
    return {
      streaming: true,
      tools: true,
      vision: true,
    };
  }

  public async testConnection(): Promise<{ ok: boolean; latencyMs: number; message: string }> {
    if (!this.isConfigured()) {
      return { ok: false, latencyMs: 0, message: 'Not Configured: Set OPENAI_API_KEY in server environment.' };
    }

    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(`${this.baseUrl}/models`, {
        headers: {
          Authorization: `Bearer ${this.getApiKey()}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;

      if (res.status === 200) {
        return { ok: true, latencyMs, message: 'Connected to OpenAI API successfully.' };
      }
      return { ok: false, latencyMs, message: `OpenAI returned status ${res.status}.` };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, latencyMs, message: `OpenAI connection failed: ${msg}` };
    }
  }

  public async generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Provider "OpenAI" is Not Configured. Please set OPENAI_API_KEY in server environment.');
    }

    const start = Date.now();
    const targetModel = request.model.startsWith('gpt') ? request.model : 'gpt-4o-mini';

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.getApiKey()}`,
      },
      body: JSON.stringify({
        model: targetModel,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    return {
      id: data.id || `chatcmpl-${Date.now()}`,
      model: targetModel,
      created: data.created || Math.floor(Date.now() / 1000),
      choices: data.choices || [],
      usage: data.usage,
      provider: 'OpenAI',
      latencyMs,
    };
  }
}
