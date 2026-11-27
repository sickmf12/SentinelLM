import React, { useState, useEffect } from 'react';
import { Shield, Activity, Cpu, Database, Lock, Unlock, Radio, ChevronRight } from 'lucide-react';
import { isManagementAuthenticated, clearManagementToken } from '../services/adminAuth.ts';
import { AdminAuthModal } from './AdminAuthModal.tsx';
import { NavTab } from './Sidebar.tsx';

interface HeaderProps {
  currentTab?: NavTab;
  health: {
    status: string;
    nvidia: { status: string; latencyMs: number };
    ragService?: { status: string; latencyMs: number };
    chromaDb?: { status: string };
    fallbackPolicy?: { isActive: boolean; mode: string };
    database?: { isConfigured: boolean; status: string; latencyMs?: number };
    providers: Array<{ provider: string; status: string; latencyMs: number }>;
  } | null;
  onOpenPlayground: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Overview Dashboard',
  'prompt-scanner': 'Prompt Security Scanner',
  'document-scanner': 'Document & Image Scanner',
  'gateway-playground': 'LLM Gateway Playground',
  providers: 'Upstream Model Providers',
  'threat-intel': 'Threat Intelligence (RAG)',
  'audit-logs': 'Audit Logs & Telemetry',
  'test-lab': 'Evaluation Test Lab',
  'policy-engine': 'Policy & Decision Rules',
  'api-keys': 'Client API Keys',
};

export const Header: React.FC<HeaderProps> = ({ currentTab = 'dashboard', health, onOpenPlayground }) => {
  const [isAdminAuth, setIsAdminAuth] = useState(isManagementAuthenticated());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  useEffect(() => {
    const onAuth = () => setIsAdminAuth(true);
    const onUnauth = () => setIsAdminAuth(false);
    window.addEventListener('sentinel-admin-authorized', onAuth);
    window.addEventListener('sentinel-admin-unauthorized', onUnauth);
    return () => {
      window.removeEventListener('sentinel-admin-authorized', onAuth);
      window.removeEventListener('sentinel-admin-unauthorized', onUnauth);
    };
  }, []);

  const isNvidiaOnline = health?.nvidia?.status === 'online';
  const isRagOnline = health?.ragService?.status === 'online' && health?.chromaDb?.status === 'online';
  const isDbOnline = health?.database?.status === 'connected';

  const currentViewTitle = TAB_TITLES[currentTab] || 'Overview Dashboard';

  return (
    <header className="h-16 border-b border-[#161F2E] bg-[#070A0F]/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Brand & Breadcrumb */}
      <div className="flex items-center space-x-3.5">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-400 via-emerald-500 to-[#76B900] flex items-center justify-center shadow-lg shadow-teal-500/20 shrink-0">
          <Shield className="w-5 h-5 text-slate-950 stroke-[2.5]" />
        </div>

        <div>
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-base sm:text-lg tracking-wider text-white">
              SENTINEL<span className="text-teal-400">LM</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-xs sm:text-sm font-semibold text-gray-200">
              {currentViewTitle}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 hidden md:block">
            Multi-Provider LLM Security Gateway & Prompt Injection Firewall
          </p>
        </div>
      </div>

      {/* Real-time Infrastructure Status Badges */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* NVIDIA Nemotron Lightning */}
        <div className="hidden lg:flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-xs">
          <Cpu className={`w-3.5 h-3.5 ${isNvidiaOnline ? 'text-teal-400' : 'text-amber-400'}`} />
          <span className="text-gray-400 text-[11px]">NVIDIA NIM:</span>
          <span className={`font-semibold font-mono text-[11px] ${isNvidiaOnline ? 'text-emerald-400' : 'text-amber-300'}`}>
            {isNvidiaOnline ? 'Online' : 'Degraded'}
          </span>
        </div>

        {/* NVIDIA Safety Guard 8B */}
        <div className="hidden xl:flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-xs">
          <Shield className={`w-3.5 h-3.5 ${isNvidiaOnline ? 'text-[#76B900]' : 'text-amber-400'}`} />
          <span className="text-gray-400 text-[11px]">Safety Guard:</span>
          <span className={`font-semibold font-mono text-[11px] ${isNvidiaOnline ? 'text-[#76B900]' : 'text-amber-300'}`}>
            {isNvidiaOnline ? '8B Active' : 'Fallback'}
          </span>
        </div>

        {/* RAG / ChromaDB Status */}
        <div className="hidden md:flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-xs">
          <Database className={`w-3.5 h-3.5 ${isRagOnline ? 'text-cyan-400' : 'text-amber-400'}`} />
          <span className="text-gray-400 text-[11px]">RAG (BGE-M3):</span>
          <span className={`font-semibold font-mono text-[11px] ${isRagOnline ? 'text-cyan-300' : 'text-amber-300'}`}>
            {isRagOnline ? 'ChromaDB' : 'Fallback'}
          </span>
        </div>

        {/* PostgreSQL Database Status */}
        <div className="hidden sm:flex items-center space-x-2 px-2.5 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-xs">
          <Database className={`w-3.5 h-3.5 ${isDbOnline ? 'text-indigo-400' : 'text-amber-400'}`} />
          <span className="text-gray-400 text-[11px]">PostgreSQL:</span>
          <span className={`font-semibold font-mono text-[11px] ${isDbOnline ? 'text-indigo-300' : 'text-amber-300'}`}>
            {isDbOnline ? 'Connected' : 'Fallback'}
          </span>
        </div>

        {/* Gateway Active Pill */}
        <div className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-teal-950/70 border border-teal-700/80 text-xs font-mono">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-400" />
          </span>
          <span className="text-teal-300 font-semibold text-[11px]">PORT 3000</span>
        </div>

        {/* Admin Session Lock / Unlock Button */}
        <button
          onClick={() => {
            if (isAdminAuth) {
              clearManagementToken();
            } else {
              setIsAuthModalOpen(true);
            }
          }}
          title={isAdminAuth ? 'Admin session active (Click to lock)' : 'Admin authentication required (Click to login)'}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
            isAdminAuth
              ? 'bg-emerald-950/70 border-emerald-700/80 text-emerald-300 hover:bg-emerald-900/60'
              : 'bg-[#141C2B] border-gray-700 text-gray-300 hover:bg-gray-700/80 hover:text-white'
          }`}
        >
          {isAdminAuth ? <Unlock className="w-3.5 h-3.5 text-emerald-400" /> : <Lock className="w-3.5 h-3.5 text-amber-400" />}
          <span className="hidden sm:inline">{isAdminAuth ? 'Admin Active' : 'Admin Locked'}</span>
        </button>

        {/* Live Gateway Playground Button */}
        <button
          onClick={onOpenPlayground}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-bold text-xs transition shadow-md shadow-teal-500/20 cursor-pointer"
        >
          <Activity className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Gateway</span>
        </button>
      </div>

      <AdminAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </header>
  );
};
