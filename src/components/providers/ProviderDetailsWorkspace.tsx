import React from 'react';
import {
  Server,
  Cpu,
  Layers,
  Database,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Radio,
  ExternalLink,
  ShieldCheck,
  Zap,
  Clock,
  Key,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { ProviderItem } from './ConfiguredProvidersList';

interface ProviderDetailsWorkspaceProps {
  provider: ProviderItem | null;
  onTestConnection: (providerId: string, model?: string) => void;
  testingId: string | null;
  diagnosticResult: Record<string, any>;
  onOpenCredentials: () => void;
}

export const ProviderDetailsWorkspace: React.FC<ProviderDetailsWorkspaceProps> = ({
  provider,
  onTestConnection,
  testingId,
  diagnosticResult,
  onOpenCredentials,
}) => {
  if (!provider) {
    return (
      <div className="rounded-2xl bg-[#0E1420] border border-gray-800/80 p-8 text-center text-gray-500 space-y-2">
        <Server className="w-8 h-8 text-gray-600 mx-auto" />
        <p className="text-sm font-medium text-gray-400">Select a provider to inspect its operational profile.</p>
      </div>
    );
  }

  const isTesting = testingId === provider.id;
  const diag = diagnosticResult[provider.id];

  return (
    <div className="space-y-5 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 sm:p-6 shadow-xl">
      {/* Top Header & Identity */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-gray-800">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-xs font-mono">
            <span className="text-[#2DD4BF] font-semibold">PROVIDER PROFILE</span>
            <span className="text-gray-500">/</span>
            <span className="text-cyan-300 font-bold">{provider.id}</span>
            {provider.isDefaultProvider && (
              <span className="px-1.5 py-0.2 rounded font-bold uppercase bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30 text-[9px]">
                Default Gateway Provider
              </span>
            )}
          </div>
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <span>{provider.name}</span>
          </h2>
          <p className="text-xs text-gray-400 max-w-xl font-sans">
            {provider.description}
          </p>
        </div>

        {/* Quick Actions Toolbar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => onTestConnection(provider.id)}
            disabled={isTesting || provider.status === 'unconfigured'}
            className="px-3 py-1.5 rounded-lg bg-[#080C14] hover:bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-200 transition flex items-center space-x-1.5 disabled:opacity-40"
          >
            <Zap className={`w-3.5 h-3.5 text-[#2DD4BF] ${isTesting ? 'animate-spin' : ''}`} />
            <span>{isTesting ? 'Probing...' : 'Test Connection'}</span>
          </button>

          {provider.id === 'nvidia' && (
            <button
              onClick={onOpenCredentials}
              className="px-3 py-1.5 rounded-lg bg-indigo-950/40 hover:bg-indigo-900/50 border border-indigo-700/60 text-xs font-semibold text-indigo-300 transition flex items-center space-x-1.5"
            >
              <Key className="w-3.5 h-3.5 text-indigo-400" />
              <span>Encrypted Credentials</span>
            </button>
          )}
        </div>
      </div>

      {/* Provider Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
        <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
          <span className="text-[10px] text-gray-500 uppercase block font-sans">API Endpoint</span>
          <span className="text-gray-200 truncate block text-[11px]" title={provider.endpoint}>
            {provider.endpoint}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
          <span className="text-[10px] text-gray-500 uppercase block font-sans">Operational Status</span>
          <span
            className={`font-bold uppercase text-[11px] ${
              provider.status === 'online'
                ? 'text-emerald-400'
                : provider.status === 'unconfigured'
                ? 'text-gray-400'
                : 'text-rose-400'
            }`}
          >
            {provider.status}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
          <span className="text-[10px] text-gray-500 uppercase block font-sans">Measured Latency</span>
          <span className="text-cyan-300 font-bold text-[11px]">
            {provider.latencyMs > 0 ? `${provider.latencyMs} ms` : 'Not Probed'}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
          <span className="text-[10px] text-gray-500 uppercase block font-sans">Last Health Verification</span>
          <span className="text-gray-300 text-[11px]">
            {provider.lastChecked ? new Date(provider.lastChecked).toLocaleTimeString() : 'Current Session'}
          </span>
        </div>
      </div>

      {/* Models Section */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
            Available Models & Pipeline Roles ({provider.models.length})
          </h3>
          <span className="text-[10px] text-gray-400 font-mono">Managed by SentinelLM Gateway</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {provider.models.map((m) => {
            const isModelTesting = testingId === `${provider.id}_${m.id}`;
            const modelDiag = diagnosticResult[`${provider.id}_${m.id}`];

            return (
              <div
                key={m.id}
                className="p-4 rounded-xl bg-[#080C14] border border-gray-800/80 space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-white font-sans">{m.name}</span>
                    {m.isDefault && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase bg-cyan-950 text-cyan-300 border border-cyan-800">
                        Default
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-mono text-[#2DD4BF] block">{m.id}</span>
                  <p className="text-xs text-gray-400 font-sans mt-1">{m.role}</p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2">
                    {m.capabilities.map((cap) => (
                      <span
                        key={cap}
                        className="text-[9px] font-mono px-2 py-0.5 rounded bg-gray-900 text-gray-400 border border-gray-800"
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-800/80 flex items-center justify-between">
                  <span className="text-[10px] text-gray-500 font-mono">
                    {m.isClassifier ? 'AI Guardrail' : 'Upstream Target'}
                  </span>
                  <button
                    onClick={() => onTestConnection(provider.id, m.id)}
                    disabled={isModelTesting || provider.status === 'unconfigured'}
                    className="px-2.5 py-1 rounded bg-[#0E1420] hover:bg-gray-800 border border-gray-700 text-[11px] text-[#2DD4BF] font-mono transition disabled:opacity-40"
                  >
                    {isModelTesting ? 'Probing...' : 'Test Model'}
                  </button>
                </div>

                {modelDiag && (
                  <div
                    className={`p-2 rounded text-[10px] font-mono ${
                      modelDiag.ok
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800'
                        : 'bg-rose-950/60 text-rose-300 border border-rose-900'
                    }`}
                  >
                    {modelDiag.message || (modelDiag.ok ? 'Connection verified successfully.' : 'Probe failed.')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Diagnostics Output Section */}
      {diag && (
        <div className="p-4 rounded-xl bg-[#080C14] border border-gray-800 space-y-2 font-mono text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-gray-800">
            <div className="flex items-center space-x-2">
              <Zap className="w-4 h-4 text-[#2DD4BF]" />
              <span className="font-bold text-white uppercase">Diagnostic Probe Output</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                diag.ok
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  : 'bg-rose-950 text-rose-300 border-rose-800'
              }`}
            >
              {diag.ok ? 'SUCCESS (HTTP 200)' : 'PROBE FAILED'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <span className="text-gray-500 block">Measured Round-Trip:</span>
              <span className="text-cyan-300 font-bold">{diag.latencyMs || 0} ms</span>
            </div>
            <div>
              <span className="text-gray-500 block">Status Message:</span>
              <span className="text-gray-200">{diag.message || 'Probe completed.'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
