import React, { useState, useEffect } from 'react';
import {
  Lock,
  Cpu,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { NvidiaCredentialsCard } from '../NvidiaCredentialsCard.tsx';
import { adminFetch } from '../../services/adminAuth.ts';

export const UpstreamCredentialsDock: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [upstreamStatus, setUpstreamStatus] = useState<{
    isConfigured: boolean;
    maskedKey?: string;
    models?: {
      lightning?: { isConfigured: boolean };
      contentSafety?: { isConfigured: boolean };
      safetyGuard8b?: { isConfigured: boolean };
    };
  } | null>(null);

  const fetchUpstreamStatus = async () => {
    try {
      const res = await adminFetch('/api/config/nvidia');
      if (res.ok) {
        const data = await res.json();
        setUpstreamStatus(data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchUpstreamStatus();
  }, []);

  const isConfigured = upstreamStatus?.isConfigured ?? false;

  return (
    <div className="rounded-2xl bg-[#0E1420] border border-[#1E293B] shadow-sm overflow-hidden">
      {/* Dock Bar */}
      <div className="p-4 bg-[#111928] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-[#76B900]/10 text-[#76B900] border border-[#76B900]/20">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-white tracking-wide">
                Upstream Provider Credentials & Encryption
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  isConfigured
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                }`}
              >
                {isConfigured ? 'AES-256-GCM ENCRYPTED' : 'UNCONFIGURED / LOCAL ONLY'}
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              NVIDIA NIM upstream API keys isolated for Lightning reasoning, Content Safety, and Safety Guard 8B.
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="px-3 py-1.5 rounded-xl bg-[#080C14] hover:bg-[#1E293B] border border-[#1E293B] text-xs font-mono text-gray-300 hover:text-white transition flex items-center space-x-1.5 shrink-0"
        >
          <span>{isOpen ? 'Collapse Upstream Keys' : 'Manage Upstream Keys'}</span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#2DD4BF]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#2DD4BF]" />
          )}
        </button>
      </div>

      {/* Expanded Upstream Credential Manager */}
      {isOpen && (
        <div className="p-5 border-t border-[#1E293B] bg-[#080C14]/50 animate-in fade-in duration-200">
          <NvidiaCredentialsCard onStatusChange={fetchUpstreamStatus} />
        </div>
      )}
    </div>
  );
};
