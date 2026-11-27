import React, { useState } from 'react';
import {
  Terminal,
  Shield,
  Copy,
  Check,
  Key,
  Cpu,
  ChevronRight,
  Server,
} from 'lucide-react';

interface ConsoleHeaderProps {
  model: string;
  authKey: string;
  activeKeyInfo?: {
    name: string;
    allowedModels: string[];
    maskedKey?: string;
  } | null;
  onCopyCurl: () => void;
  copiedCurl: boolean;
}

export const ConsoleHeader: React.FC<ConsoleHeaderProps> = ({
  model,
  authKey,
  activeKeyInfo,
  onCopyCurl,
  copiedCurl,
}) => {
  return (
    <div className="space-y-3 pb-2 border-b border-gray-800/80">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-[11px] font-mono text-gray-400">
        <span>Dashboard</span>
        <ChevronRight className="w-3 h-3 text-gray-600" />
        <span className="text-gray-300">LLM Gateway</span>
        <ChevronRight className="w-3 h-3 text-gray-600" />
        <span className="text-[#2DD4BF] font-semibold">Operations Console</span>
      </div>

      {/* Title & Actions Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-[#0E1420] border border-gray-800 shadow-inner">
            <Terminal className="w-5 h-5 text-[#2DD4BF]" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white tracking-tight flex items-center space-x-2">
              <span>Gateway Operations Console</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded font-normal bg-[#141C2B] text-cyan-300 border border-cyan-900/60">
                v1/chat/completions
              </span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Securely test and inspect LLM requests through SentinelLM's reverse proxy and tri-layer security guardrails.
            </p>
          </div>
        </div>

        {/* Quick Actions & Status Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Active Key Status */}
          {activeKeyInfo && (
            <div
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-[11px] font-mono text-gray-300"
              title={`Allowed Models: ${activeKeyInfo.allowedModels.join(', ')}`}
            >
              <Key className="w-3 h-3 text-[#14F195]" />
              <span className="text-gray-400 truncate max-w-[120px]">{activeKeyInfo.name}</span>
            </div>
          )}

          {/* Copy cURL */}
          <button
            type="button"
            onClick={onCopyCurl}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#141C2B] hover:bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-200 hover:text-white transition"
          >
            {copiedCurl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied cURL</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-gray-400" />
                <span>Copy cURL</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Connectivity & Gateway Telemetry Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-300">
          <Server className="w-3 h-3 text-[#2DD4BF]" />
          <span>Ingress Endpoint:</span>
          <span className="text-white font-bold">POST /v1/chat/completions</span>
        </span>

        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-300">
          <Cpu className="w-3 h-3 text-[#76B900]" />
          <span>Active Route:</span>
          <span className="text-emerald-300">{model}</span>
        </span>

        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-400">
          <Shield className="w-3 h-3 text-[#2DD4BF]" />
          <span>Pre-Inference Inspection:</span>
          <span className="text-cyan-300">Active</span>
        </span>
      </div>
    </div>
  );
};
