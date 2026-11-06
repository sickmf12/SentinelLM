import React, { useState, useEffect } from 'react';
import {
  Network,
  Cpu,
  RefreshCw,
  Plus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Server,
  Zap,
  Database,
  Info,
} from 'lucide-react';

interface ProviderHealth {
  provider: string;
  status: 'online' | 'offline' | 'unconfigured' | 'degraded';
  latencyMs: number;
  lastChecked: string;
  message?: string;
}

interface ModelAlias {
  alias: string;
  provider: string;
  targetModel: string;
  description: string;
  isActive: boolean;
}

export const ProvidersView: React.FC = () => {
  const [providers, setProviders] = useState<ProviderHealth[]>([]);
  const [aliases, setAliases] = useState<ModelAlias[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, any>>({});
  const [dbStatus, setDbStatus] = useState<any>(null);

  // New Alias Modal/State
  const [newAlias, setNewAlias] = useState({
    alias: '',
    provider: 'gemini',
    targetModel: 'gemini-3.8-flash',
    description: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [provRes, healthRes] = await Promise.all([
        fetch('/api/providers'),
        fetch('/api/health'),
      ]);
      const data = await provRes.json();
      const healthData = await healthRes.json();

      setProviders(data.providers || []);
      setAliases(data.aliases || []);
      setDbStatus(healthData.database);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTestProvider = async (providerId: string) => {
    setTestingId(providerId);
    try {
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      });
      const result = await res.json();
      setTestResult((prev) => ({ ...prev, [providerId]: result }));
      fetchData();
    } catch (err: unknown) {
      setTestResult((prev) => ({
        ...prev,
        [providerId]: { ok: false, message: String(err) },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlias.alias || !newAlias.targetModel) return;

    try {
      const res = await fetch('/api/model-aliases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAlias),
      });
      if (res.ok) {
        const data = await res.json();
        setAliases(data.aliases);
        setNewAlias({ alias: '', provider: 'gemini', targetModel: 'gemini-3.8-flash', description: '' });
      }
    } catch {
      // ignore
    }
  };

  const getProviderState = (name: string) => {
    return providers.find((p) => p.provider.toLowerCase().includes(name.toLowerCase()));
  };

  const renderStatusBadge = (providerState?: ProviderHealth) => {
    if (!providerState || providerState.status === 'unconfigured') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-gray-800/80 text-gray-400 border border-gray-700">
          Not Configured
        </span>
      );
    }
    if (providerState.status === 'online') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
          Online ({providerState.latencyMs}ms)
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-rose-950 text-rose-300 border border-rose-800">
        Offline
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Network className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">Upstream Providers & Model Routing</h2>
          </div>
          <p className="text-xs text-gray-400">
            SentinelLM screens prompts before forwarding to upstream providers. Unconfigured providers are safely isolated without simulated connections.
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#111928] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Health</span>
        </button>
      </div>

      {/* Database Status Banner */}
      <div className="rounded-xl p-3.5 bg-[#111928] border border-gray-800 flex items-center justify-between text-xs">
        <div className="flex items-center space-x-2.5">
          <Database className={`w-4 h-4 ${dbStatus?.isConfigured ? 'text-emerald-400' : 'text-gray-400'}`} />
          <div>
            <span className="font-semibold text-gray-200">PostgreSQL Persistence: </span>
            <span className="text-gray-400">
              {dbStatus?.isConfigured 
                ? `Connected (${dbStatus.urlMasked})` 
                : 'Not Configured (DATABASE_URL is optional; running in high-performance in-memory mode)'}
            </span>
          </div>
        </div>
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase ${
          dbStatus?.isConfigured
            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
            : 'bg-gray-800 text-gray-400 border border-gray-700'
        }`}>
          {dbStatus?.isConfigured ? 'Connected' : 'In-Memory Mode'}
        </span>
      </div>

      {/* Provider Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Google Gemini Card */}
        {(() => {
          const state = getProviderState('gemini');
          const isConfig = state?.status !== 'unconfigured';

          return (
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-950 flex items-center justify-center border border-emerald-800">
                    <Cpu className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Google Gemini</h3>
                    <span className="text-[10px] text-gray-400 font-mono">Adapter: gemini</span>
                  </div>
                </div>
                {renderStatusBadge(state)}
              </div>
              <p className="text-xs text-gray-400">
                Requires <code className="text-[#76B900] bg-black/40 px-1 py-0.5 rounded font-mono">GEMINI_API_KEY</code>.
                {isConfig ? ' API key detected in server environment.' : ' Optional during initial development.'}
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                <span className="text-[11px] text-gray-500 font-mono">Model: gemini-3.8-flash</span>
                <button
                  onClick={() => handleTestProvider('gemini')}
                  disabled={testingId === 'gemini'}
                  className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                >
                  {testingId === 'gemini' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                </button>
              </div>
              {testResult['gemini'] && (
                <div className={`p-2 rounded text-[11px] font-mono ${testResult['gemini'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                  {testResult['gemini'].ok ? `Connected: ${testResult['gemini'].latencyMs}ms roundtrip` : testResult['gemini'].message}
                </div>
              )}
            </div>
          );
        })()}

        {/* OpenAI Card */}
        {(() => {
          const state = getProviderState('openai');
          const isConfig = state?.status !== 'unconfigured';

          return (
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-950 flex items-center justify-center border border-blue-800">
                    <Server className="w-4 h-4 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">OpenAI</h3>
                    <span className="text-[10px] text-gray-400 font-mono">Adapter: openai</span>
                  </div>
                </div>
                {renderStatusBadge(state)}
              </div>
              <p className="text-xs text-gray-400">
                Requires <code className="text-blue-400 bg-black/40 px-1 py-0.5 rounded font-mono">OPENAI_API_KEY</code>.
                {isConfig ? ' API key detected in server environment.' : ' Optional during initial development.'}
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                <span className="text-[11px] text-gray-500 font-mono">Model: gpt-4o-mini</span>
                <button
                  onClick={() => handleTestProvider('openai')}
                  disabled={testingId === 'openai'}
                  className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                >
                  {testingId === 'openai' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                </button>
              </div>
              {testResult['openai'] && (
                <div className={`p-2 rounded text-[11px] font-mono ${testResult['openai'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                  {testResult['openai'].message}
                </div>
              )}
            </div>
          );
        })()}

        {/* Anthropic Claude Card */}
        {(() => {
          const state = getProviderState('claude');
          const isConfig = state?.status !== 'unconfigured';

          return (
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-950 flex items-center justify-center border border-amber-800">
                    <Zap className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Anthropic Claude</h3>
                    <span className="text-[10px] text-gray-400 font-mono">Adapter: claude</span>
                  </div>
                </div>
                {renderStatusBadge(state)}
              </div>
              <p className="text-xs text-gray-400">
                Requires <code className="text-amber-400 bg-black/40 px-1 py-0.5 rounded font-mono">ANTHROPIC_API_KEY</code>.
                {isConfig ? ' API key detected in server environment.' : ' Optional during initial development.'}
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                <span className="text-[11px] text-gray-500 font-mono">Model: claude-3-5-sonnet</span>
                <button
                  onClick={() => handleTestProvider('claude')}
                  disabled={testingId === 'claude'}
                  className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                >
                  {testingId === 'claude' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                </button>
              </div>
              {testResult['claude'] && (
                <div className={`p-2 rounded text-[11px] font-mono ${testResult['claude'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                  {testResult['claude'].message}
                </div>
              )}
            </div>
          );
        })()}

        {/* OpenAI-Compatible / Local Endpoint Card */}
        {(() => {
          const state = getProviderState('compatible');

          return (
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-950 flex items-center justify-center border border-purple-800">
                    <Server className="w-4 h-4 text-purple-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Compatible / Local LLM</h3>
                    <span className="text-[10px] text-gray-400 font-mono">Adapter: compatible</span>
                  </div>
                </div>
                {renderStatusBadge(state)}
              </div>
              <p className="text-xs text-gray-400">
                Configurable self-hosted endpoint for Ollama, vLLM, LocalAI, or custom OpenAI-compatible server.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                <span className="text-[11px] text-gray-500 font-mono">http://localhost:11434/v1</span>
                <button
                  onClick={() => handleTestProvider('compatible')}
                  disabled={testingId === 'compatible'}
                  className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                >
                  {testingId === 'compatible' ? 'Pinging...' : 'Test Endpoint'}
                </button>
              </div>
              {testResult['compatible'] && (
                <div className={`p-2 rounded text-[11px] font-mono ${testResult['compatible'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                  {testResult['compatible'].message}
                </div>
              )}
            </div>
          );
        })()}

        {/* NVIDIA NIM Upstream Card */}
        {(() => {
          const state = getProviderState('nvidia');
          const isConfig = state?.status !== 'unconfigured';

          return (
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#76B900]/20 flex items-center justify-center border border-[#76B900]/50">
                    <Cpu className="w-4 h-4 text-[#76B900]" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">NVIDIA NIM (Lightning)</h3>
                    <span className="text-[10px] text-[#76B900] font-mono">Adapter: nvidia (Upstream LLM)</span>
                  </div>
                </div>
                {renderStatusBadge(state)}
              </div>
              <p className="text-xs text-gray-400">
                High-performance upstream response generator powered by <code className="text-[#76B900] bg-black/40 px-1 py-0.5 rounded font-mono">nvidia/nemotron-3.5-lightning-30b-a3b</code>. Separate from Content Safety AI classifier.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                <span className="text-[11px] text-gray-500 font-mono">integrate.api.nvidia.com</span>
                <button
                  onClick={() => handleTestProvider('nvidia')}
                  disabled={testingId === 'nvidia'}
                  className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                >
                  {testingId === 'nvidia' ? 'Testing...' : isConfig ? 'Test Inference' : 'Check Config'}
                </button>
              </div>
              {testResult['nvidia'] && (
                <div className={`p-2 rounded text-[11px] font-mono ${testResult['nvidia'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                  {testResult['nvidia'].message}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Model Aliases Table & Creator */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Registered Model Aliases</h3>
            <p className="text-xs text-gray-400">
              External applications request model aliases like <code className="text-cyan-300 font-mono">company-chat</code>.
              SentinelLM resolves and routes to the appropriate upstream provider.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="pb-2 font-semibold">Alias Name</th>
                <th className="pb-2 font-semibold">Target Provider</th>
                <th className="pb-2 font-semibold">Resolved Target Model</th>
                <th className="pb-2 font-semibold">Description</th>
                <th className="pb-2 font-semibold text-right">Provider Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {aliases.map((a) => {
                const provState = getProviderState(a.provider);
                const isNotConfig = !provState || provState.status === 'unconfigured';

                return (
                  <tr key={a.alias} className="hover:bg-black/20">
                    <td className="py-2.5 font-bold font-mono text-cyan-300">{a.alias}</td>
                    <td className="py-2.5 text-gray-300 capitalize">{a.provider}</td>
                    <td className="py-2.5 font-mono text-gray-400">{a.targetModel}</td>
                    <td className="py-2.5 text-gray-400">{a.description}</td>
                    <td className="py-2.5 text-right">
                      {isNotConfig ? (
                        <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono">
                          Not Configured
                        </span>
                      ) : provState.status === 'online' ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-mono">
                          ONLINE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-rose-950 text-rose-400 border border-rose-800 text-[10px] font-mono">
                          OFFLINE
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add New Alias Form */}
        <form onSubmit={handleAddAlias} className="pt-4 border-t border-gray-800 grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="New alias (e.g. prod-agent)"
            value={newAlias.alias}
            onChange={(e) => setNewAlias({ ...newAlias, alias: e.target.value })}
            className="bg-[#0B101B] border border-gray-700 rounded-lg p-2 text-xs text-white focus:border-[#76B900] focus:outline-none font-mono"
            required
          />
          <select
            value={newAlias.provider}
            onChange={(e) => setNewAlias({ ...newAlias, provider: e.target.value })}
            className="bg-[#0B101B] border border-gray-700 rounded-lg p-2 text-xs text-white focus:border-[#76B900] focus:outline-none"
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="claude">Anthropic Claude</option>
            <option value="nvidia">NVIDIA NIM</option>
            <option value="compatible">Compatible / Local</option>
          </select>
          <input
            type="text"
            placeholder="Target model (e.g. gemini-3.8-flash)"
            value={newAlias.targetModel}
            onChange={(e) => setNewAlias({ ...newAlias, targetModel: e.target.value })}
            className="bg-[#0B101B] border border-gray-700 rounded-lg p-2 text-xs text-white focus:border-[#76B900] focus:outline-none font-mono"
            required
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black text-xs font-bold transition flex items-center justify-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Alias</span>
          </button>
        </form>
      </div>
    </div>
  );
};
