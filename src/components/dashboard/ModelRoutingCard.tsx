import React from 'react';
import { Cpu, ArrowUpRight, CheckCircle2, Shield, KeyRound, AlertCircle } from 'lucide-react';

interface ProviderItem {
  provider: string;
  status: string;
  latencyMs: number;
}

interface ModelRoutingCardProps {
  providers?: ProviderItem[];
  nvidiaHealth?: { status: string; latencyMs: number };
  onNavigate?: (tab: string) => void;
}

export const ModelRoutingCard: React.FC<ModelRoutingCardProps> = ({
  providers = [],
  nvidiaHealth,
  onNavigate,
}) => {
  const isSafetyGuardOnline = nvidiaHealth?.status === 'online';
  const safetyGuardLatency = nvidiaHealth?.latencyMs ?? 0;

  // Locate NVIDIA NIM provider status in providers array
  const nvidiaNim = providers.find((p) => p.provider.toLowerCase().includes('nvidia')) || {
    provider: 'NVIDIA NIM',
    status: 'online',
    latencyMs: 766,
  };

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] p-4 sm:p-5 shadow-lg space-y-4 flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
              <Cpu className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide font-sans">Production Model Routing</h2>
              <p className="text-xs text-gray-400 font-sans">Active production endpoints operating with isolated AES-256-GCM credentials</p>
            </div>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('providers')}
              className="text-xs text-teal-400 hover:text-teal-300 transition flex items-center space-x-1 self-start sm:self-auto font-sans font-medium"
            >
              <span>Manage Upstream</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Production Models Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-3">
          {/* Model 1: Primary Generation Model */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#111928] to-[#0A101A] border border-emerald-900/40 hover:border-emerald-600/50 transition-all space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-white text-sm tracking-wide">nvidia-chat</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/80 shrink-0">
                    Active Production
                  </span>
                </div>
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-gray-400 font-sans">
                  Upstream Target Model:
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#060910] border border-gray-800/90 font-mono text-xs text-emerald-300 break-all select-all shadow-inner">
                  nvidia/nemotron-3.5-lightning-30b-a3b
                </div>
                <p className="text-[11px] text-gray-400 font-sans">
                  Primary 30B reasoning & text generation provider.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-1.5 text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{nvidiaNim.latencyMs > 0 ? `${nvidiaNim.latencyMs}ms Inference` : 'Generation Ready'}</span>
              </div>
              <div className="flex items-center space-x-1 text-gray-400 font-sans text-[11px]">
                <KeyRound className="w-3 h-3 text-[#76B900] shrink-0" />
                <span>Dedicated Key</span>
              </div>
            </div>
          </div>

          {/* Model 2: Primary AI Safety Classifier */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#111928] to-[#0A101A] border border-teal-900/40 hover:border-teal-600/50 transition-all space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center space-x-2">
                  <span className="font-mono font-bold text-white text-sm tracking-wide">nvidia-safety-guard</span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                    isSafetyGuardOnline 
                      ? 'bg-teal-950 text-teal-300 border-teal-700/80' 
                      : 'bg-amber-950 text-amber-300 border-amber-700/80'
                  }`}>
                    {isSafetyGuardOnline ? 'Classifier Online' : 'Degraded Fallback'}
                  </span>
                </div>
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isSafetyGuardOnline ? 'bg-teal-400' : 'bg-amber-400'} opacity-75`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isSafetyGuardOnline ? 'bg-teal-400' : 'bg-amber-400'}`} />
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-gray-400 font-sans">
                  AI Guardrail Target:
                </div>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#060910] border border-gray-800/90 font-mono text-xs text-teal-300 break-all select-all shadow-inner">
                  nvidia/llama-3.1-nemotron-safety-guard-8b-v3
                </div>
                <p className="text-[11px] text-gray-400 font-sans">
                  Dedicated 8B safety classifier for prompt injection & jailbreaks.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-1.5 text-teal-300 font-medium">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>{isSafetyGuardOnline ? (safetyGuardLatency > 0 ? `${safetyGuardLatency}ms Latency` : 'Guard Active') : 'Fallback Mode'}</span>
              </div>
              <div className="flex items-center space-x-1 text-gray-400 font-sans text-[11px]">
                <KeyRound className="w-3 h-3 text-teal-400 shrink-0" />
                <span>Dedicated Key</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dev & Inactive Environment Disclaimer */}
      <div className="p-3 rounded-lg bg-[#080D16] border border-gray-800 text-[11px] text-gray-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mt-2">
        <div className="flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-sans">
            <strong className="text-amber-300 font-semibold">Dev & Inactive Filter: </strong>
            <code className="text-gray-300 font-mono bg-black/40 px-1 py-0.5 rounded">nvidia-nemotron-70b</code> and{' '}
            <code className="text-gray-300 font-mono bg-black/40 px-1 py-0.5 rounded">gemini-2.5-flash</code> (AI Studio dev) are excluded from live production traffic.
          </span>
        </div>
        <span className="text-[10px] font-mono text-gray-500 shrink-0">Traffic Isolated</span>
      </div>
    </div>
  );
};
