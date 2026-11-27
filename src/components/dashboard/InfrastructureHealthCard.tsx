import React from 'react';
import { Database, Server, HardDrive, CheckCircle2, AlertTriangle, ArrowUpRight } from 'lucide-react';

interface DbStatus {
  isConfigured: boolean;
  status: 'connected' | 'not_configured' | 'error';
  message: string;
  urlMasked?: string;
  latencyMs?: number;
  tables?: {
    scansCount?: number;
    auditLogsCount?: number;
    eventsCount?: number;
    apiKeysCount?: number;
    gatewayRequestsCount?: number;
    healthHistoryCount?: number;
  };
}

interface InfrastructureHealthCardProps {
  dbStatus?: DbStatus;
  ragHealth?: { status: string; latencyMs?: number };
  chromaDb?: { status: string };
  onNavigate?: (tab: string) => void;
}

export const InfrastructureHealthCard: React.FC<InfrastructureHealthCardProps> = ({
  dbStatus,
  ragHealth,
  chromaDb,
  onNavigate,
}) => {
  const isPostgresConnected = dbStatus?.status === 'connected';
  const isChromaOnline = chromaDb?.status === 'online';
  const isRagOnline = ragHealth?.status === 'online';

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] p-5 shadow-lg space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
            <Server className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">Enterprise Storage & Infrastructure Health</h2>
            <p className="text-xs text-gray-400">PostgreSQL relational persistence, ChromaDB vector indexing & FastAPI microservices</p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
            isPostgresConnected 
              ? 'bg-indigo-950/70 border-indigo-700/80 text-indigo-300' 
              : 'bg-amber-950/70 border-amber-700/80 text-amber-300'
          }`}>
            {isPostgresConnected ? `PostgreSQL Pool: ${dbStatus?.latencyMs ?? 1}ms` : 'PostgreSQL: Local Fallback'}
          </span>

          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
            isChromaOnline && isRagOnline
              ? 'bg-teal-950/70 border-teal-700/80 text-teal-300'
              : 'bg-amber-950/70 border-amber-700/80 text-amber-300'
          }`}>
            {isChromaOnline && isRagOnline ? 'ChromaDB: Active' : 'ChromaDB: Fallback'}
          </span>
        </div>
      </div>

      {/* 6 Storage Infrastructure Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Table A: api_key_metadata */}
        <div 
          onClick={() => onNavigate && onNavigate('api-keys')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-teal-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-teal-300 transition">api_key_metadata</span>
            <span className="text-[10px] text-gray-500">Table A</span>
          </div>
          <p className="text-[11px] text-gray-400">SHA-256 hashed keys & model scopes</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-emerald-400 font-semibold">0 Raw Secrets</span>
            <span className="text-gray-400">{dbStatus?.tables?.apiKeysCount ?? 0} Keys Configured &rarr;</span>
          </div>
        </div>

        {/* Table B: security_events */}
        <div 
          onClick={() => onNavigate && onNavigate('audit-logs')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-cyan-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-cyan-300 transition">security_events</span>
            <span className="text-[10px] text-gray-500">Table B</span>
          </div>
          <p className="text-[11px] text-gray-400">Threat violations, verdicts & risk scores</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-cyan-400 font-semibold">{dbStatus?.tables?.eventsCount ?? 0} Incidents Logged</span>
            <span className="text-gray-400">View Events &rarr;</span>
          </div>
        </div>

        {/* Table C: gateway_request_logs */}
        <div 
          onClick={() => onNavigate && onNavigate('audit-logs')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-indigo-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-indigo-300 transition">gateway_request_logs</span>
            <span className="text-[10px] text-gray-500">Table C</span>
          </div>
          <p className="text-[11px] text-gray-400">Latency breakdowns, tokens & RAG scores</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-indigo-400 font-semibold">{dbStatus?.tables?.gatewayRequestsCount ?? 0} Requests</span>
            <span className="text-gray-400">Audit Stream &rarr;</span>
          </div>
        </div>

        {/* Table D: audit_logs */}
        <div 
          onClick={() => onNavigate && onNavigate('audit-logs')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-amber-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-amber-300 transition">audit_logs</span>
            <span className="text-[10px] text-gray-500">Table D</span>
          </div>
          <p className="text-[11px] text-gray-400">Admin authentication & credential mutations</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-amber-400 font-semibold">{dbStatus?.tables?.auditLogsCount ?? 0} Admin Audits</span>
            <span className="text-gray-400">Immutable Trail &rarr;</span>
          </div>
        </div>

        {/* Table E: system_health_history */}
        <div 
          onClick={() => onNavigate && onNavigate('audit-logs')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-purple-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-purple-300 transition">system_health_history</span>
            <span className="text-[10px] text-gray-500">Table E</span>
          </div>
          <p className="text-[11px] text-gray-400">Provider & DB health status snapshots</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-purple-400 font-semibold">{dbStatus?.tables?.healthHistoryCount ?? 0} Snapshots</span>
            <span className="text-gray-400">Telemetry History &rarr;</span>
          </div>
        </div>

        {/* Vector Store: ChromaDB & BGE-M3 */}
        <div 
          onClick={() => onNavigate && onNavigate('threat-intel')}
          className="p-3.5 rounded-lg bg-[#080D16] border border-gray-800/90 hover:border-teal-500/40 transition-all cursor-pointer group space-y-1.5"
        >
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-gray-200 group-hover:text-teal-300 transition">ChromaDB Vector Store</span>
            <span className="text-[10px] text-teal-400">BGE-M3 (1024d)</span>
          </div>
          <p className="text-[11px] text-gray-400">10 curated threat intelligence collections</p>
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-teal-300 font-semibold">24 Threat Vectors</span>
            <span className="text-gray-400">Explore Vectors &rarr;</span>
          </div>
        </div>
      </div>
    </div>
  );
};
