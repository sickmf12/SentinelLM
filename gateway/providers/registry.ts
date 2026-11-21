import { ModelAliasConfig, ProviderHealth } from '../core/types.ts';
import { ClaudeAdapter } from './claudeAdapter.ts';
import { OpenAICompatibleAdapter } from './compatibleAdapter.ts';
import { GeminiAdapter } from './geminiAdapter.ts';
import { NvidiaLightningAdapter } from './nvidiaLightningAdapter.ts';
import { OpenAIAdapter } from './openaiAdapter.ts';
import { ProviderAdapter } from './types.ts';

export class ProviderRegistry {
  private adapters: Map<string, ProviderAdapter> = new Map();
  private aliases: Map<string, ModelAliasConfig> = new Map();

  constructor() {
    // Register upstream adapters
    const gemini = new GeminiAdapter();
    const openai = new OpenAIAdapter();
    const claude = new ClaudeAdapter();
    const compatible = new OpenAICompatibleAdapter();
    const nvidia = new NvidiaLightningAdapter();

    this.adapters.set(gemini.id, gemini);
    this.adapters.set(openai.id, openai);
    this.adapters.set(claude.id, claude);
    this.adapters.set(compatible.id, compatible);
    this.adapters.set(nvidia.id, nvidia);

    // Initial default Model Aliases
    this.setAlias({
      alias: 'nvidia-chat',
      provider: 'nvidia',
      targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      description: 'NVIDIA NIM High-Performance LLM (nvidia/nemotron-3.5-lightning-30b-a3b)',
      isActive: true,
    });

    this.setAlias({
      alias: 'nvidia-nemotron-70b',
      provider: 'nvidia',
      targetModel: 'nvidia/llama-3.1-nemotron-70b-instruct',
      description: 'NVIDIA NIM Nemotron 70B Instruct (nvidia/llama-3.1-nemotron-70b-instruct)',
      isActive: true,
    });

    // Initial default Model Aliases
    this.setAlias({
      alias: 'company-chat',
      provider: 'gemini',
      targetModel: 'gemini-3.8-flash',
      description: 'Default enterprise high-speed assistant (routed to Google Gemini 3.8 Flash)',
      isActive: true,
    });

    this.setAlias({
      alias: 'company-gemini',
      provider: 'gemini',
      targetModel: 'gemini-3.8-flash',
      description: 'Advanced reasoning engine (Google Gemini 3.8 Flash)',
      isActive: true,
    });

    this.setAlias({
      alias: 'company-gpt',
      provider: 'openai',
      targetModel: 'gpt-4o-mini',
      description: 'OpenAI GPT-4o Mini backend',
      isActive: true,
    });

    this.setAlias({
      alias: 'company-claude',
      provider: 'claude',
      targetModel: 'claude-3-5-sonnet-20241022',
      description: 'Anthropic Claude 3.5 Sonnet router',
      isActive: true,
    });

    this.setAlias({
      alias: 'local-llm',
      provider: 'compatible',
      targetModel: 'llama-3.2-3b-instruct',
      description: 'Self-hosted or edge compatible model',
      isActive: true,
    });
  }

  public getAdapter(providerId: string): ProviderAdapter | undefined {
    return this.adapters.get(providerId);
  }

  public getAliases(): ModelAliasConfig[] {
    return Array.from(this.aliases.values());
  }

  public setAlias(aliasConfig: ModelAliasConfig): void {
    this.aliases.set(aliasConfig.alias, aliasConfig);
  }

  /**
   * Resolves an alias or direct model name to the appropriate provider adapter and target model.
   */
  public resolve(aliasOrModel: string): { adapter: ProviderAdapter; targetModel: string } {
    // Check alias registry first
    const aliasConfig = this.aliases.get(aliasOrModel);
    if (aliasConfig && aliasConfig.isActive) {
      const adapter = this.adapters.get(aliasConfig.provider);
      if (!adapter) {
        throw new Error(`Provider "${aliasConfig.provider}" for alias "${aliasOrModel}" is not registered.`);
      }
      return { adapter, targetModel: aliasConfig.targetModel };
    }

    // Direct model matching heuristic
    if (aliasOrModel.startsWith('gemini')) {
      const adapter = this.adapters.get('gemini')!;
      return { adapter, targetModel: aliasOrModel };
    }

    if (aliasOrModel.startsWith('gpt') || aliasOrModel.startsWith('o1') || aliasOrModel.startsWith('text-')) {
      const adapter = this.adapters.get('openai')!;
      return { adapter, targetModel: aliasOrModel };
    }

    if (aliasOrModel.startsWith('claude')) {
      const adapter = this.adapters.get('claude')!;
      return { adapter, targetModel: aliasOrModel };
    }

    if (aliasOrModel.startsWith('nvidia') || aliasOrModel.includes('nemotron')) {
      const adapter = this.adapters.get('nvidia')!;
      return {
        adapter,
        targetModel: aliasOrModel === 'nvidia' || aliasOrModel === 'nvidia-chat'
          ? 'nvidia/nemotron-3.5-lightning-30b-a3b'
          : aliasOrModel,
      };
    }

    // Default fallback to configured Gemini adapter or first active alias
    const defaultGemini = this.adapters.get('gemini')!;
    return { adapter: defaultGemini, targetModel: 'gemini-2.5-flash' };
  }

  /**
   * Tests health of all registered upstream providers.
   */
  public async getHealth(): Promise<ProviderHealth[]> {
    const results: ProviderHealth[] = [];

    for (const [id, adapter] of this.adapters) {
      const isConfig = adapter.isConfigured();
      if (!isConfig) {
        results.push({
          provider: adapter.name,
          status: 'unconfigured',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: 'API Key or Endpoint not configured.',
        });
        continue;
      }

      try {
        const test = await adapter.testConnection();
        results.push({
          provider: adapter.name,
          status: test.ok ? 'online' : 'offline',
          latencyMs: test.latencyMs,
          lastChecked: new Date().toISOString(),
          message: test.message,
        });
      } catch (err: unknown) {
        results.push({
          provider: adapter.name,
          status: 'offline',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return results;
  }
}

export const providerRegistry = new ProviderRegistry();
