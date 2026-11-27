import React from 'react';
import { ArrowUpRight, ShieldCheck, Terminal, Search, Radio, Database } from 'lucide-react';
import { ShieldGraphic } from './ShieldGraphic.tsx';

interface SecurityIdentityHeroProps {
  onNavigate: (tab: any) => void;
  isNvidiaOnline?: boolean;
  isRagOnline?: boolean;
  isDbConnected?: boolean;
  totalInspected?: number;
}

export const SecurityIdentityHero: React.FC<SecurityIdentityHeroProps> = ({
  onNavigate,
  isNvidiaOnline = true,
  isRagOnline = true,
  isDbConnected = true,
}) => {
  const isAllOperational = isNvidiaOnline && isRagOnline && isDbConnected;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0B111D] via-[#0E1624] to-[#0A0F18] border border-[#1E293B] shadow-xl p-5 sm:p-6 lg:p-7">
      {/* Background cyber grid & glow accents */}
      <div className="absolute inset-0 bg-[radial-gradient(#1E293B_1px,transparent_1px)] [background-size:24px_24px] opacity-20 pointer-events-none" />
      <div className="absolute -top-20 -right-20 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-72 h-72 bg-[#76B900]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8">
        {/* Left Side: Prominent 3D Shield Graphic & Identity */}
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7 shrink-0 text-center sm:text-left w-full lg:w-auto">
          {/* Enhanced Visual Shield Centerpiece */}
          <div className="p-2 sm:p-3 rounded-2xl bg-gradient-to-b from-[#141E30]/60 to-[#0A101A]/80 border border-teal-500/20 shadow-inner">
            <ShieldGraphic className="w-28 h-28 sm:w-32 sm:h-32 lg:w-36 lg:h-36 drop-shadow-[0_0_35px_rgba(45,212,191,0.25)]" isOnline={isAllOperational} />
          </div>

          <div className="space-y-2 max-w-xl">
            {/* Clean Status Badges */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-950/80 text-teal-300 border border-teal-500/40 shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-400" />
                </span>
                <span>Gateway Shield Active</span>
              </span>

              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium bg-[#111A28] text-gray-300 border border-gray-800">
                Port 3000 Ingress
              </span>

              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#111A28] text-emerald-400 border border-emerald-900/60">
                Balanced Gateway Policy
              </span>
            </div>

            {/* Main Title & Description */}
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                SENTINEL<span className="text-teal-400">LM</span>
                <span className="ml-2.5 text-xs sm:text-sm font-medium text-gray-400">
                  Enterprise AI Security Gateway
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed font-sans">
                Real-time security gateway inspecting client completions prior to upstream forwarding. 
                Tri-layer defense combines the <span className="text-white font-medium">15-Category Deterministic Engine</span>, 
                <span className="text-teal-300 font-medium"> NVIDIA Safety Guard 8B</span>, and 
                <span className="text-indigo-300 font-medium"> BGE-M3 RAG Threat Intelligence</span>.
              </p>
            </div>

            {/* Telemetry Indicator Row */}
            <div className="pt-0.5 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-gray-400">
              <div className="flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                <span>Deterministic rules: <strong className="text-white font-medium font-mono">15 Active</strong></span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Radio className="w-3.5 h-3.5 text-[#76B900]" />
                <span>NVIDIA Safety Guard: <strong className="text-white font-medium">{isNvidiaOnline ? 'Online' : 'Degraded Fallback'}</strong></span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Database className="w-3.5 h-3.5 text-indigo-400" />
                <span>ChromaDB Vector: <strong className="text-white font-medium">{isRagOnline ? '24 Signatures' : 'Local Fallback'}</strong></span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Quick Action Launchers */}
        <div className="flex flex-row lg:flex-col items-center sm:items-end justify-center gap-2.5 shrink-0 w-full lg:w-auto">
          <button
            onClick={() => onNavigate('gateway-playground')}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 text-xs sm:text-sm font-semibold transition shadow-lg shadow-teal-500/20 flex items-center justify-center space-x-2 group cursor-pointer"
          >
            <Terminal className="w-4 h-4 text-slate-950 group-hover:scale-110 transition-transform" />
            <span>Launch Gateway Playground</span>
            <ArrowUpRight className="w-4 h-4 text-slate-950 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </button>

          <button
            onClick={() => onNavigate('prompt-scanner')}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#111928] hover:bg-slate-800 text-gray-200 border border-slate-700 text-xs sm:text-sm font-medium transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-teal-400" />
            <span>Manual Prompt Scanner</span>
          </button>
        </div>
      </div>
    </div>
  );
};
