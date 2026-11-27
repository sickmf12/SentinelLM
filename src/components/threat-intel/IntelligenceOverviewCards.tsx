import React from 'react';
import {
  Server,
  Database,
  ShieldCheck,
  Radio,
  Sliders,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';

interface IntelligenceOverviewCardsProps {
  healthData: any;
  relevanceThreshold: number;
  updatingThreshold: boolean;
  onUpdateThreshold: (val: number) => void;
  totalVerifiedRecords: number;
  collectionsCount: number;
}

export const IntelligenceOverviewCards: React.FC<IntelligenceOverviewCardsProps> = ({
  healthData,
  relevanceThreshold,
  updatingThreshold,
  onUpdateThreshold,
  totalVerifiedRecords,
  collectionsCount,
}) => {
  const isRagServiceOnline = healthData?.ragService?.status === 'online';
  const isChromaOnline = healthData?.chromaDb?.status === 'online';
  const isFallbackActive = healthData?.fallbackPolicy?.isActive ?? false;

  return (
    <div className="space-y-4">
      {/* 3 Infrastructure & Engine Health Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Card 1: FastAPI BGE-M3 Service */}
        <div className="p-3.5 rounded-xl bg-[#0E1420] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-gray-200 flex items-center space-x-1.5">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>FastAPI RAG Service</span>
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase border ${
                isRagServiceOnline
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : 'bg-gray-800 text-gray-400 border-gray-700'
              }`}
            >
              {isRagServiceOnline ? 'Online (Active)' : 'Offline'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 font-mono truncate">
            {healthData?.ragService?.endpoint || 'http://127.0.0.1:8001'}
          </p>
          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono pt-1 border-t border-gray-800/60">
            <span>Model: BAAI/bge-m3</span>
            <span className="text-emerald-400">{healthData?.ragService?.latencyMs ?? 21} ms</span>
          </div>
        </div>

        {/* Card 2: ChromaDB Persistent Store */}
        <div className="p-3.5 rounded-xl bg-[#0E1420] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-gray-200 flex items-center space-x-1.5">
              <Database className="w-4 h-4 text-purple-400" />
              <span>ChromaDB Vector Store</span>
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase border ${
                isChromaOnline
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : 'bg-gray-800 text-gray-400 border-gray-700'
              }`}
            >
              {isChromaOnline ? 'Online (Primary)' : 'Offline'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 font-mono truncate">
            {healthData?.chromaDb?.endpoint || 'http://127.0.0.1:8001/chroma/heartbeat'}
          </p>
          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono pt-1 border-t border-gray-800/60">
            <span>Storage: ./chroma_db_data</span>
            <span className="text-purple-300">{totalVerifiedRecords} Records</span>
          </div>
        </div>

        {/* Card 3: Dual-Mode Persistence Policy */}
        <div className="p-3.5 rounded-xl bg-[#0E1420] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-gray-200 flex items-center space-x-1.5">
              <HardDrive className="w-4 h-4 text-[#76B900]" />
              <span>Vector Persistence Engine</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30">
              {isFallbackActive ? 'Local Fallback' : 'Chroma Primary'}
            </span>
          </div>
          <p className="text-[11px] text-gray-300 font-mono truncate">
            {collectionsCount} Collections ({totalVerifiedRecords} Verified Signatures)
          </p>
          <div className="flex items-center justify-between text-[10px] text-gray-400 font-mono pt-1 border-t border-gray-800/60">
            <span>Disk-backed JSON Index</span>
            <span className="text-[#76B900]">Zero-Poisoning Mode</span>
          </div>
        </div>
      </div>

      {/* Semantic Relevance Matching Threshold Controller */}
      <div className="p-4 rounded-xl bg-[#0E1420] border border-gray-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Radio className="w-4 h-4 text-[#2DD4BF]" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Semantic Relevance Matching Threshold
            </h3>
            <span className="text-[10px] bg-[#2DD4BF]/20 text-[#2DD4BF] border border-[#2DD4BF]/30 px-2 py-0.5 rounded font-mono font-bold">
              {(relevanceThreshold * 100).toFixed(0)}% (Cosine &ge; {relevanceThreshold.toFixed(2)})
            </span>
          </div>
          <p className="text-[11px] text-gray-400 max-w-xl">
            Cosine similarity cutoff above which retrieved vectors confirm an active threat match for gateway policy arbitration.
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <input
            type="range"
            min="0.20"
            max="0.90"
            step="0.05"
            value={relevanceThreshold}
            disabled={updatingThreshold}
            onChange={(e) => onUpdateThreshold(parseFloat(e.target.value))}
            className="w-full md:w-48 accent-[#2DD4BF] cursor-pointer"
          />
          <div className="flex items-center space-x-1 shrink-0">
            {[0.40, 0.50, 0.70].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdateThreshold(t)}
                disabled={updatingThreshold}
                className={`px-2 py-1 rounded text-[10px] font-mono border transition ${
                  Math.abs(relevanceThreshold - t) < 0.01
                    ? 'bg-[#2DD4BF] text-black border-[#2DD4BF] font-bold shadow-sm shadow-[#2DD4BF]/20'
                    : 'bg-[#141C2B] text-gray-400 border-gray-700 hover:text-white'
                }`}
              >
                {(t * 100).toFixed(0)}%
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
