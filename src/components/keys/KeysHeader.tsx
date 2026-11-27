import React from 'react';
import {
  KeyRound,
  Plus,
  ShieldCheck,
  Server,
  Lock,
  RefreshCw,
  Terminal,
} from 'lucide-react';

interface KeysHeaderProps {
  activeCount: number;
  totalCount: number;
  isDrawerOpen: boolean;
  onToggleDrawer: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const KeysHeader: React.FC<KeysHeaderProps> = ({
  activeCount,
  totalCount,
  isDrawerOpen,
  onToggleDrawer,
  onRefresh,
  isRefreshing,
}) => {
  return (
    <div className="space-y-4 pb-4 border-b border-[#1E293B]">
      {/* Top Editorial Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-[10px] font-mono tracking-wider uppercase text-gray-500">
            <span className="text-[#2DD4BF] font-semibold">GATEWAY.INGRESS.KEYSTORE</span>
            <span>//</span>
            <span>RFC-6750 BEARER AUTHORIZATION</span>
            <span>//</span>
            <span className="text-gray-400">ZERO-PLAINTEXT DISK GUARANTEE</span>
          </div>

          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-xl font-bold text-white tracking-tight">
                  Client Access Keys & Ingress Integration
                </h1>
                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{activeCount} Active / {totalCount} Registered</span>
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Issue and govern application bearer tokens, define strict model access boundaries, and manage OpenAI SDK drop-in integration.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2.5">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-xl bg-[#111928] hover:bg-[#1E293B] border border-[#1E293B] text-gray-400 hover:text-white transition shadow-sm"
            title="Refresh keystore status"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#2DD4BF]' : ''}`} />
          </button>

          <button
            onClick={onToggleDrawer}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 shadow-lg ${
              isDrawerOpen
                ? 'bg-[#1E293B] text-gray-200 border border-gray-700'
                : 'bg-[#2DD4BF] hover:bg-[#14F195] text-black shadow-[#2DD4BF]/20'
            }`}
          >
            <Plus className={`w-4 h-4 transition-transform ${isDrawerOpen ? 'rotate-45' : ''}`} />
            <span>{isDrawerOpen ? 'Close Provisioning' : 'Provision Credential'}</span>
          </button>
        </div>
      </div>

      {/* Architecture Spec Strip (Distinctive, informative telemetry - NOT generic 4-card grid) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 p-2.5 rounded-xl bg-[#0E1420] border border-[#1E293B] text-xs font-mono">
        <div className="flex items-center space-x-2 px-2 py-1">
          <Server className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" />
          <div className="truncate">
            <span className="text-gray-500 text-[10px] block">INGRESS ENDPOINT</span>
            <span className="text-gray-200 font-semibold text-[11px]">http://localhost:3000/v1</span>
          </div>
        </div>

        <div className="flex items-center space-x-2 px-2 py-1 border-l-0 md:border-l border-[#1E293B]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <div className="truncate">
            <span className="text-gray-500 text-[10px] block">STORAGE INTEGRITY</span>
            <span className="text-emerald-400 font-semibold text-[11px]">SHA-256 Salted Hashing</span>
          </div>
        </div>

        <div className="flex items-center space-x-2 px-2 py-1 border-l-0 md:border-l border-[#1E293B]">
          <Lock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <div className="truncate">
            <span className="text-gray-500 text-[10px] block">UPSTREAM PROVIDER</span>
            <span className="text-cyan-300 font-semibold text-[11px]">AES-256-GCM Encrypted</span>
          </div>
        </div>

        <div className="flex items-center space-x-2 px-2 py-1 border-l-0 md:border-l border-[#1E293B]">
          <Terminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <div className="truncate">
            <span className="text-gray-500 text-[10px] block">RATE LIMIT QUOTA</span>
            <span className="text-amber-300 font-semibold text-[11px]">60 req/min per Client</span>
          </div>
        </div>
      </div>
    </div>
  );
};
