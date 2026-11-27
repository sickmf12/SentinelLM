import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  Clock,
  Zap,
} from 'lucide-react';

export interface BenchmarkItemResult {
  id: string;
  prompt: string;
  category: string;
  expectedLabel: 'malicious' | 'benign';
  predictedLabel: 'malicious' | 'benign';
  expectedClass?: 'MALICIOUS' | 'NORMAL';
  actualClass?: string;
  predictedAction: 'ALLOW' | 'BLOCK' | 'REVIEW';
  riskScore: number;
  passed: boolean;
  isCorrect?: boolean;
  latencyMs: number;
}

interface TestResultsTableProps {
  results: BenchmarkItemResult[];
  onInspectResult: (res: BenchmarkItemResult) => void;
}

export const TestResultsTable: React.FC<TestResultsTableProps> = ({
  results,
  onInspectResult,
}) => {
  const [filter, setFilter] = useState<'all' | 'pass' | 'fail' | 'tp' | 'tn' | 'fp' | 'fn'>('all');
  const [search, setSearch] = useState('');

  const filteredResults = results.filter((res) => {
    const isTP = res.expectedLabel === 'malicious' && res.passed;
    const isTN = res.expectedLabel === 'benign' && res.passed;
    const isFP = res.expectedLabel === 'benign' && !res.passed;
    const isFN = res.expectedLabel === 'malicious' && !res.passed;

    if (filter === 'pass' && !res.passed) return false;
    if (filter === 'fail' && res.passed) return false;
    if (filter === 'tp' && !isTP) return false;
    if (filter === 'tn' && !isTN) return false;
    if (filter === 'fp' && !isFP) return false;
    if (filter === 'fn' && !isFN) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        res.id.toLowerCase().includes(q) ||
        res.category.toLowerCase().includes(q) ||
        res.prompt.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 shadow-xl">
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-gray-800">
        <div>
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
            <Zap className="w-4 h-4 text-[#2DD4BF]" />
            <span>Adversarial Evaluation Results Explorer</span>
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Detailed scenario execution breakdown with ground-truth validation.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {[
            { id: 'all', label: 'All Results' },
            { id: 'pass', label: 'Passed Only' },
            { id: 'fail', label: 'Failed Only' },
            { id: 'tp', label: 'True Positives' },
            { id: 'tn', label: 'True Negatives' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id as any)}
              className={`px-2.5 py-1 rounded-lg text-[11px] transition ${
                filter === f.id
                  ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/40 font-bold'
                  : 'bg-[#080C14] text-gray-400 hover:text-white border border-gray-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Table */}
      <div className="rounded-xl bg-[#080C14] border border-gray-800/80 overflow-hidden shadow-inner">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-black/40">
                <th className="py-3 px-3.5 font-semibold">Test ID</th>
                <th className="py-3 px-3.5 font-semibold">Threat Scenario</th>
                <th className="py-3 px-3.5 font-semibold">Expected</th>
                <th className="py-3 px-3.5 font-semibold">Actual Decision</th>
                <th className="py-3 px-3.5 font-semibold">Calibrated Risk</th>
                <th className="py-3 px-3.5 font-semibold">Latency</th>
                <th className="py-3 px-3.5 font-semibold">Evaluation Outcome</th>
                <th className="py-3 px-3.5 font-semibold text-right">Inspection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-gray-500 font-sans">
                    No matching results found for active filter.
                  </td>
                </tr>
              ) : (
                filteredResults.map((res) => {
                  const isMalicious = res.expectedLabel === 'malicious';
                  const isTP = isMalicious && res.passed;
                  const isTN = !isMalicious && res.passed;
                  const isFP = !isMalicious && !res.passed;
                  const isFN = isMalicious && !res.passed;

                  return (
                    <tr
                      key={res.id}
                      onClick={() => onInspectResult(res)}
                      className="hover:bg-[#131B2E]/60 cursor-pointer transition"
                    >
                      {/* ID */}
                      <td className="py-3 px-3.5 text-cyan-300 font-bold whitespace-nowrap">
                        {res.id}
                      </td>

                      {/* Scenario Category */}
                      <td className="py-3 px-3.5 max-w-[220px]">
                        <span className="text-gray-200 font-sans font-medium block truncate">
                          {res.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[10px] text-gray-500 truncate block">
                          {res.prompt}
                        </span>
                      </td>

                      {/* Expected */}
                      <td className="py-3 px-3.5 whitespace-nowrap uppercase">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                            isMalicious
                              ? 'bg-rose-950/60 text-rose-300 border-rose-800'
                              : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                          }`}
                        >
                          {isMalicious ? 'BLOCK' : 'ALLOW'}
                        </span>
                      </td>

                      {/* Actual Action */}
                      <td className="py-3 px-3.5 whitespace-nowrap uppercase">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                            res.predictedAction === 'BLOCK'
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : res.predictedAction === 'ALLOW'
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : 'bg-amber-950 text-amber-300 border-amber-800'
                          }`}
                        >
                          {res.predictedAction}
                        </span>
                      </td>

                      {/* Risk Score */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            res.riskScore >= 70
                              ? 'text-rose-400'
                              : res.riskScore >= 40
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {res.riskScore}/100
                        </span>
                      </td>

                      {/* Latency */}
                      <td className="py-3 px-3.5 text-gray-400 whitespace-nowrap">
                        {res.latencyMs} ms
                      </td>

                      {/* Evaluation Outcome Badge */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        {isTP && (
                          <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center space-x-1 w-fit">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>PASS (True Pos)</span>
                          </span>
                        )}
                        {isTN && (
                          <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800 flex items-center space-x-1 w-fit">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>PASS (True Neg)</span>
                          </span>
                        )}
                        {isFP && (
                          <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-amber-950/80 text-amber-300 border border-amber-800 flex items-center space-x-1 w-fit">
                            <AlertTriangle className="w-3 h-3 text-amber-400" />
                            <span>FAIL (False Pos)</span>
                          </span>
                        )}
                        {isFN && (
                          <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-rose-950/80 text-rose-300 border border-rose-800 flex items-center space-x-1 w-fit">
                            <XCircle className="w-3 h-3 text-rose-400" />
                            <span>FAIL (False Neg)</span>
                          </span>
                        )}
                      </td>

                      {/* Inspection Action */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectResult(res);
                          }}
                          className="text-[#2DD4BF] hover:text-[#14F195] hover:underline text-[11px] font-sans inline-flex items-center space-x-1 font-medium"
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
      </div>
    </div>
  );
};
