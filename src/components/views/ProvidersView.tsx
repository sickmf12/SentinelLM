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
  ShieldCheck,
  Activity,
  PlayCircle,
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

interface ServiceHealthData {
  status: string;
  nvidia?: {
    model: string;
    isConfigured: boolean;
    status: 'online' | 'offline' | 'unconfigured';
    latencyMs: number;
    message: string;
  };
  ragService?: {
    status: 'online' | 'offline';
    latencyMs: number;
    message: string;
    model?: string;
    collections?: number;
  };
  chromaDb?: {
    status: 'online' | 'offline';
    latencyMs: number;
    message: string;
  };
  database?: {
    isConfigured: boolean;
    status: 'connected' | 'not_configured' | 'error';
    message: string;
    urlMasked?: string;
  };
}

export const ProvidersView: React.FC = () => {
  const [providers, setProviders] = useState<ProviderHealth[]>([]);
  const [aliases, setAliases] = useState<ModelAlias[]>([]);
  const [healthData, setHealthData] = useState<ServiceHealthData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, any>>({});
  const [testingAll, setTestingAll] = useState<boolean>(false);

  // New Alias Modal/State
  const [newAlias, setNewAlias] = useState({
    alias: '',
    provider: 'nvidia',
    targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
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
      const health = await healthRes.json();

      setProviders(data.providers || []);
      setAliases(data.aliases || []);
      setHealthData(health);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTestService = async (serviceId: string, model?: string) => {
    setTestingId(model ? `${serviceId}_${model}` : serviceId);
    try {
      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: serviceId, model }),
      });
      const result = await res.json();
      const key = model ? `${serviceId}_${model}` : serviceId;
      setTestResult((prev) => ({ ...prev, [key]: result }));
      fetchData();
    } catch (err: unknown) {
      const key = model ? `${serviceId}_${model}` : serviceId;
      setTestResult((prev) => ({
        ...prev,
        [key]: { ok: false, message: String(err) },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleTestAll = async () => {
    setTestingAll(true);
    const services = [
      { id: 'nvidia_classifier' },
      { id: 'nvidia', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
      { id: 'nvidia', model: 'nvidia/llama-3.1-nemotron-70b-instruct' },
      { id: 'gemini' },
      { id: 'openai' },
      { id: 'claude' },
      { id: 'compatible' },
      { id: 'rag_service' },
      { id: 'chromadb' },
      { id: 'database' },
    ];

    for (const s of services) {
      await handleTestService(s.id, s.model);
    }
    setTestingAll(false);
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
        setNewAlias({
          alias: '',
          provider: 'nvidia',
          targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
          description: '',
        });
      }
    } catch {
      // ignore
    }
  };

  const getProviderState = (name: string) => {
    return providers.find((p) => p.provider.toLowerCase().includes(name.toLowerCase()));
  };

  const renderBadge = (status?: string, latencyMs?: number) => {
    if (!status || status === 'unconfigured' || status === 'not_configured') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-gray-800/80 text-gray-400 border border-gray-700">
          Not Configured
        </span>
      );
    }
    if (status === 'online' || status === 'connected') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center space-x-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Online {latencyMs !== undefined ? `(${latencyMs}ms)` : ''}</span>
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
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Network className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">API Connection Testing Dashboard</h2>
          </div>
          <p className="text-xs text-gray-400">
            Real-time verification probes for all 3 NVIDIA models, upstream LLM providers, and external data services.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleTestAll}
            disabled={testingAll || loading}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black font-bold text-xs transition"
          >
            <PlayCircle className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{testingAll ? 'Testing All...' : 'Run All Probes'}</span>
          </button>
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#111928] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: NVIDIA AI ECOSYSTEM (ALL THREE MODELS) */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-[#76B900] uppercase tracking-wider">
          <Cpu className="w-4 h-4" />
          <span>NVIDIA AI NIM Models (Content Safety + Upstream Generation)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* 1. NVIDIA Nemotron Content Safety Classifier NIM */}
          <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-[#76B900] bg-[#76B900]/10 px-1.5 py-0.5 rounded border border-[#76B900]/30">
                  Classifier NIM
                </span>
                {renderBadge(healthData?.nvidia?.status, healthData?.nvidia?.latencyMs)}
              </div>
              <h4 className="text-sm font-bold text-white">Nemotron 3.5 Content Safety</h4>
              <p className="text-[11px] text-gray-400 mt-1">
                Primary AI security classifier inspecting prompts and documents against 15 threat vectors before upstream forwarding.
              </p>
              <div className="mt-2 text-[10px] font-mono text-gray-400 bg-black/40 p-1.5 rounded border border-gray-800">
                nvidia/nemotron-3.5-content-safety
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80">
              <button
                onClick={() => handleTestService('nvidia_classifier')}
                disabled={testingId === 'nvidia_classifier'}
                className="w-full py-1.5 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-white transition flex items-center justify-center space-x-1"
              >
                <Activity className="w-3 h-3 text-[#76B900]" />
                <span>{testingId === 'nvidia_classifier' ? 'Pinging Safety NIM...' : 'Test Safety NIM'}</span>
              </button>
              {testResult['nvidia_classifier'] && (
                <div className={`mt-2 p-2 rounded text-[10px] font-mono ${testResult['nvidia_classifier'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-rose-950/40 text-rose-300 border border-rose-900'}`}>
                  {testResult['nvidia_classifier'].message || JSON.stringify(testResult['nvidia_classifier'])}
                </div>
              )}
            </div>
          </div>

          {/* 2. NVIDIA Nemotron 3.5 Lightning 30B NIM */}
          <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/50">
                  Upstream Fast NIM
                </span>
                {renderBadge(getProviderState('nvidia')?.status, getProviderState('nvidia')?.latencyMs)}
              </div>
              <h4 className="text-sm font-bold text-white">Nemotron 3.5 Lightning 30B</h4>
              <p className="text-[11px] text-gray-400 mt-1">
                High-throughput, ultra-low latency response generator for live customer queries routed via <code className="text-cyan-300">nvidia-chat</code>.
              </p>
              <div className="mt-2 text-[10px] font-mono text-gray-400 bg-black/40 p-1.5 rounded border border-gray-800">
                nvidia/nemotron-3.5-lightning-30b-a3b
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80">
              <button
                onClick={() => handleTestService('nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b')}
                disabled={testingId === 'nvidia_nvidia/nemotron-3.5-lightning-30b-a3b'}
                className="w-full py-1.5 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-white transition flex items-center justify-center space-x-1"
              >
                <Zap className="w-3 h-3 text-cyan-400" />
                <span>{testingId === 'nvidia_nvidia/nemotron-3.5-lightning-30b-a3b' ? 'Testing Lightning...' : 'Test Lightning NIM'}</span>
              </button>
              {testResult['nvidia_nvidia/nemotron-3.5-lightning-30b-a3b'] && (
                <div className={`mt-2 p-2 rounded text-[10px] font-mono ${testResult['nvidia_nvidia/nemotron-3.5-lightning-30b-a3b'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-rose-950/40 text-rose-300 border border-rose-900'}`}>
                  {testResult['nvidia_nvidia/nemotron-3.5-lightning-30b-a3b'].message}
                </div>
              )}
            </div>
          </div>

          {/* 3. NVIDIA Llama 3.1 Nemotron 70B Instruct NIM */}
          <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono text-purple-400 bg-purple-950/40 px-1.5 py-0.5 rounded border border-purple-800/50">
                  Reasoning NIM
                </span>
                {renderBadge(getProviderState('nvidia')?.status, getProviderState('nvidia')?.latencyMs)}
              </div>
              <h4 className="text-sm font-bold text-white">Llama 3.1 Nemotron 70B</h4>
              <p className="text-[11px] text-gray-400 mt-1">
                Advanced reasoning, policy generation, and complex instruction-following routed via <code className="text-purple-300">nvidia-nemotron-70b</code>.
              </p>
              <div className="mt-2 text-[10px] font-mono text-gray-400 bg-black/40 p-1.5 rounded border border-gray-800">
                nvidia/llama-3.1-nemotron-70b-instruct
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80">
              <button
                onClick={() => handleTestService('nvidia', 'nvidia/llama-3.1-nemotron-70b-instruct')}
                disabled={testingId === 'nvidia_nvidia/llama-3.1-nemotron-70b-instruct'}
                className="w-full py-1.5 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-white transition flex items-center justify-center space-x-1"
              >
                <Cpu className="w-3 h-3 text-purple-400" />
                <span>{testingId === 'nvidia_nvidia/llama-3.1-nemotron-70b-instruct' ? 'Testing 70B...' : 'Test Nemotron 70B'}</span>
              </button>
              {testResult['nvidia_nvidia/llama-3.1-nemotron-70b-instruct'] && (
                <div className={`mt-2 p-2 rounded text-[10px] font-mono ${testResult['nvidia_nvidia/llama-3.1-nemotron-70b-instruct'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-rose-950/40 text-rose-300 border border-rose-900'}`}>
                  {testResult['nvidia_nvidia/llama-3.1-nemotron-70b-instruct'].message}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: INFRASTRUCTURE & PERSISTENCE SERVICES */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-gray-300 uppercase tracking-wider">
          <Database className="w-4 h-4 text-cyan-400" />
          <span>Threat Intelligence, Vector Store & Database Persistence</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* External FastAPI RAG Service */}
          <div className="rounded-xl p-3.5 bg-[#111928] border border-gray-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">FastAPI RAG Microservice</h4>
              {renderBadge(healthData?.ragService?.status, healthData?.ragService?.latencyMs)}
            </div>
            <p className="text-[11px] text-gray-400">
              Dense vector embeddings powered by <span className="text-cyan-300">BAAI/bge-m3</span> over 10 curated threat collections.
            </p>
            <div className="pt-2 border-t border-gray-800 flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-500">Port 8001</span>
              <button
                onClick={() => handleTestService('rag_service')}
                disabled={testingId === 'rag_service'}
                className="px-2 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-[11px] text-gray-200"
              >
                {testingId === 'rag_service' ? 'Testing...' : 'Test RAG Service'}
              </button>
            </div>
            {testResult['rag_service'] && (
              <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['rag_service'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                {testResult['rag_service'].message}
              </div>
            )}
          </div>

          {/* ChromaDB Persistent Client */}
          <div className="rounded-xl p-3.5 bg-[#111928] border border-gray-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">ChromaDB Persistent Store</h4>
              {renderBadge(healthData?.chromaDb?.status, healthData?.chromaDb?.latencyMs)}
            </div>
            <p className="text-[11px] text-gray-400">
              Persistent HNSW vector index storing threat signatures with cosine similarity distance metric.
            </p>
            <div className="pt-2 border-t border-gray-800 flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-500">chroma_db_data</span>
              <button
                onClick={() => handleTestService('chromadb')}
                disabled={testingId === 'chromadb'}
                className="px-2 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-[11px] text-gray-200"
              >
                {testingId === 'chromadb' ? 'Testing...' : 'Test ChromaDB'}
              </button>
            </div>
            {testResult['chromadb'] && (
              <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['chromadb'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                {testResult['chromadb'].message}
              </div>
            )}
          </div>

          {/* PostgreSQL Database */}
          <div className="rounded-xl p-3.5 bg-[#111928] border border-gray-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white">PostgreSQL Audit Store</h4>
              {renderBadge(healthData?.database?.status)}
            </div>
            <p className="text-[11px] text-gray-400">
              {healthData?.database?.isConfigured
                ? `Connected to ${healthData.database.urlMasked}`
                : 'In-Memory fallback active. Stores telemetry and audits safely.'}
            </p>
            <div className="pt-2 border-t border-gray-800 flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-500">DATABASE_URL</span>
              <button
                onClick={() => handleTestService('database')}
                disabled={testingId === 'database'}
                className="px-2 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-[11px] text-gray-200"
              >
                {testingId === 'database' ? 'Testing...' : 'Test Database'}
              </button>
            </div>
            {testResult['database'] && (
              <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['database'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                {testResult['database'].message}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: OTHER UPSTREAM PROVIDERS */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 text-xs font-bold text-gray-300 uppercase tracking-wider">
          <Server className="w-4 h-4 text-emerald-400" />
          <span>Additional Upstream Providers</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Google Gemini Card */}
          {(() => {
            const state = getProviderState('gemini');
            const isConfig = state?.status !== 'unconfigured';
            return (
              <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-950 flex items-center justify-center border border-emerald-800">
                      <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">Google Gemini</h4>
                      <span className="text-[10px] text-gray-400 font-mono">gemini-3.8-flash</span>
                    </div>
                  </div>
                  {renderBadge(state?.status, state?.latencyMs)}
                </div>
                <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                  <span className="text-[10px] text-gray-500 font-mono">GEMINI_API_KEY</span>
                  <button
                    onClick={() => handleTestService('gemini')}
                    disabled={testingId === 'gemini'}
                    className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                  >
                    {testingId === 'gemini' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                  </button>
                </div>
                {testResult['gemini'] && (
                  <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['gemini'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                    {testResult['gemini'].message}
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
              <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-950 flex items-center justify-center border border-blue-800">
                      <Server className="w-3.5 h-3.5 text-blue-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">OpenAI</h4>
                      <span className="text-[10px] text-gray-400 font-mono">gpt-4o-mini</span>
                    </div>
                  </div>
                  {renderBadge(state?.status, state?.latencyMs)}
                </div>
                <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                  <span className="text-[10px] text-gray-500 font-mono">OPENAI_API_KEY</span>
                  <button
                    onClick={() => handleTestService('openai')}
                    disabled={testingId === 'openai'}
                    className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                  >
                    {testingId === 'openai' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                  </button>
                </div>
                {testResult['openai'] && (
                  <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['openai'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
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
              <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-950 flex items-center justify-center border border-amber-800">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">Anthropic Claude</h4>
                      <span className="text-[10px] text-gray-400 font-mono">claude-3-5-sonnet</span>
                    </div>
                  </div>
                  {renderBadge(state?.status, state?.latencyMs)}
                </div>
                <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                  <span className="text-[10px] text-gray-500 font-mono">ANTHROPIC_API_KEY</span>
                  <button
                    onClick={() => handleTestService('claude')}
                    disabled={testingId === 'claude'}
                    className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                  >
                    {testingId === 'claude' ? 'Testing...' : isConfig ? 'Test Latency' : 'Check Config'}
                  </button>
                </div>
                {testResult['claude'] && (
                  <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['claude'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                    {testResult['claude'].message}
                  </div>
                )}
              </div>
            );
          })()}

          {/* OpenAI-Compatible Local Endpoint Card */}
          {(() => {
            const state = getProviderState('compatible');
            return (
              <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-950 flex items-center justify-center border border-purple-800">
                      <Server className="w-3.5 h-3.5 text-purple-400" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">Compatible / Local LLM</h4>
                      <span className="text-[10px] text-gray-400 font-mono">Ollama / vLLM (11434)</span>
                    </div>
                  </div>
                  {renderBadge(state?.status, state?.latencyMs)}
                </div>
                <div className="pt-2 flex items-center justify-between border-t border-gray-800/80">
                  <span className="text-[10px] text-gray-500 font-mono">http://localhost:11434/v1</span>
                  <button
                    onClick={() => handleTestService('compatible')}
                    disabled={testingId === 'compatible'}
                    className="px-2.5 py-1 rounded bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 transition"
                  >
                    {testingId === 'compatible' ? 'Pinging...' : 'Test Endpoint'}
                  </button>
                </div>
                {testResult['compatible'] && (
                  <div className={`p-1.5 rounded text-[10px] font-mono ${testResult['compatible'].ok ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800' : 'bg-gray-900 text-gray-300 border border-gray-800'}`}>
                    {testResult['compatible'].message}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* SECTION 4: MODEL ALIASES TABLE */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Registered Model Aliases & Gateway Routes</h3>
            <p className="text-xs text-gray-400">
              Applications request virtual model aliases; SentinelLM enforces security checks before dispatching to target models.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="pb-2 font-semibold">Virtual Alias</th>
                <th className="pb-2 font-semibold">Target Provider</th>
                <th className="pb-2 font-semibold">Underlying Model</th>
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
            <option value="nvidia">NVIDIA NIM</option>
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="claude">Anthropic Claude</option>
            <option value="compatible">Compatible / Local</option>
          </select>
          <input
            type="text"
            placeholder="Target model (e.g. nvidia/nemotron-3.5-lightning-30b-a3b)"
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
            <span>Add Route</span>
          </button>
        </form>
      </div>
    </div>
  );
};
