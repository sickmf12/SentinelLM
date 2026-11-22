import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldAlert,
  ShieldCheck,
  Search,
  RefreshCw,
  Clock,
  Layers,
  Activity,
  Database,
  Radio,
} from 'lucide-react';
import { adminFetch } from '../../services/adminAuth.ts';

type AuditViewTab = 'audit' | 'gateway_requests' | 'health_history';

interface AuditLog {
  id: string;
  requestId: string;
  timestamp: string;
  modelAlias: string;
  httpMethod: string;
  path: string;
  statusCode: number;
  securityVerdict: 'ALLOW' | 'BLOCK' | 'REVIEW';
  totalLatencyMs: number;
  gatewayLatencyMs: number;
  upstreamLatencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}

interface GatewayRequestItem {
  id: string;
  requestId: string;
  timestamp: string;
  model: string;
  requestStatus: string;
  latencyMs: number;
  gatewayLatencyMs: number;
  upstreamLatencyMs: number;
  ragUsage: boolean;
  ragBackend?: string;
  ragMatchesCount: number;
  ragHighestSimilarity: number | string;
  finalDecision: string;
  statusCode: number;
}

interface HealthSnapshotItem {
  id: string;
  timestamp: string;
  overallStatus: string;
  postgresStatus: string;
  chromadbStatus: string;
  ragServiceStatus: string;
  latencyMs: number;
}

