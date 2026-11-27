import React from 'react';
import {
  Server,
  PlayCircle,
  RefreshCw,
  Cpu,
  Layers,
  Database,
  Radio,
  Lock,
  Unlock,
} from 'lucide-react';

interface ProviderManagementHeaderProps {
  totalConfigured: number;
  totalOnline: number;
  totalModels: number;
  avgLatencyMs: number;
  testingAll: boolean;
  loading: boolean;
  onTestAll: () => void;
  onRefresh: () => void;
  isAdminAuthenticated: boolean;
}

export const ProviderManagementHeader: React.FC<ProviderManagementHeaderProps> = ({
  totalConfigured,
  totalOnline,
  totalModels,
  avgLatencyMs,
  testingAll,
  loading,
  onTestAll,
  onRefresh,
  isAdminAuthenticated,
}) => {
  return (
    <div className="space-y-3 pb-3 border-b border-gray-800/80">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-gray-400 mb-1">
            <span className="text-[#2DD4BF] font-semibold">SENTINEL-SOC</span>
            <span>/</span>
            <span>INFRASTRUCTURE</span>
            <span>/</span>
            <span className="text-gray-200">PROVIDER MANAGEMENT</span>
          </div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center space-x-2">
              <span>Provider Management</span>
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#76B900]/15 text-[#76B900] border border-[#76B900]/30 font-mono">
              AI Provider Operations Center
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1 max-w-2xl">
            Manage AI providers, model availability, upstream routing, and connectivity probes.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={onTestAll}
            disabled={testingAll || loading}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black font-bold text-xs transition shadow-md shadow-[#76B900]/10 disabled:opacity-50"
            title="Execute sequential active verification probes across all configured upstream models and services"
          >
            <PlayCircle className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{testingAll ? 'Testing Probes...' : 'Test All Providers'}</span>
          </button>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#0E1420] hover:bg-gray-800 border border-gray-700/80 text-xs text-gray-200 transition"
            title="Refresh live provider status and routing table"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2DD4BF] ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Status</span>
          </button>
        </div>
      </div>

      {/* Telemetry Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
        {/* Primary Generator */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
          <span className="text-gray-400">Primary Provider:</span>
          <span className="text-white font-semibold">NVIDIA NIM</span>
        </div>

        {/* Primary Model */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Radio className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-gray-400">Default Model:</span>
          <span className="text-cyan-300 font-semibold truncate">nvidia-chat (30B)</span>
        </div>

        {/* AI Safety Guard */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Layers className="w-3.5 h-3.5 text-[#14F195]" />
          <span className="text-gray-400">Safety Guardrail:</span>
          <span className="text-emerald-400 font-semibold truncate">Llama Guard 8B</span>
        </div>

        {/* Credential Store */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Lock className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-gray-400">Credentials:</span>
          <span className="text-indigo-300 font-semibold">AES-256-GCM</span>
        </div>
      </div>
    </div>
  );
};
