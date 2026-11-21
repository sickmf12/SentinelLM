import React from 'react';
import { Shield, Activity, Cpu, Database, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';

interface HeaderProps {
  health: {
    status: string;
    nvidia: { status: string; latencyMs: number };
    ragService?: { status: string; latencyMs: number };
    chromaDb?: { status: string };
    fallbackPolicy?: { isActive: boolean; mode: string };
    database?: { isConfigured: boolean; status: string };
    providers: Array<{ provider: string; status: string; latencyMs: number }>;
  } | null;
  onOpenPlayground: () => void;
}

export const Header: React.FC<HeaderProps> = ({ health, onOpenPlayground }) => {
  const isNvidiaOnline = health?.nvidia?.status === 'online';
  const isRagOnline = health?.ragService?.status === 'online' && health?.chromaDb?.status === 'online';
  const isFallback = health?.fallbackPolicy?.isActive ?? true;
  const isDbOnline = health?.database?.status === 'connected';

  return (
    <header className="h-16 border-b border-gray-800 bg-[#0B101B]/95 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Brand & Tagline */}
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#76B900] to-emerald-600 flex items-center justify-center shadow-lg shadow-[#76B900]/20">
          <Shield className="w-6 h-6 text-black stroke-[2.5]" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-lg tracking-wider text-white">SENTINEL<span className="text-[#76B900]">LM</span></span>
            <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30">v2.0 GATEWAY</span>
          </div>
          <p className="text-xs text-gray-400 hidden sm:block">Multi-Provider LLM Security Gateway & Prompt Injection Firewall</p>
        </div>
      </div>

      {/* Real-time Status Badges */}
      <div className="flex items-center space-x-3 sm:space-x-5">
        {/* NVIDIA Nemotron Status */}
        <div className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#111928] border border-gray-800 text-xs">
          <Cpu className={`w-3.5 h-3.5 ${isNvidiaOnline ? 'text-[#76B900]' : 'text-amber-400'}`} />
          <span className="text-gray-400">Nemotron 3.5:</span>
          <span className={`font-semibold ${isNvidiaOnline ? 'text-emerald-400' : 'text-amber-300'}`}>
            {isNvidiaOnline ? 'Online' : 'Fallback / Local'}
          </span>
          {isNvidiaOnline && <span className="text-gray-500 font-mono text-[10px]">{health?.nvidia.latencyMs}ms</span>}
        </div>

        {/* RAG Intel Status */}
        <div className="hidden lg:flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#111928] border border-gray-800 text-xs">
          <Database className={`w-3.5 h-3.5 ${isRagOnline ? 'text-cyan-400' : 'text-amber-400'}`} />
          <span className="text-gray-400">RAG Threat Intel:</span>
          <span className={`font-semibold ${isRagOnline ? 'text-cyan-300' : 'text-amber-300'}`}>
            {isRagOnline ? 'Online (ChromaDB)' : 'Fallback Policy Active'}
          </span>
        </div>

        {/* PostgreSQL Database Status */}
        <div className="hidden xl:flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#111928] border border-gray-800 text-xs">
          <Database className={`w-3.5 h-3.5 ${isDbOnline ? 'text-indigo-400' : 'text-amber-400'}`} />
          <span className="text-gray-400">PostgreSQL:</span>
          <span className={`font-semibold ${isDbOnline ? 'text-indigo-300' : 'text-amber-300'}`}>
            {isDbOnline ? 'Connected' : 'Local Fallback'}
          </span>
        </div>

        {/* Gateway Active Pill */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-emerald-950/60 border border-emerald-800/80 text-xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#76B900] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#76B900]"></span>
          </span>
          <span className="text-emerald-300 font-medium font-mono">PORT 3000 INGRESS</span>
        </div>

        {/* Test in Gateway Button */}
        <button
          onClick={onOpenPlayground}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-[#76B900] hover:bg-[#68a400] text-black font-semibold text-xs transition shadow-md shadow-[#76B900]/20"
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Live Gateway</span>
        </button>
      </div>
    </header>
  );
};
