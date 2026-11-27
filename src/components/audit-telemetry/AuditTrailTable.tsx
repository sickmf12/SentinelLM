import React, { useState } from 'react';
import {
  Search,
  Filter,
  History,
  Terminal,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
  ExternalLink,
} from 'lucide-react';

export interface AuditLogRecord {
  id: string;
  action: string;
  actor: string;
  details?: string | null;
  requestId?: string;
  request_id?: string;
  modelAlias?: string;
  model_alias?: string;
  httpMethod?: string;
  http_method?: string;
  path?: string;
  statusCode?: number;
  status_code?: number;
  securityVerdict?: 'ALLOW' | 'BLOCK' | 'REVIEW';
  security_verdict?: 'ALLOW' | 'BLOCK' | 'REVIEW';
  totalLatencyMs?: number;
  total_latency_ms?: number;
  gatewayLatencyMs?: number;
  gateway_latency_ms?: number;
  upstreamLatencyMs?: number;
  upstream_latency_ms?: number;
  createdAt?: string;
  created_at?: string;
  timestamp?: string;
}

interface AuditTrailTableProps {
  logs: AuditLogRecord[];
  total: number;
  limit: number;
  offset: number;
  onPageChange: (newOffset: number) => void;
  actionFilter: string;
  onActionFilterChange: (act: string) => void;
  actorFilter: string;
  onActorFilterChange: (act: string) => void;
  search: string;
  onSearchChange: (val: string) => void;
  onInspectLog: (log: AuditLogRecord) => void;
  loading: boolean;
}

export const AuditTrailTable: React.FC<AuditTrailTableProps> = ({
  logs,
  total,
  limit,
  offset,
  onPageChange,
  actionFilter,
  onActionFilterChange,
  actorFilter,
  onActorFilterChange,
  search,
  onSearchChange,
  onInspectLog,
  loading,
}) => {
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-4">
      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#0E1420] border border-gray-800/80 p-3 rounded-xl">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search audit trail by ID, Action, Actor, or Path..."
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
          {/* Action Filter */}
          <select
            value={actionFilter}
            onChange={(e) => onActionFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Actions</option>
            <option value="HTTP_POST_ALLOW">HTTP_POST_ALLOW</option>
            <option value="HTTP_POST_BLOCK">HTTP_POST_BLOCK</option>
            <option value="KEY_ROTATED">KEY_ROTATED</option>
            <option value="KEY_REVOKED">KEY_REVOKED</option>
            <option value="POLICY_UPDATE">POLICY_UPDATE</option>
          </select>

          {/* Actor Filter */}
          <select
            value={actorFilter}
            onChange={(e) => onActorFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Actors</option>
            <option value="gateway_client">Gateway Client</option>
            <option value="system">System Daemon</option>
            <option value="admin_operator">Admin Operator</option>
          </select>

          {(actionFilter !== 'all' || actorFilter !== 'all' || search) && (
            <button
              onClick={() => {
                onActionFilterChange('all');
                onActorFilterChange('all');
                onSearchChange('');
              }}
              className="px-2 py-1 text-xs text-gray-400 hover:text-white transition"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-[#080C14]/80">
                <th className="py-3 px-3.5 font-semibold">Timestamp</th>
                <th className="py-3 px-3.5 font-semibold">Actor</th>
                <th className="py-3 px-3.5 font-semibold">Action</th>
                <th className="py-3 px-3.5 font-semibold">HTTP Ingress / Path</th>
                <th className="py-3 px-3.5 font-semibold">Verdict</th>
                <th className="py-3 px-3.5 font-semibold">Status Code</th>
                <th className="py-3 px-3.5 font-semibold">GW Latency</th>
                <th className="py-3 px-3.5 font-semibold">Total Latency</th>
                <th className="py-3 px-3.5 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400 font-sans">
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-[#14F195] border-t-transparent rounded-full animate-spin" />
                      <span>Loading PostgreSQL audit_logs (Table D)...</span>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-500 font-sans">
                    <History className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-400">No matching audit records found.</p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const timestamp = log.created_at || log.createdAt || log.timestamp || new Date().toISOString();
                  const verdict = log.security_verdict || log.securityVerdict || 'ALLOW';
                  const statusCode = log.status_code ?? log.statusCode ?? 200;
                  const gwLat = log.gateway_latency_ms ?? log.gatewayLatencyMs ?? 0;
                  const totLat = log.total_latency_ms ?? log.totalLatencyMs ?? 0;
                  const reqId = log.request_id || log.requestId || log.id;

                  return (
                    <tr
                      key={log.id}
                      onClick={() => onInspectLog(log)}
                      className="hover:bg-[#131B2E]/60 cursor-pointer transition"
                    >
                      <td className="py-3 px-3.5 text-gray-300 text-[11px] whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <Clock className="w-3 h-3 text-gray-500" />
                          <span>{new Date(timestamp).toLocaleTimeString()}</span>
                        </div>
                        <span className="text-[10px] text-gray-500 block">
                          {new Date(timestamp).toISOString().split('T')[0]}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="text-xs text-indigo-300 font-mono font-medium">
                          {log.actor}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-gray-900 text-gray-200 border border-gray-700">
                          {log.action}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 text-cyan-300 max-w-[160px] truncate">
                        {log.http_method || log.httpMethod || 'POST'} {log.path || '/v1/chat/completions'}
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                            verdict === 'BLOCK'
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : verdict === 'ALLOW'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : 'bg-amber-950 text-amber-300 border-amber-800'
                          }`}
                        >
                          {verdict}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={
                            statusCode === 200
                              ? 'text-emerald-400'
                              : statusCode === 403
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }
                        >
                          {statusCode}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 text-[#14F195] whitespace-nowrap">{gwLat}ms</td>
                      <td className="py-3 px-3.5 text-gray-400 whitespace-nowrap">{totLat}ms</td>

                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectLog(log);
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
            Showing <span className="text-white font-mono">{logs.length}</span> of{' '}
            <span className="text-white font-mono">{total}</span> total audit records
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
