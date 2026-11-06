import { LLMCompletionResponse, NormalizedLLMRequest, ProviderAdapter } from './types.ts';

export class ClaudeAdapter implements ProviderAdapter {
  public id = 'claude';
  public name = 'Anthropic Claude';
  private baseUrl = 'https://api.anthropic.com/v1';

  private getApiKey(): string | undefined {
    return process.env.ANTHROPIC_API_KEY;
  }

  public isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key.trim() !== '' && !key.includes('MY_ANTHROPIC_API_KEY'));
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
      return { ok: false, latencyMs: 0, message: 'Not Configured: Set ANTHROPIC_API_KEY in server environment.' };
    }

    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.getApiKey()!,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 5,
          messages: [{ role: 'user', content: 'hi' }],
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;

      if (res.status === 200) {
        return { ok: true, latencyMs, message: 'Anthropic Claude API connected successfully.' };
      }
      return { ok: false, latencyMs, message: `Anthropic Claude returned status ${res.status}.` };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, latencyMs, message: `Claude connection failed: ${msg}` };
    }
  }

  public async generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Provider "Anthropic Claude" is Not Configured. Please set ANTHROPIC_API_KEY in server environment.');
    }

    const start = Date.now();
    let systemText: string | undefined = undefined;
    const claudeMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    for (const msg of request.messages) {
      const text = typeof msg.content === 'string' 
        ? msg.content 
        : Array.isArray(msg.content) 
          ? msg.content.map(c => c.text || '').join('\n') 
          : '';

      if (msg.role === 'system') {
        systemText = (systemText ? systemText + '\n' : '') + text;
      } else if (msg.role === 'user' || msg.role === 'assistant') {
        claudeMessages.push({ role: msg.role, content: text });
      }
    }

    const targetModel = request.model.startsWith('claude') ? request.model : 'claude-3-5-sonnet-20241022';

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.getApiKey()!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: claudeMessages,
        system: systemText,
        max_tokens: request.maxTokens || 1024,
        temperature: request.temperature,
      }),
    });

    const latencyMs = Date.now() - start;
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Anthropic API error (${res.status}): ${err.slice(0, 200)}`);
    }

    const data = await res.json();
    const replyText = data.content?.[0]?.text || '';

    return {
      id: data.id || `chatcmpl-claude-${Date.now()}`,
      model: targetModel,
      created: Math.floor(Date.now() / 1000),
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: replyText,
          },
          finish_reason: data.stop_reason || 'stop',
        },
      ],
      usage: {
        prompt_tokens: data.usage?.input_tokens || 0,
        completion_tokens: data.usage?.output_tokens || 0,
        total_tokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
      provider: 'Anthropic Claude',
      latencyMs,
    };
  }
}
