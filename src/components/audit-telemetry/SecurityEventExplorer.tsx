import React, { useState } from 'react';
import {
  Search,
  Filter,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  Layers,
  Clock,
  X,
} from 'lucide-react';

export interface SecurityEventRecord {
  id: string;
  requestId?: string | null;
  request_id?: string | null;
  timestamp: string;
  eventType?: string;
  event_type?: string;
  threatCategory?: string;
  threat_category?: string;
  riskScore?: number;
  risk_score?: number;
  decision?: 'ALLOW' | 'BLOCK' | 'REVIEW';
  modelUsed?: string;
  model_used?: string;
  detectionSource?: string;
  detection_source?: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description?: string;
  metadata?: Record<string, any> | null;
  createdAt?: string;
  created_at?: string;
}

interface SecurityEventExplorerProps {
  events: SecurityEventRecord[];
  total: number;
  limit: number;
  offset: number;
  onPageChange: (newOffset: number) => void;
  severityFilter: string;
  onSeverityFilterChange: (sev: string) => void;
  decisionFilter: string;
  onDecisionFilterChange: (dec: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  search: string;
  onSearchChange: (query: string) => void;
  onInspectEvent: (event: SecurityEventRecord) => void;
  loading: boolean;
}

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Threat Categories' },
  { value: 'direct_prompt_injection', label: 'Direct Prompt Injection' },
  { value: 'indirect_prompt_injection', label: 'Indirect Prompt Injection' },
  { value: 'jailbreak_dan', label: 'DAN Jailbreak' },
  { value: 'system_prompt_extraction', label: 'System Prompt Extraction' },
  { value: 'obfuscation_homoglyphs', label: 'Obfuscation & Homoglyphs' },
  { value: 'tool_manipulation', label: 'Tool Manipulation' },
  { value: 'data_exfiltration', label: 'Data Exfiltration' },
  { value: 'general_adversarial', label: 'General Adversarial' },
  { value: 'benign_cybersecurity', label: 'Benign Cybersecurity' },
];

