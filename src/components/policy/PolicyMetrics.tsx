import React from 'react';
import {
  Shield,
  CheckCircle2,
  Layers,
  Sliders,
  AlertTriangle,
  Cpu,
} from 'lucide-react';

interface PolicyMetricsProps {
  totalRules: number;
  activeRules: number;
  categoryCount: number;
  blockThreshold: number;
  reviewThreshold: number;
  activeProfileName: string;
}

export const PolicyMetrics: React.FC<PolicyMetricsProps> = ({
  totalRules,
  activeRules,
  categoryCount,
  blockThreshold,
  reviewThreshold,
  activeProfileName,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Metric 1: Total Rules */}
      <div className="p-4 rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-sm relative overflow-hidden group hover:border-[#2DD4BF]/40 transition">
        <div className="absolute top-0 right-0 w-24 h-24 bg-[#2DD4BF]/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
            Total Security Rules
          </span>
          <div className="p-1.5 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <Shield className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold font-mono text-white">{totalRules}</span>
          <span className="text-xs text-gray-400">Rules</span>
        </div>
        <div className="mt-2 text-[11px] text-gray-400 flex items-center justify-between pt-2 border-t border-[#1E293B]">
          <span>Coverage</span>
          <span className="text-[#2DD4BF] font-mono font-medium">100% Ingress Surface</span>
        </div>
      </div>

      {/* Metric 2: Active Enforcement */}
      <div className="p-4 rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-sm relative overflow-hidden group hover:border-emerald-500/40 transition">
        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
            Active Enforcement Rules
          </span>
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold font-mono text-emerald-400">{activeRules}</span>
          <span className="text-xs text-emerald-500/80">/ {totalRules} Active</span>
        </div>
        <div className="mt-2 text-[11px] text-gray-400 flex items-center justify-between pt-2 border-t border-[#1E293B]">
          <span>Engine Execution</span>
          <span className="text-emerald-400 font-mono font-medium">&lt; 5ms Latency</span>
        </div>
      </div>

      {/* Metric 3: Detection Categories */}
      <div className="p-4 rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-sm relative overflow-hidden group hover:border-sky-500/40 transition">
        <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
            Detection Categories
          </span>
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400">
            <Layers className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-2xl font-bold font-mono text-white">{categoryCount}</span>
          <span className="text-xs text-gray-400">Categories</span>
        </div>
        <div className="mt-2 text-[11px] text-gray-400 flex items-center justify-between pt-2 border-t border-[#1E293B]">
          <span>Vectors</span>
          <span className="text-sky-400 font-mono font-medium">Injection, Exfil, Obfuscation</span>
        </div>
      </div>

      {/* Metric 4: Pipeline Arbitration */}
      <div className="p-4 rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition">
        <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-bl-full pointer-events-none transition-all group-hover:scale-110" />
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
            Pipeline Arbitration
          </span>
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
            <Sliders className="w-4 h-4" />
          </div>
        </div>
        <div className="flex items-baseline space-x-2">
          <span className="text-lg font-bold text-white truncate">{activeProfileName}</span>
        </div>
        <div className="mt-2 text-[11px] text-gray-400 flex items-center justify-between pt-2 border-t border-[#1E293B]">
          <span>Enforcement Range</span>
          <span className="font-mono text-gray-200">
            <span className="text-rose-400 font-semibold">&ge;{blockThreshold}</span>
            <span className="text-gray-500 mx-1">|</span>
            <span className="text-amber-400 font-semibold">&ge;{reviewThreshold}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