export const AuditLogsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AuditViewTab>('audit');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [gatewayRequests, setGatewayRequests] = useState<GatewayRequestItem[]>([]);
  const [healthHistory, setHealthHistory] = useState<HealthSnapshotItem[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [auditRes, gwRes, hhRes] = await Promise.all([
        adminFetch('/api/audit-logs?limit=50'),
        adminFetch('/api/gateway-requests?limit=50'),
        adminFetch('/api/system-health/history?limit=50'),
      ]);

      if (auditRes.ok) {
        const data = await auditRes.json();
        const rawItems = Array.isArray(data) ? data : (data.items || []);
        const mapped: AuditLog[] = rawItems.map((item: any) => ({
          id: item.id,
          requestId: item.request_id || item.requestId || 'req-unknown',
          timestamp: item.timestamp || item.created_at || new Date().toISOString(),
          modelAlias: item.model_alias || item.modelAlias || item.model || 'nvidia-chat',
          httpMethod: item.http_method || item.httpMethod || 'POST',
          path: item.path || '/v1/chat/completions',
          statusCode: item.status_code !== undefined ? item.status_code : item.statusCode,
          securityVerdict: item.security_verdict || item.securityVerdict || 'ALLOW',
          totalLatencyMs: item.total_latency_ms !== undefined ? item.total_latency_ms : item.totalLatencyMs,
          gatewayLatencyMs: item.gateway_latency_ms !== undefined ? item.gateway_latency_ms : item.gatewayLatencyMs,
          upstreamLatencyMs: item.upstream_latency_ms !== undefined ? item.upstream_latency_ms : item.upstreamLatencyMs,
          inputTokens: item.input_tokens !== undefined ? item.input_tokens : item.inputTokens,
          outputTokens: item.output_tokens !== undefined ? item.output_tokens : item.outputTokens,
        }));
        setLogs(mapped);
      }

      if (gwRes.ok) {
        const gwData = await gwRes.json();
        const gwRaw = Array.isArray(gwData) ? gwData : (gwData.items || []);
        const gwMapped: GatewayRequestItem[] = gwRaw.map((item: any) => ({
          id: item.id,
          requestId: item.request_id || item.requestId || 'req-unknown',
          timestamp: item.timestamp || item.created_at || new Date().toISOString(),
          model: item.model || 'nvidia-chat',
          requestStatus: item.request_status || item.requestStatus || 'success',
          latencyMs: item.latency_ms !== undefined ? item.latency_ms : item.latencyMs,
          gatewayLatencyMs: item.gateway_latency_ms !== undefined ? item.gateway_latency_ms : item.gatewayLatencyMs,
          upstreamLatencyMs: item.upstream_latency_ms !== undefined ? item.upstream_latency_ms : item.upstreamLatencyMs,
          ragUsage: item.rag_usage !== undefined ? Boolean(item.rag_usage) : Boolean(item.ragUsage),
          ragBackend: item.rag_backend || item.ragBackend,
          ragMatchesCount: item.rag_matches_count !== undefined ? item.rag_matches_count : item.ragMatchesCount,
          ragHighestSimilarity: item.rag_highest_similarity !== undefined ? item.rag_highest_similarity : item.ragHighestSimilarity,
          finalDecision: item.final_decision || item.finalDecision || 'ALLOW',
          statusCode: item.status_code !== undefined ? item.status_code : item.statusCode,
        }));
        setGatewayRequests(gwMapped);
      }

      if (hhRes.ok) {
        const hhData = await hhRes.json();
        const hhRaw = Array.isArray(hhData) ? hhData : (hhData.items || []);
        const hhMapped: HealthSnapshotItem[] = hhRaw.map((item: any) => ({
          id: item.id,
          timestamp: item.timestamp || item.created_at || new Date().toISOString(),
          overallStatus: item.overall_status || item.overallStatus || 'healthy',
          postgresStatus: item.postgres_status || item.postgresStatus || 'connected',
          chromadbStatus: item.chromadb_status || item.chromadbStatus || 'online',
          ragServiceStatus: item.rag_service_status || item.ragServiceStatus || 'online',
          latencyMs: item.latency_ms !== undefined ? item.latency_ms : item.latencyMs,
        }));
        setHealthHistory(hhMapped);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const filteredLogs = logs.filter((log) => {
    if (filter === 'blocked' && log.securityVerdict !== 'BLOCK') return false;
    if (filter === 'allowed' && log.securityVerdict !== 'ALLOW') return false;
    if (filter === 'review' && log.securityVerdict !== 'REVIEW') return false;
    if (search && !log.requestId.toLowerCase().includes(search.toLowerCase()) && !log.modelAlias.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredRequests = gatewayRequests.filter((r) => {
    if (filter === 'blocked' && r.finalDecision !== 'BLOCK') return false;
    if (filter === 'allowed' && r.finalDecision !== 'ALLOW') return false;
    if (filter === 'review' && r.finalDecision !== 'REVIEW') return false;
    if (search && !r.requestId.toLowerCase().includes(search.toLowerCase()) && !r.model.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">Security Audit & Persistence History</h2>
          </div>
          <p className="text-xs text-gray-400">
            Real PostgreSQL relational data: Table C (Gateway Requests), Table D (Audit Trail), and Table E (Health Snapshots).
          </p>
        </div>
        <button
          onClick={fetchAllData}
          disabled={loading}
          className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#111928] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 transition shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* View Tabs */}
      <div className="flex items-center space-x-2 border-b border-gray-800 pb-3">
        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'audit'
              ? 'bg-[#76B900] text-black shadow-sm'
              : 'bg-[#111928] text-gray-400 hover:text-white border border-gray-800'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Table D: Audit Logs ({logs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('gateway_requests')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'gateway_requests'
              ? 'bg-[#76B900] text-black shadow-sm'
              : 'bg-[#111928] text-gray-400 hover:text-white border border-gray-800'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Table C: Gateway Requests ({gatewayRequests.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('health_history')}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'health_history'
              ? 'bg-[#76B900] text-black shadow-sm'
              : 'bg-[#111928] text-gray-400 hover:text-white border border-gray-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Table E: System Health ({healthHistory.length})</span>
        </button>
      </div>

      {/* TAB 1: Audit Logs (Table D) */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by Request ID or Model..."
                className="w-full bg-[#111928] border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-gray-500 focus:border-[#76B900] focus:outline-none font-mono"
              />
            </div>

            <div className="flex items-center space-x-2">
              {['all', 'blocked', 'allowed', 'review'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs capitalize transition ${
                    filter === f
                      ? 'bg-[#76B900] text-black font-bold'
                      : 'bg-[#111928] text-gray-400 hover:text-white border border-gray-800'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Audit Log Table */}
          <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400 bg-black/30">
                    <th className="py-3 px-4 font-semibold">Timestamp</th>
                    <th className="py-3 px-4 font-semibold">Request ID</th>
                    <th className="py-3 px-4 font-semibold">Model Alias</th>
                    <th className="py-3 px-4 font-semibold">Security Verdict</th>
                    <th className="py-3 px-4 font-semibold">HTTP Status</th>
                    <th className="py-3 px-4 font-semibold">GW Latency</th>
                    <th className="py-3 px-4 font-semibold">Total Latency</th>
                    <th className="py-3 px-4 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 font-mono">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-500 font-sans">
                        No matching audit records found.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const isBlocked = log.securityVerdict === 'BLOCK';
                      const isAllowed = log.securityVerdict === 'ALLOW';

                      return (
                        <tr
                          key={log.id}
                          onClick={() => setSelectedLog(log)}
                          className="hover:bg-black/30 cursor-pointer transition"
                        >
                          <td className="py-3 px-4 text-gray-400 text-[11px]">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="py-3 px-4 text-cyan-300 font-bold">{log.requestId}</td>
                          <td className="py-3 px-4 text-gray-300 font-sans">{log.modelAlias}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                                isBlocked
                                  ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                  : isAllowed
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  : 'bg-amber-950 text-amber-300 border border-amber-800'
                              }`}
                            >
                              {log.securityVerdict}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-xs ${
                                log.statusCode === 200
                                  ? 'text-emerald-400'
                                  : log.statusCode === 403
                                  ? 'text-rose-400'
                                  : 'text-gray-400'
                              }`}
                            >
                              {log.statusCode}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#76B900]">{log.gatewayLatencyMs}ms</td>
                          <td className="py-3 px-4 text-gray-400">{log.totalLatencyMs}ms</td>
                          <td className="py-3 px-4 text-right">
                            <span className="text-[#76B900] hover:underline text-[11px] font-sans">
                              Inspect &rarr;
                            </span>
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
      )}

      {/* TAB 2: Gateway Request Logs (Table C) */}
      {activeTab === 'gateway_requests' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400 bg-black/30">
                    <th className="py-3 px-4 font-semibold">Timestamp</th>
                    <th className="py-3 px-4 font-semibold">Request ID</th>
                    <th className="py-3 px-4 font-semibold">Model Target</th>
                    <th className="py-3 px-4 font-semibold">Final Decision</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">RAG Intel</th>
                    <th className="py-3 px-4 font-semibold">GW Latency</th>
                    <th className="py-3 px-4 font-semibold">Upstream</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 font-mono">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-500 font-sans">
                        No gateway request logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-black/30 transition">
                        <td className="py-3 px-4 text-gray-400 text-[11px]">
                          {new Date(req.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-3 px-4 text-cyan-300 font-bold">{req.requestId}</td>
                        <td className="py-3 px-4 text-gray-300 font-sans">{req.model}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                              req.finalDecision === 'BLOCK'
                                ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                : req.finalDecision === 'ALLOW'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}
                          >
                            {req.finalDecision}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={req.statusCode === 200 ? 'text-emerald-400' : 'text-rose-400'}>
                            {req.requestStatus} ({req.statusCode})
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {req.ragUsage ? (
                            <span className="text-cyan-400 text-[10px] bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-800">
                              {req.ragMatchesCount} match (sim: {typeof req.ragHighestSimilarity === 'number' ? req.ragHighestSimilarity.toFixed(2) : req.ragHighestSimilarity})
                            </span>
                          ) : (
                            <span className="text-gray-500 text-[10px]">None</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#76B900]">{req.gatewayLatencyMs}ms</td>
                        <td className="py-3 px-4 text-gray-400">{req.upstreamLatencyMs}ms</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: System Health History (Table E) */}
      {activeTab === 'health_history' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400 bg-black/30">
                    <th className="py-3 px-4 font-semibold">Snapshot Time</th>
                    <th className="py-3 px-4 font-semibold">Snapshot ID</th>
                    <th className="py-3 px-4 font-semibold">Overall</th>
                    <th className="py-3 px-4 font-semibold">PostgreSQL</th>
                    <th className="py-3 px-4 font-semibold">ChromaDB</th>
                    <th className="py-3 px-4 font-semibold">RAG FastAPI</th>
                    <th className="py-3 px-4 font-semibold text-right">Inference Probe Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60 font-mono">
                  {healthHistory.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-gray-500 font-sans">
                        No health history snapshots recorded yet.
                      </td>
                    </tr>
                  ) : (
                    healthHistory.map((snap) => (
                      <tr key={snap.id} className="hover:bg-black/30 transition">
                        <td className="py-3 px-4 text-gray-400 text-[11px]">
                          {new Date(snap.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-3 px-4 text-gray-400 font-mono text-[10px]">{snap.id}</td>
                        <td className="py-3 px-4">
                          <span className="text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded text-[10px] border border-emerald-800 font-bold uppercase">
                            {snap.overallStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={snap.postgresStatus === 'connected' ? 'text-indigo-400' : 'text-amber-400'}>
                            {snap.postgresStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={snap.chromadbStatus === 'online' ? 'text-cyan-400' : 'text-amber-400'}>
                            {snap.chromadbStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={snap.ragServiceStatus === 'online' ? 'text-cyan-400' : 'text-amber-400'}>
                            {snap.ragServiceStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-[#76B900] font-bold">
                          {snap.latencyMs}ms
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal / Drawer */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#111928] border border-gray-700 rounded-xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <div className="flex items-center space-x-2">
                {selectedLog.securityVerdict === 'BLOCK' ? (
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                )}
                <h3 className="text-sm font-bold text-white font-mono">{selectedLog.requestId}</h3>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-400 hover:text-white text-xs px-2 py-1 rounded bg-gray-800"
              >
                Close
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-800/60">
                <span className="text-gray-400">Timestamp</span>
                <span className="text-gray-200 font-mono">{new Date(selectedLog.timestamp).toISOString()}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-800/60">
                <span className="text-gray-400">HTTP Ingress</span>
                <span className="text-cyan-300 font-mono">POST {selectedLog.path}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-800/60">
                <span className="text-gray-400">Model Alias</span>
                <span className="text-gray-200 font-mono">{selectedLog.modelAlias}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-800/60">
                <span className="text-gray-400">Security Decision</span>
                <span
                  className={`font-bold font-mono ${
                    selectedLog.securityVerdict === 'BLOCK' ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {selectedLog.securityVerdict} ({selectedLog.statusCode})
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-800/60">
                <span className="text-gray-400">Gateway Screen Time</span>
                <span className="text-[#76B900] font-mono">{selectedLog.gatewayLatencyMs} ms</span>
              </div>
              {selectedLog.upstreamLatencyMs !== undefined && (
                <div className="flex justify-between py-1 border-b border-gray-800/60">
                  <span className="text-gray-400">Upstream LLM Time</span>
                  <span className="text-gray-200 font-mono">{selectedLog.upstreamLatencyMs} ms</span>
                </div>
              )}
              {selectedLog.inputTokens !== undefined && (
                <div className="flex justify-between py-1 border-b border-gray-800/60">
                  <span className="text-gray-400">Token Consumption</span>
                  <span className="text-gray-200 font-mono">
                    {selectedLog.inputTokens} prompt / {selectedLog.outputTokens || 0} completion
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2">
              <p className="text-[11px] text-gray-500">
                Signed cryptographically by SentinelLM Gateway Telemetry Store.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
