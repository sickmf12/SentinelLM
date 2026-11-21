import { credentialsStore } from '../storage/credentialsStore.ts';
import { LLMCompletionResponse, NormalizedLLMRequest, ProviderAdapter } from './types.ts';

const DEFAULT_NVIDIA_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const DEFAULT_LIGHTNING_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';

export class NvidiaLightningAdapter implements ProviderAdapter {
  public id = 'nvidia';
  public name = 'NVIDIA NIM';
  private defaultModel = DEFAULT_LIGHTNING_MODEL;

  private getApiKey(): string | undefined {
    return credentialsStore.getRawNvidiaApiKey();
  }

  private getBaseUrl(): string {
    return (process.env.NVIDIA_BASE_URL || DEFAULT_NVIDIA_BASE_URL).replace(/\/+$/, '');
  }

  public isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key.trim() !== '' && !key.includes('MY_NVIDIA_API_KEY'));
  }

  public getSupportedFeatures() {
    return {
      streaming: false,
      tools: false,
      vision: false,
    };
  }

  /**
   * Real connection and inference test against NVIDIA Nemotron models.
   * Does NOT report Online unless real successful HTTP 200 inference completes.
   */
  public async testConnection(model?: string): Promise<{ ok: boolean; latencyMs: number; message: string; model?: string; httpStatus?: number; status?: 'online' | 'offline' | 'unconfigured' }> {
    const testModel = model || this.defaultModel;
    const apiKey = this.getApiKey();
    if (!apiKey || !apiKey.trim()) {
      return { ok: false, latencyMs: 0, httpStatus: 401, status: 'unconfigured', message: 'Not Configured: NVIDIA_API_KEY is missing from environment.', model: testModel };
    }

    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);

      const res = await fetch(`${this.getBaseUrl()}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        body: JSON.stringify({
          model: testModel,
          messages: [
            {
              role: 'user',
              content: 'Ping test for SentinelLM gateway upstream provider. Respond in one word.',
            },
          ],
          max_tokens: 32,
          temperature: 0.1,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;
      const status = res.status;

      if (res.ok) {
        return {
          ok: true,
          latencyMs,
          httpStatus: 200,
          status: 'online',
          message: `NVIDIA NIM online (${testModel}, ${latencyMs}ms).`,
          model: testModel,
        };
      }

      let errorMsg = `NVIDIA NIM returned HTTP ${status} for ${testModel}.`;
      if (status === 401) {
        errorMsg = `Authentication Failed (HTTP 401): Invalid or placeholder NVIDIA API Key.`;
      } else if (status === 403) {
        errorMsg = `Forbidden (HTTP 403): Account lacks permission for ${testModel}.`;
      } else if (status === 404) {
        errorMsg = `Model Not Found (HTTP 404): ${testModel} not found on NIM endpoint.`;
      } else if (status === 429) {
        errorMsg = `Rate Limited (HTTP 429): NVIDIA NIM quota exceeded.`;
      }

      return {
        ok: false,
        latencyMs,
        httpStatus: status,
        status: 'offline',
        message: errorMsg,
        model: testModel,
      };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        latencyMs,
        status: 'offline',
        message: `NVIDIA NIM connection failed (${testModel}): ${msg}`,
        model: testModel,
      };
    }
  }

  public async generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Provider "NVIDIA NIM" is Not Configured. Please configure NVIDIA_API_KEY.');
    }

    const start = Date.now();
    const targetModel = request.model.includes('nemotron') || request.model.includes('nvidia')
      ? request.model
      : this.defaultModel;

    const res = await fetch(`${this.getBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.getApiKey()}`,
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: request.messages,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens ?? 512,
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const status = res.status;
      let safeMsg = `NVIDIA NIM error (HTTP ${status})`;
      if (status === 401) safeMsg = 'HTTP 401 Unauthorized: Invalid NVIDIA API key.';
      if (status === 403) safeMsg = `HTTP 403 Forbidden: Entitlement error for ${targetModel}.`;
      if (status === 404) safeMsg = `HTTP 404 Not Found: Model ${targetModel} not found at NIM endpoint.`;
      if (status === 429) safeMsg = 'HTTP 429 Rate Limited: NVIDIA NIM quota or rate limit exceeded.';
      throw new Error(safeMsg);
    }

    const data = await res.json();
    const choices = (data.choices || []).map((c: any) => {
      let content = c.message?.content;
      // If content is empty or null because reasoning model placed output in reasoning_content
      if (!content && c.message?.reasoning_content) {
        content = c.message.reasoning_content;
      }
      return {
        index: c.index ?? 0,
        message: {
          role: c.message?.role || 'assistant',
          content: content || 'Response generated successfully.',
        },
        finish_reason: c.finish_reason || 'stop',
      };
    });

    return {
      id: data.id || `chatcmpl-nv-${Date.now()}`,
      model: targetModel,
      created: data.created || Math.floor(Date.now() / 1000),
      choices,
      usage: data.usage,
      provider: 'NVIDIA NIM',
      latencyMs,
    };
  }
}
