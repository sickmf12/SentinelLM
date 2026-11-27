import React, { useState } from 'react';
import {
  History,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  Cpu,
} from 'lucide-react';

export interface HistoryRecord {
  id: string;
  timestamp: string;
  model: string;
  promptSnippet: string;
  verdict: 'ALLOW' | 'BLOCK' | 'REVIEW' | 'UNAUTHORIZED';
  riskScore: number;
  statusCode: number;
  latencyMs: number;
  responseSnippet?: string;
  rawJson?: string;
}

interface RequestHistoryDrawerProps {
  history: HistoryRecord[];
  onSelectRecord?: (record: HistoryRecord) => void;
  activeId?: string;
}

export const RequestHistoryDrawer: React.FC<RequestHistoryDrawerProps> = ({
  history,
  onSelectRecord,
  activeId,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (history.length === 0) return null;

  return (
    <div className="rounded-xl bg-[#0E1420] border border-gray-800 overflow-hidden shadow-lg">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-[#0B101B]/80 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <History className="w-4 h-4 text-[#2DD4BF]" />
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Gateway Request Audit History
            </h3>
            <p className="text-[10px] text-gray-400 font-mono">
              {history.length} session transactions logged
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center space-x-1 text-xs font-mono text-[#2DD4BF] hover:text-[#14F195] transition"
        >
          <span>{isExpanded ? 'Collapse' : `View All (${history.length})`}</span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expanded List */}
      {isExpanded && (
        <div className="max-h-60 overflow-y-auto divide-y divide-gray-800/60 p-1">
          {history.map((record) => {
            const isBlock = record.verdict === 'BLOCK';
            const isAllow = record.verdict === 'ALLOW';
            const isSelected = activeId === record.id;

            return (
              <div
                key={record.id}
                onClick={() => onSelectRecord?.(record)}
                className={`p-2.5 rounded-lg flex items-center justify-between text-xs transition cursor-pointer group ${
                  isSelected
                    ? 'bg-cyan-950/40 border border-cyan-800/60'
                    : 'hover:bg-[#131B2A]/70'
                }`}
              >
                <div className="flex items-center space-x-3 overflow-hidden pr-2">
                  {isBlock ? (
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : isAllow ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-[#141C2B] text-cyan-300 font-bold">
                        {record.model}
                      </span>
                      <span className="text-[10px] font-mono text-gray-400">
                        HTTP {record.statusCode}
                      </span>
                      <span className="text-[10px] text-gray-500 font-mono">
                        {new Date(record.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-300 truncate max-w-md font-mono mt-0.5">
                      "{record.promptSnippet}"
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold border ${
                      isBlock
                        ? 'bg-rose-950 text-rose-300 border-rose-800'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    Risk: {record.riskScore}/100
                  </span>
                  <div className="flex items-center space-x-1 text-[10px] font-mono text-gray-500">
                    <Clock className="w-3 h-3" />
                    <span>{record.latencyMs}ms</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
