import { GoogleGenAI } from '@google/genai';
import { LLMCompletionResponse, NormalizedLLMRequest, ProviderAdapter } from './types.ts';

export class GeminiAdapter implements ProviderAdapter {
  public id = 'gemini';
  public name = 'Google Gemini';

  private getApiKey(): string | undefined {
    return process.env.GEMINI_API_KEY;
  }

  public isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key.trim() !== '' && !key.includes('MY_GEMINI_API_KEY'));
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
      return { ok: false, latencyMs: 0, message: 'Not Configured: Set GEMINI_API_KEY in server environment.' };
    }

    const start = Date.now();
    try {
      const apiKey = this.getApiKey()!;
      const ai = new GoogleGenAI({ apiKey });
      const resp = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: 'Ping',
      });

      const latencyMs = Date.now() - start;
      if (resp && resp.text) {
        return { ok: true, latencyMs, message: 'Successfully connected to Google Gemini API.' };
      }
      return { ok: false, latencyMs, message: 'Unexpected response from Google Gemini.' };
    } catch (err: unknown) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      return { ok: false, latencyMs, message: `Gemini connection failed: ${msg}` };
    }
  }

  public async generate(request: NormalizedLLMRequest): Promise<LLMCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Provider "Google Gemini" is Not Configured. Please set GEMINI_API_KEY in server environment.');
    }

    const start = Date.now();
    const apiKey = this.getApiKey()!;
    const ai = new GoogleGenAI({ apiKey });

    // Format chat messages for Gemini
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
    let systemInstruction: string | undefined = undefined;

    for (const msg of request.messages) {
      const textContent = typeof msg.content === 'string' 
        ? msg.content 
        : Array.isArray(msg.content) 
          ? msg.content.map(c => c.text || '').join('\n') 
          : '';

      if (msg.role === 'system') {
        systemInstruction = (systemInstruction ? systemInstruction + '\n' : '') + textContent;
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: textContent }],
        });
      }
    }

    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: 'Hello' }] });
    }

    // Default to gemini-3.8-flash if request.model doesn't contain gemini
    const targetModel = request.model.startsWith('gemini') ? request.model : 'gemini-3.8-flash';

    const candidateModels = [targetModel, 'gemini-3.8-flash', 'gemini-2.5-flash'];
    let lastError: unknown = null;
    let resp: any = null;

    for (const modelCandidate of candidateModels) {
      try {
        resp = await ai.models.generateContent({
          model: modelCandidate,
          contents,
          config: {
            systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
            temperature: request.temperature ?? 0.7,
            maxOutputTokens: request.maxTokens,
          },
        });
        if (resp && resp.text) break;
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    if (!resp || !resp.text) {
      throw lastError || new Error('Google Gemini API temporarily unavailable.');
    }

    const latencyMs = Date.now() - start;
    const responseText = resp.text || '';

    return {
      id: `chatcmpl-gemini-${Date.now()}`,
      model: targetModel,
      created: Math.floor(Date.now() / 1000),
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: responseText,
          },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: Math.round(request.messages.reduce((acc, m) => acc + (typeof m.content === 'string' ? m.content.length : 10), 0) / 4),
        completion_tokens: Math.round(responseText.length / 4),
        total_tokens: Math.round((request.messages.reduce((acc, m) => acc + (typeof m.content === 'string' ? m.content.length : 10), 0) + responseText.length) / 4),
      },
      provider: 'Google Gemini',
      latencyMs,
    };
  }
}
