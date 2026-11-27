import React from 'react';
import {
  Layers,
  ChevronRight,
  Database,
  Radio,
  Shield,
  Activity,
  Cpu,
} from 'lucide-react';

interface ThreatIntelHeaderProps {
  totalSignatures: number;
  collectionsCount: number;
  isChromaOnline: boolean;
  isRagOnline: boolean;
}

export const ThreatIntelHeader: React.FC<ThreatIntelHeaderProps> = ({
  totalSignatures,
  collectionsCount,
  isChromaOnline,
  isRagOnline,
}) => {
  return (
    <div className="space-y-3 pb-2 border-b border-gray-800/80">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-[11px] font-mono text-gray-400">
        <span>Dashboard</span>
        <ChevronRight className="w-3 h-3 text-gray-600" />
        <span className="text-gray-300">Security Intelligence</span>
        <ChevronRight className="w-3 h-3 text-gray-600" />
        <span className="text-[#2DD4BF] font-semibold">Threat Intelligence & RAG Operations Center</span>
      </div>

      {/* Main Title Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-[#0E1420] border border-gray-800 shadow-inner">
            <Layers className="w-5 h-5 text-[#2DD4BF]" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white tracking-tight flex items-center space-x-2">
              <span>Threat Intelligence & Retrieval Operations Center</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded font-normal bg-[#141C2B] text-cyan-300 border border-cyan-900/60">
                BGE-M3 / ChromaDB
              </span>
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Semantic vector retrieval engine inspecting verified prompt injection signatures, jailbreak heuristics, and MITRE ATLAS / OWASP GenAI Top 10 patterns.
            </p>
          </div>
        </div>

        {/* Global Status Badges */}
        <div className="flex items-center space-x-2 shrink-0">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#0E1420] border border-gray-800 text-[11px] font-mono text-gray-300">
            <Database className="w-3.5 h-3.5 text-[#14F195]" />
            <span>{totalSignatures} Signatures across {collectionsCount} Collections</span>
          </div>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-300">
          <Cpu className="w-3 h-3 text-[#2DD4BF]" />
          <span>Embedding Model:</span>
          <span className="text-white font-bold">BAAI/bge-m3</span>
        </span>

        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-300">
          <Activity className="w-3 h-3 text-[#76B900]" />
          <span>Vector Dimensions:</span>
          <span className="text-emerald-300">1024 dims (Cosine)</span>
        </span>

        <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#0B101B] border border-gray-800/80 text-gray-300">
          <Shield className="w-3 h-3 text-cyan-400" />
          <span>Knowledge Guardrail:</span>
          <span className="text-cyan-300">Zero-Poisoning Curated Index</span>
        </span>
      </div>
    </div>
  );
};
