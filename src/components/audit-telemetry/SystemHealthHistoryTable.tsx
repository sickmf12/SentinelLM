import React from 'react';
import {
  Activity,
  Database,
  Radio,
  Cpu,
  Clock,
  Layers,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export interface HealthSnapshotRecord {
  id: string;
  timestamp: string;
  overallStatus?: string;
  overall_status?: string;
  postgresStatus?: string;
  postgres_status?: string;
  chromadbStatus?: string;
  chromadb_status?: string;
  ragServiceStatus?: string;
  rag_service_status?: string;
  latencyMs?: number;
  latency_ms?: number;
  details?: any;
  created_at?: string;
}

interface SystemHealthHistoryTableProps {
  history: HealthSnapshotRecord[];
  total: number;
  loading: boolean;
  onRefresh: () => void;
}

export const SystemHealthHistoryTable: React.FC<SystemHealthHistoryTableProps> = ({
  history,
  total,
  loading,
  onRefresh,
}) => {
  return (
    <div className="space-y-4">
      {/* Information Header */}
      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#0E1420] border border-gray-800/80 text-xs">
        <div className="flex items-center space-x-2 text-gray-300">
          <Activity className="w-4 h-4 text-[#14F195]" />
          <span>PostgreSQL Table E (system_health_history) snapshots captured at every system health probe.</span>
        </div>
        <span className="font-mono text-gray-400">{history.length} snapshots loaded</span>
      </div>

      {/* Snapshots Table */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-[#080C14]/80">
                <th className="py-3 px-3.5 font-semibold">Snapshot Time</th>
                <th className="py-3 px-3.5 font-semibold">Snapshot ID</th>
                <th className="py-3 px-3.5 font-semibold">Overall System</th>
                <th className="py-3 px-3.5 font-semibold">PostgreSQL 16</th>
                <th className="py-3 px-3.5 font-semibold">ChromaDB</th>
                <th className="py-3 px-3.5 font-semibold">RAG FastAPI</th>
                <th className="py-3 px-3.5 font-semibold text-right">Inference Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-sans">
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-[#14F195] border-t-transparent rounded-full animate-spin" />
                      <span>Loading Table E system_health_history...</span>
                    </div>
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500 font-sans">
                    <Activity className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-400">No health history snapshots recorded yet.</p>
                  </td>
                </tr>
              ) : (
                history.map((snap) => {
                  const overall = snap.overall_status || snap.overallStatus || 'healthy';
                  const pg = snap.postgres_status || snap.postgresStatus || 'connected';
                  const chroma = snap.chromadb_status || snap.chromadbStatus || 'online';
                  const rag = snap.rag_service_status || snap.ragServiceStatus || 'online';
                  const lat = snap.latency_ms !== undefined ? snap.latency_ms : (snap.latencyMs ?? 0);

                  return (
                    <tr key={snap.id} className="hover:bg-[#131B2E]/60 transition">
                      <td className="py-3 px-3.5 text-gray-300 text-[11px] whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <Clock className="w-3 h-3 text-gray-500" />
                          <span>{new Date(snap.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <span className="text-[10px] text-gray-500 block">
                          {new Date(snap.timestamp).toISOString().split('T')[0]}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 text-gray-400 font-mono text-[10px]">{snap.id}</td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded text-[10px] border border-emerald-800 font-bold uppercase">
                          {overall}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={pg === 'connected' ? 'text-indigo-400 font-semibold' : 'text-amber-400'}>
                          {pg}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={chroma === 'online' ? 'text-cyan-400 font-semibold' : 'text-amber-400'}>
                          {chroma}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={rag === 'online' ? 'text-cyan-400 font-semibold' : 'text-amber-400'}>
                          {rag}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 text-right text-[#14F195] font-bold whitespace-nowrap">
                        {lat}ms
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