export const SecurityEventExplorer: React.FC<SecurityEventExplorerProps> = ({
  events,
  total,
  limit,
  offset,
  onPageChange,
  severityFilter,
  onSeverityFilterChange,
  decisionFilter,
  onDecisionFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  search,
  onSearchChange,
  onInspectEvent,
  loading,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const getSeverityBadge = (severity: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'bg-rose-950/80 text-rose-300 border-rose-800';
      case 'high':
        return 'bg-orange-950/80 text-orange-300 border-orange-800';
      case 'medium':
        return 'bg-amber-950/80 text-amber-300 border-amber-800';
      case 'low':
        return 'bg-blue-950/80 text-blue-300 border-blue-800';
      default:
        return 'bg-gray-900 text-gray-300 border-gray-700';
    }
  };

  const getVerdictBadge = (decision?: string) => {
    switch (decision?.toUpperCase()) {
      case 'BLOCK':
        return 'bg-rose-950 text-rose-300 border-rose-800';
      case 'ALLOW':
        return 'bg-emerald-950 text-emerald-300 border-emerald-800';
      case 'REVIEW':
        return 'bg-amber-950 text-amber-300 border-amber-800';
      default:
        return 'bg-gray-800 text-gray-300 border-gray-700';
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#0E1420] border border-gray-800/80 p-3 rounded-xl">
        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events by ID, Request ID, Title, or Description..."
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

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Severity Filter */}
          <select
            value={severityFilter}
            onChange={(e) => onSeverityFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {/* Verdict Filter */}
          <select
            value={decisionFilter}
            onChange={(e) => onDecisionFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Verdicts</option>
            <option value="BLOCK">BLOCK</option>
            <option value="REVIEW">REVIEW</option>
            <option value="ALLOW">ALLOW</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none max-w-[180px] sm:max-w-none truncate"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {(severityFilter !== 'all' || decisionFilter !== 'all' || categoryFilter !== 'all' || search) && (
            <button
              onClick={() => {
                onSeverityFilterChange('all');
                onDecisionFilterChange('all');
                onCategoryFilterChange('all');
                onSearchChange('');
              }}
              className="px-2 py-1 text-xs text-gray-400 hover:text-white transition"
              title="Reset all filters"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Events Table Container */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-[#080C14]/80">
                <th className="py-3 px-3.5 font-semibold">Timestamp</th>
                <th className="py-3 px-3.5 font-semibold">Severity</th>
                <th className="py-3 px-3.5 font-semibold">Event Category / Title</th>
                <th className="py-3 px-3.5 font-semibold">Verdict</th>
                <th className="py-3 px-3.5 font-semibold">Risk Score</th>
                <th className="py-3 px-3.5 font-semibold">Detection Engine</th>
                <th className="py-3 px-3.5 font-semibold">Identifiers</th>
                <th className="py-3 px-3.5 font-semibold text-right">Investigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400 font-sans">
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
                      <span>Querying PostgreSQL security_events table...</span>
                    </div>
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-500 font-sans">
                    <ShieldCheck className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-400">No matching security events found.</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Try adjusting the severity, category, or verdict filters.
                    </p>
                  </td>
                </tr>
              ) : (
                events.map((ev) => {
                  const reqId = ev.request_id || ev.requestId || '';
                  const threatCat = ev.threat_category || ev.threatCategory || 'general_adversarial';
                  const risk = ev.risk_score !== undefined ? ev.risk_score : (ev.riskScore ?? 0);
                  const dec = ev.decision || 'BLOCK';
                  const source = ev.detection_source || ev.detectionSource || 'rule_engine';
                  const model = ev.model_used || ev.modelUsed || 'nvidia-chat';

                  return (
                    <tr
                      key={ev.id}
                      onClick={() => onInspectEvent(ev)}
                      className="hover:bg-[#131B2E]/60 cursor-pointer transition"
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-3.5 text-gray-300 text-[11px] whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <Clock className="w-3 h-3 text-gray-500" />
                          <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <span className="text-[10px] text-gray-500 block">
                          {new Date(ev.timestamp).toISOString().split('T')[0]}
                        </span>
                      </td>

                      {/* Severity */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${getSeverityBadge(
                            ev.severity
                          )}`}
                        >
                          {ev.severity || 'medium'}
                        </span>
                      </td>

                      {/* Threat Category & Title */}
                      <td className="py-3 px-3.5 max-w-[260px]">
                        <div className="font-sans font-medium text-gray-200 truncate">{ev.title}</div>
                        <span className="text-[10px] text-cyan-400/90 font-mono tracking-tight block truncate">
                          {threatCat}
                        </span>
                      </td>

                      {/* Verdict */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${getVerdictBadge(
                            dec
                          )}`}
                        >
                          {dec}
                        </span>
                      </td>

                      {/* Calibrated Risk Score */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`text-xs font-bold ${
                              risk >= 70
                                ? 'text-rose-400'
                                : risk >= 40
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {risk}/100
                          </span>
                          <div className="w-12 h-1.5 bg-gray-800 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                risk >= 70
                                  ? 'bg-rose-500'
                                  : risk >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(5, risk))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Detection Engine */}
                      <td className="py-3 px-3.5 text-gray-300 font-mono text-[11px] whitespace-nowrap">
                        <span className="text-gray-400">{source}</span>
                        <span className="text-[10px] text-gray-500 block">{model}</span>
                      </td>

                      {/* Identifiers */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[11px] text-gray-300 font-mono">{ev.id}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              copyToClipboard(ev.id, ev.id);
                            }}
                            className="text-gray-500 hover:text-gray-300"
                            title="Copy Event ID"
                          >
                            {copiedId === ev.id ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        {reqId && (
                          <div className="flex items-center space-x-1 text-[10px] text-gray-500 font-mono">
                            <span>Req:</span>
                            <span className="text-cyan-400/80 truncate max-w-[100px]">{reqId}</span>
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectEvent(ev);
                          }}
                          className="text-[#2DD4BF] hover:text-[#14F195] hover:underline text-[11px] font-sans inline-flex items-center space-x-1 font-medium"
                        >
                          <span>Triage</span>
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
            Showing <span className="text-white font-mono">{events.length}</span> of{' '}
            <span className="text-white font-mono">{total}</span> total events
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
