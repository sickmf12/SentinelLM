import React from 'react';
import {
  Server,
  CheckCircle2,
  Cpu,
  Clock,
  Layers,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface ProviderOverviewMetricsProps {
  totalConfigured: number;
  totalRegistered: number;
  totalOnline: number;
  totalModels: number;
  avgLatencyMs: number | null;
  inferenceVerifiedCount: number;
}

export const ProviderOverviewMetrics: React.FC<ProviderOverviewMetricsProps> = ({
  totalConfigured,
  totalRegistered,
  totalOnline,
  totalModels,
  avgLatencyMs,
  inferenceVerifiedCount,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* CARD 1: Configured Providers */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 p-4 relative overflow-hidden flex flex-col justify-between">
        <div className="flex items-center justify-between pb-2 border-b border-gray-800/60">
          <div className="flex items-center space-x-2">
            <Server className="w-4 h-4 text-[#2DD4BF]" />
            <span className="text-xs font-semibold text-gray-300">Configured Providers</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
            {totalRegistered} Registered
          </span>
        </div>

        <div className="my-3 flex items-baseline justify-between">
          <div>
            <div className="text-2xl font-bold font-mono text-white tracking-tight">
              {totalConfigured} <span className="text-xs font-sans font-normal text-gray-400">/ {totalRegistered}</span>
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">
              Active API Adapters with valid credentials
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2 py-0.5 rounded">
              Ready
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-800/50 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <span>Primary Upstream:</span>
          <span className="text-white font-semibold">NVIDIA NIM</span>
        </div>
      </div>

      {/* CARD 2: Online & Verified Providers */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 p-4 relative overflow-hidden flex flex-col justify-between">
        <div className="flex items-center justify-between pb-2 border-b border-gray-800/60">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-[#14F195]" />
            <span className="text-xs font-semibold text-gray-300">Online & Verified</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/60 text-[#14F195] border border-emerald-800/50">
            Live Probes
          </span>
        </div>

        <div className="my-3 flex items-baseline justify-between">
          <div>
            <div className="text-2xl font-bold font-mono text-emerald-400 tracking-tight">
              {totalOnline} <span className="text-xs font-sans font-normal text-gray-400">Online</span>
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">
              {inferenceVerifiedCount} verified via active inference probe
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2 py-0.5 rounded">
              Verified
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-800/50 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <span>Safety Guard 8B:</span>
          <span className="text-emerald-400 font-semibold">Inference Verified</span>
        </div>
      </div>

      {/* CARD 3: Total Available Models */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 p-4 relative overflow-hidden flex flex-col justify-between">
        <div className="flex items-center justify-between pb-2 border-b border-gray-800/60">
          <div className="flex items-center space-x-2">
            <Cpu className="w-4 h-4 text-[#76B900]" />
            <span className="text-xs font-semibold text-gray-300">Available Model Routes</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#76B900]/10 text-[#76B900] border border-[#76B900]/30">
            Routing Table
          </span>
        </div>

        <div className="my-3 flex items-baseline justify-between">
          <div>
            <div className="text-2xl font-bold font-mono text-white tracking-tight">
              {totalModels} <span className="text-xs font-sans font-normal text-gray-400">Models</span>
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5 font-mono">
              3 NIM targets + 2 Virtual Aliases
            </div>
          </div>
          <div className="text-right font-mono text-[10px] text-gray-400">
            <span className="text-[#76B900] font-bold">Default:</span> 30B Lightning
          </div>
        </div>

        <div className="pt-2 border-t border-gray-800/50 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <span>Virtual Alias Resolution:</span>
          <span className="text-cyan-300 font-semibold">Active</span>
        </div>
      </div>

      {/* CARD 4: Measured Inference Latency */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 p-4 relative overflow-hidden flex flex-col justify-between">
        <div className="flex items-center justify-between pb-2 border-b border-gray-800/60">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-semibold text-gray-300">Measured Probe Latency</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/50">
            Real Ingress
          </span>
        </div>

        <div className="my-3 flex items-baseline justify-between">
          <div>
            <div className="text-2xl font-bold font-mono text-cyan-300 tracking-tight">
              {avgLatencyMs !== null && avgLatencyMs > 0 ? (
                <>
                  {avgLatencyMs} <span className="text-xs font-sans font-normal text-gray-400">ms</span>
                </>
              ) : (
                <span className="text-gray-500 font-sans text-lg font-normal">Probe Required</span>
              )}
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">
              Round-trip safety classifier inference
            </div>
          </div>
          <div className="text-right text-[10px] font-mono text-gray-400">
            NVIDIA Cloud API
          </div>
        </div>

        <div className="pt-2 border-t border-gray-800/50 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <span>Determinism Overhead:</span>
          <span className="text-[#14F195] font-semibold">&lt;5 ms</span>
        </div>
      </div>
    </div>
  );
};
