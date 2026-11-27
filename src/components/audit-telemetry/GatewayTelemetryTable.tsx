import React, { useState } from 'react';
import {
  Search,
  Radio,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Layers,
  X,
} from 'lucide-react';

export interface GatewayRequestRecord {
  id: string;
  requestId: string;
  request_id?: string;
  timestamp: string;
  model: string;
  requestStatus: string;
  request_status?: string;
  latencyMs: number;
  latency_ms?: number;
  gatewayLatencyMs: number;
  gateway_latency_ms?: number;
  upstreamLatencyMs: number;
  upstream_latency_ms?: number;
  ragUsage: boolean;
  rag_usage?: boolean;
  ragBackend?: string;
  rag_backend?: string;
  ragMatchesCount: number;
  rag_matches_count?: number;
  ragHighestSimilarity: number | string;
  rag_highest_similarity?: number | string;
  finalDecision: string;
  final_decision?: string;
  statusCode: number;
  status_code?: number;
}

interface GatewayTelemetryTableProps {
  requests: GatewayRequestRecord[];
  total: number;
  limit: number;
  offset: number;
  onPageChange: (newOffset: number) => void;
  decisionFilter: string;
  onDecisionFilterChange: (dec: string) => void;
  search: string;
  onSearchChange: (query: string) => void;
  onInspectRequest: (req: GatewayRequestRecord) => void;
  loading: boolean;
}

export const GatewayTelemetryTable: React.FC<GatewayTelemetryTableProps> = ({
  requests,
  total,
  limit,
  offset,
  onPageChange,
  decisionFilter,
  onDecisionFilterChange,
  search,
  onSearchChange,
  onInspectRequest,
  loading,
}) => {
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-4">
      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0E1420] border border-gray-800/80 p-3 rounded-xl">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search gateway requests by Request ID, Model, or Status..."
            className="w-full bg-[#080C14] border border-gray-700/80 rounded-lg pl-9 pr-8 py-1.5 text-xs text-white placeholder-gray-500 focus:border-[#2DD4BF] focus:outline-none font-mono"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-2 text-gray-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={decisionFilter}
            onChange={(e) => onDecisionFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Decisions</option>
            <option value="BLOCK">BLOCK</option>
            <option value="ALLOW">ALLOW</option>
            <option value="REVIEW">REVIEW</option>
          </select>

          {(decisionFilter !== 'all' || search) && (
            <button
              onClick={() => {
                onDecisionFilterChange('all');
                onSearchChange('');
              }}
              className="px-2 py-1 text-xs text-gray-400 hover:text-white transition"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-[#080C14]/80">
                <th className="py-3 px-3.5 font-semibold">Timestamp</th>
                <th className="py-3 px-3.5 font-semibold">Request ID</th>
                <th className="py-3 px-3.5 font-semibold">Target Model</th>
                <th className="py-3 px-3.5 font-semibold">Decision</th>
                <th className="py-3 px-3.5 font-semibold">HTTP Status</th>
                <th className="py-3 px-3.5 font-semibold">RAG Intel</th>
                <th className="py-3 px-3.5 font-semibold">GW Latency</th>
                <th className="py-3 px-3.5 font-semibold">Upstream LLM</th>
                <th className="py-3 px-3.5 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400 font-sans">
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
                      <span>Loading PostgreSQL gateway_request_logs (Table C)...</span>
                    </div>
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-500 font-sans">
                    <Radio className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-400">No gateway request logs recorded yet.</p>
                  </td>
                </tr>
              ) : (
                requests.map((r) => {
                  const reqId = r.request_id || r.requestId || r.id;
                  const dec = r.final_decision || r.finalDecision || 'ALLOW';
                  const statusCode = r.status_code !== undefined ? r.status_code : r.statusCode;
                  const gwLat = r.gateway_latency_ms !== undefined ? r.gateway_latency_ms : r.gatewayLatencyMs;
                  const upLat = r.upstream_latency_ms !== undefined ? r.upstream_latency_ms : r.upstreamLatencyMs;
                  const ragUsed = r.rag_usage !== undefined ? r.rag_usage : r.ragUsage;
                  const ragMatches = r.rag_matches_count !== undefined ? r.rag_matches_count : r.ragMatchesCount;
                  const ragSim = r.rag_highest_similarity !== undefined ? r.rag_highest_similarity : r.ragHighestSimilarity;

                  return (
                    <tr
                      key={r.id}
                      onClick={() => onInspectRequest(r)}
                      className="hover:bg-[#131B2E]/60 cursor-pointer transition"
                    >
                      <td className="py-3 px-3.5 text-gray-300 text-[11px] whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <Clock className="w-3 h-3 text-gray-500" />
                          <span>{new Date(r.timestamp).toLocaleTimeString()}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3.5 text-cyan-300 font-bold whitespace-nowrap">{reqId}</td>

                      <td className="py-3 px-3.5 text-gray-200 font-sans whitespace-nowrap">{r.model}</td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                            dec === 'BLOCK'
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : dec === 'ALLOW'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : 'bg-amber-950 text-amber-300 border-amber-800'
                          }`}
                        >
                          {dec}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className={statusCode === 200 ? 'text-emerald-400' : 'text-rose-400'}>
                          {r.requestStatus || r.request_status || 'completed'} ({statusCode})
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {ragUsed ? (
                          <span className="text-cyan-400 text-[10px] bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800">
                            {ragMatches} match (sim:{' '}
                            {typeof ragSim === 'number' ? ragSim.toFixed(2) : ragSim})
                          </span>
                        ) : (
                          <span className="text-gray-500 text-[10px]">None</span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 text-[#14F195] whitespace-nowrap">{gwLat}ms</td>
                      <td className="py-3 px-3.5 text-gray-400 whitespace-nowrap">{upLat}ms</td>

                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectRequest(r);
                          }}
                          className="text-[#2DD4BF] hover:text-[#14F195] hover:underline text-[11px] font-sans inline-flex items-center space-x-1"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800 bg-[#080C14]/60 text-xs text-gray-400">
          <div>
            Showing <span className="text-white font-mono">{requests.length}</span> of{' '}
            <span className="text-white font-mono">{total}</span> total gateway requests
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onPageChange(Math.max(0, offset - limit))}
              disabled={offset <= 0 || loading}
              className="p-1 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 transition"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="font-mono text-gray-300 text-xs px-2">
              Page {currentPage} of {totalPages}
            </span>

            <button
              onClick={() => onPageChange(offset + limit)}
              disabled={offset + limit >= total || loading}
              className="p-1 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 transition"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
