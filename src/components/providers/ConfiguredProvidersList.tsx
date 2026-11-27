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
  ChevronRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export interface ProviderItem {
  id: string;
  name: string;
  providerType: 'upstream_llm' | 'development' | 'compatible' | 'infrastructure';
  endpoint: string;
  models: Array<{
    id: string;
    name: string;
    role: string;
    isDefault?: boolean;
    capabilities: string[];
    isClassifier?: boolean;
  }>;
  status: 'online' | 'offline' | 'unconfigured' | 'degraded';
  verificationStatus: 'inference_verified' | 'connection_verified' | 'configured' | 'not_tested' | 'unavailable';
  isDefaultProvider: boolean;
  latencyMs: number;
  lastChecked?: string;
  description: string;
}

interface ConfiguredProvidersListProps {
  providers: ProviderItem[];
  selectedProviderId: string;
  onSelectProvider: (id: string) => void;
  onTestProvider: (id: string, model?: string) => void;
  testingId: string | null;
}

export const ConfiguredProvidersList: React.FC<ConfiguredProvidersListProps> = ({
  providers,
  selectedProviderId,
  onSelectProvider,
  onTestProvider,
  testingId,
}) => {
  const getVerificationBadge = (vStatus: ProviderItem['verificationStatus']) => {
    switch (vStatus) {
      case 'inference_verified':
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Inference Verified</span>
          </span>
        );
      case 'connection_verified':
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-cyan-950/80 text-cyan-300 border border-cyan-800 flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            <span>Connection Verified</span>
          </span>
        );
      case 'configured':
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-semibold bg-blue-950/60 text-blue-300 border border-blue-800">
            Configured
          </span>
        );
      case 'not_tested':
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono bg-gray-800 text-gray-400 border border-gray-700">
            Not Tested
          </span>
        );
      default:
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-rose-950/80 text-rose-300 border border-rose-800">
            Unavailable
          </span>
        );
    }
  };

  const getProviderIcon = (id: string) => {
    switch (id) {
      case 'nvidia':
        return <Cpu className="w-5 h-5 text-[#76B900]" />;
      case 'gemini':
        return <Server className="w-5 h-5 text-emerald-400" />;
      case 'compatible':
        return <Radio className="w-5 h-5 text-purple-400" />;
      case 'rag_service':
      case 'chromadb':
      case 'database':
        return <Database className="w-5 h-5 text-cyan-400" />;
      default:
        return <Server className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
          Configured AI Providers & Data Engines ({providers.length})
        </h3>
        <span className="text-[10px] text-gray-400 font-mono">Select to inspect details</span>
      </div>

      <div className="space-y-2.5">
        {providers.map((p) => {
          const isSelected = selectedProviderId === p.id;
          const isTesting = testingId === p.id;

          return (
            <div
              key={p.id}
              onClick={() => onSelectProvider(p.id)}
              className={`p-4 rounded-xl border transition cursor-pointer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-[#131B2E] border-[#2DD4BF] shadow-lg shadow-[#2DD4BF]/5'
                  : 'bg-[#0E1420] border-gray-800/80 hover:border-gray-700 hover:bg-[#111928]'
              }`}
            >
              {/* Provider Identity & Model Badges */}
              <div className="flex items-start space-x-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                    p.id === 'nvidia'
                      ? 'bg-[#76B900]/10 border-[#76B900]/30'
                      : p.id === 'compatible'
                      ? 'bg-purple-950/40 border-purple-800/50'
                      : 'bg-gray-900 border-gray-800'
                  }`}
                >
                  {getProviderIcon(p.id)}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-white font-sans">{p.name}</h4>
                    {p.isDefaultProvider && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase bg-[#76B900]/15 text-[#76B900] border border-[#76B900]/30 font-mono">
                        Primary Default
                      </span>
                    )}
                    {getVerificationBadge(p.verificationStatus)}
                  </div>

                  <p className="text-xs text-gray-400 font-sans line-clamp-1 max-w-lg">
                    {p.description}
                  </p>

                  {/* Configured Models Strip */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {p.models.map((m) => (
                      <span
                        key={m.id}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                          m.isDefault
                            ? 'bg-cyan-950/60 text-cyan-300 border-cyan-800/80 font-semibold'
                            : 'bg-black/50 text-gray-300 border-gray-800'
                        }`}
                      >
                        {m.name}
                        {m.isDefault && ' (Default)'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Status and Action Buttons */}
              <div className="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-end shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-800">
                <div className="text-right font-mono text-xs hidden md:block">
                  <div className="text-gray-300 font-semibold">
                    {p.latencyMs > 0 ? `${p.latencyMs} ms` : 'Not Probed'}
                  </div>
                  <span className="text-[10px] text-gray-500">Latency</span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTestProvider(p.id);
                  }}
                  disabled={isTesting || p.status === 'unconfigured'}
                  className="px-3 py-1.5 rounded-lg bg-[#080C14] hover:bg-gray-800 border border-gray-700 text-xs text-gray-200 font-medium transition flex items-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Run live connection probe"
                >
                  <Zap className={`w-3.5 h-3.5 text-[#2DD4BF] ${isTesting ? 'animate-spin' : ''}`} />
                  <span>{isTesting ? 'Probing...' : 'Probe'}</span>
                </button>

                <ChevronRight
                  className={`w-4 h-4 transition ${
                    isSelected ? 'text-[#2DD4BF] translate-x-0.5' : 'text-gray-600'
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
