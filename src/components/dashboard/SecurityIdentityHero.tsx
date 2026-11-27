import React from 'react';
import { ArrowUpRight, ShieldCheck, Terminal, Search, Radio, Lock } from 'lucide-react';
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
  totalInspected = 0,
}) => {
  const isAllOperational = isNvidiaOnline && isRagOnline && isDbConnected;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0C121D] via-[#0E1624] to-[#0A0F18] border border-[#1E293B] shadow-2xl p-6 sm:p-8">
      {/* Background cyber grid & glow accents */}
      <div className="absolute inset-0 bg-[radial-gradient(#1E293B_1px,transparent_1px)] [background-size:24px_24px] opacity-25 pointer-events-none" />
      <div className="absolute -top-24 -right-24 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-[#76B900]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
        {/* Left side: Central 3D Shield Graphic & Glowing Crest */}
        <div className="flex flex-col sm:flex-row items-center gap-6 shrink-0 text-center sm:text-left">
          <ShieldGraphic className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 drop-shadow-[0_0_35px_rgba(45,212,191,0.25)]" isOnline={isAllOperational} />

          <div className="space-y-2 max-w-xl">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold tracking-wider bg-teal-950/80 text-teal-300 border border-teal-500/40 shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-400" />
                </span>
                <span>GATEWAY SHIELD ACTIVE</span>
              </span>

              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-[#111A28] text-gray-400 border border-gray-800">
                PORT 3000 INGRESS
              </span>

              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#111A28] text-emerald-400 border border-emerald-900/60">
                POLICY: BALANCED
              </span>
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                SENTINEL<span className="text-teal-400">LM</span>
                <span className="ml-2.5 text-xs sm:text-sm font-semibold tracking-widest uppercase text-gray-400 font-mono">
                  Enterprise AI Security Gateway
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                Autonomous defense intercepting client completions in real time. Tri-layer security arbitration powered by the 
                <span className="text-white font-medium"> 15-Category Deterministic Engine</span>, 
                <span className="text-teal-300 font-medium"> NVIDIA Safety Guard 8B</span>, and 
                <span className="text-indigo-300 font-medium"> BGE-M3 RAG Threat Intelligence</span>.
              </p>
            </div>

            {/* Defense telemetry indicators */}
            <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-mono text-gray-400">
              <div className="flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                <span>Deterministic Rules: <strong className="text-white font-semibold">15 Active</strong></span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Radio className="w-3.5 h-3.5 text-[#76B900]" />
                <span>NVIDIA Safety Guard: <strong className="text-white font-semibold">{isNvidiaOnline ? 'Online' : 'Degraded'}</strong></span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Lock className="w-3.5 h-3.5 text-indigo-400" />
                <span>ChromaDB Vector: <strong className="text-white font-semibold">{isRagOnline ? 'Online (24 Vectors)' : 'Fallback'}</strong></span>
              </div>
            </div>
          </div>
        </div>

        {/* Right side: Quick Action Launchers */}
        <div className="flex flex-row lg:flex-col items-center sm:items-end justify-center gap-3 shrink-0 w-full lg:w-auto">
          <button
            onClick={() => onNavigate('gateway-playground')}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 text-xs sm:text-sm font-bold transition shadow-lg shadow-teal-500/20 flex items-center justify-center space-x-2 group cursor-pointer"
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
