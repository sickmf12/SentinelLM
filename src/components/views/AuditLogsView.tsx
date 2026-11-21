import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Search,
  RefreshCw,
  Clock,
  Layers,
  ArrowUpRight,
} from 'lucide-react';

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

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/audit-logs');
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : (data.items || []));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filtered = logs.filter((log) => {
    if (filter === 'blocked' && log.securityVerdict !== 'BLOCK') return false;
    if (filter === 'allowed' && log.securityVerdict !== 'ALLOW') return false;
    if (filter === 'review' && log.securityVerdict !== 'REVIEW') return false;
    if (search && !log.requestId.toLowerCase().includes(search.toLowerCase()) && !log.modelAlias.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">Security Audit & Request History</h2>
          </div>
          <p className="text-xs text-gray-400">
            Immutable gateway audit trail recording every intercepted prompt, verdict, latency metric, and token count.
          </p>
        </div>
        <button
          onClick={fetchLogs}
          disabled={loading}
          className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#111928] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Audit</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Request ID or Model Alias..."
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500 font-sans">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => {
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
