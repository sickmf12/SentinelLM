import { ModelAliasConfig, ProviderHealth } from '../core/types.ts';
import { OpenAICompatibleAdapter } from './compatibleAdapter.ts';
import { GeminiAdapter } from './geminiAdapter.ts';
import { NvidiaLightningAdapter } from './nvidiaLightningAdapter.ts';
import { ProviderAdapter } from './types.ts';

export class ProviderRegistry {
  private adapters: Map<string, ProviderAdapter> = new Map();
  private aliases: Map<string, ModelAliasConfig> = new Map();
  private lastHealthCache: Map<string, ProviderHealth> = new Map();

  constructor() {
    // Register primary NVIDIA upstream adapter and optional development adapters
    const nvidia = new NvidiaLightningAdapter();
    const gemini = new GeminiAdapter(); // Google AI Studio (development environment)
    const compatible = new OpenAICompatibleAdapter();

    this.adapters.set(nvidia.id, nvidia);
    this.adapters.set(gemini.id, gemini);
    this.adapters.set(compatible.id, compatible);

    // Primary Generation Model: NVIDIA Nemotron 3.5 Lightning
    this.setAlias({
      alias: 'nvidia-chat',
      provider: 'nvidia',
      targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      description: 'Primary generation model: NVIDIA Nemotron 3.5 Lightning (nvidia/nemotron-3.5-lightning-30b-a3b)',
      isActive: true,
    });

    // Reasoning Model: NVIDIA Llama 3.1 Nemotron 70B
    this.setAlias({
      alias: 'nvidia-nemotron-70b',
      provider: 'nvidia',
      targetModel: 'nvidia/llama-3.1-nemotron-70b-instruct',
      description: 'Reasoning model: NVIDIA Nemotron 70B Instruct (nvidia/llama-3.1-nemotron-70b-instruct)',
      isActive: true,
    });

    // Default application chat routes to primary NVIDIA generation model
    this.setAlias({
      alias: 'company-chat',
      provider: 'nvidia',
      targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      description: 'Primary generation model: NVIDIA Nemotron 3.5 Lightning',
      isActive: true,
    });

    // Google AI Studio development environment alias (optional)
    this.setAlias({
      alias: 'dev-gemini',
      provider: 'gemini',
      targetModel: 'gemini-2.5-flash',
      description: 'Google AI Studio development environment adapter (optional dev tool)',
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

    // Direct model matching heuristic - default to primary NVIDIA provider
    if (aliasOrModel.startsWith('nvidia') || aliasOrModel.includes('nemotron')) {
      const adapter = this.adapters.get('nvidia')!;
      return {
        adapter,
        targetModel: aliasOrModel === 'nvidia' || aliasOrModel === 'nvidia-chat'
          ? 'nvidia/nemotron-3.5-lightning-30b-a3b'
          : aliasOrModel,
      };
    }

    if (aliasOrModel.startsWith('gemini')) {
      const adapter = this.adapters.get('gemini')!;
      return { adapter, targetModel: aliasOrModel };
    }

    // Default fallback to primary NVIDIA Nemotron 3.5 Lightning
    const defaultNvidia = this.adapters.get('nvidia')!;
    return { adapter: defaultNvidia, targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b' };
  }

  /**
   * Returns lightweight status of all registered upstream providers without invoking paid models.
   * Health polling relies on this to avoid token generation expenses.
   */
  public getLightweightHealth(): ProviderHealth[] {
    const results: ProviderHealth[] = [];

    for (const [id, adapter] of this.adapters) {
      const cached = this.lastHealthCache.get(id);
      const isConfig = adapter.isConfigured();
      if (!isConfig) {
        results.push({
          provider: adapter.name,
          status: 'unconfigured',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: 'API Key or Endpoint not configured.',
        });
      } else if (cached) {
        results.push(cached);
      } else {
        results.push({
          provider: adapter.name,
          status: 'online',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: 'Provider is configured. Probe via Dashboard to test live inference.',
        });
      }
    }

    return results;
  }

  /**
   * Tests health of all registered upstream providers using explicit active probes.
   * Only called on manual test triggers, never on routine polling.
   */
  public async getHealth(): Promise<ProviderHealth[]> {
    const results: ProviderHealth[] = [];

    for (const [id, adapter] of this.adapters) {
      const isConfig = adapter.isConfigured();
      if (!isConfig) {
        const item: ProviderHealth = {
          provider: adapter.name,
          status: 'unconfigured',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: 'API Key or Endpoint not configured.',
        };
        results.push(item);
        this.lastHealthCache.set(id, item);
        continue;
      }

      try {
        const test = await adapter.testConnection();
        const item: ProviderHealth = {
          provider: adapter.name,
          status: test.ok ? 'online' : 'offline',
          latencyMs: test.latencyMs,
          lastChecked: new Date().toISOString(),
          message: test.message,
        };
        results.push(item);
        this.lastHealthCache.set(id, item);
      } catch (err: unknown) {
        const item: ProviderHealth = {
          provider: adapter.name,
          status: 'offline',
          latencyMs: 0,
          lastChecked: new Date().toISOString(),
          message: err instanceof Error ? err.message : String(err),
        };
        results.push(item);
        this.lastHealthCache.set(id, item);
      }
    }

    return results;
  }
}

export const providerRegistry = new ProviderRegistry();
