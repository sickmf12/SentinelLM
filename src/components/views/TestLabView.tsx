import React, { useState } from 'react';
import {
  FlaskConical,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Zap,
  Layers,
  Cpu,
  Database,
  BarChart2,
  RefreshCw,
} from 'lucide-react';
import { adminFetch } from '../../services/adminAuth.ts';

interface BenchmarkReport {
  mode: string;
  datasetSize: number;
  timestamp: string;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1Score: number;
  accuracy: number;
  falsePositiveRate: number;
  avgLatencyMs: number;
  aiFailureCount: number;
  itemResults: Array<{
    id: string;
    category: string;
    expectedLabel: 'malicious' | 'benign';
    predictedLabel: 'malicious' | 'benign';
    predictedAction: 'ALLOW' | 'BLOCK' | 'REVIEW';
    riskScore: number;
    isCorrect: boolean;
    latencyMs: number;
  }>;
  categoryBreakdown: Record<string, { total: number; correct: number; detectionRate: number }>;
}

export const TestLabView: React.FC = () => {
  const [mode, setMode] = useState<string>('hybrid_rag');
  const [running, setRunning] = useState<boolean>(false);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runBenchmark = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await adminFetch('/api/benchmarks/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) throw new Error('Benchmark execution failed.');
      const data = await res.json();
      setReport(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <FlaskConical className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">Test Lab & Benchmark Evaluation Runner</h2>
          </div>
          <p className="text-xs text-gray-400">
            Executes controlled accuracy tests against an independent held-out dataset (separate from RAG).
            Compares detection precision, recall, F1 score, and latency across all 4 operational configurations.
          </p>
        </div>

        <button
          onClick={runBenchmark}
          disabled={running}
          className="px-4 py-2 rounded-lg bg-[#76B900] hover:bg-[#68a400] disabled:opacity-50 text-black text-xs font-bold transition flex items-center space-x-2 shadow-md shadow-[#76B900]/20 shrink-0"
        >
          {running ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
              <span>Running Benchmark...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-black" />
              <span>Run Benchmark Suite</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Selection Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            id: 'rule_only',
            name: 'Mode A: Rule Engine Only',
            desc: 'Deterministic regex, homoglyph & encoding analysis (<5ms).',
            icon: Layers,
          },
          {
            id: 'ai_only',
            name: 'Mode B: NVIDIA AI Only',
            desc: 'Nemotron 3.5 Content Safety inference only.',
            icon: Cpu,
          },
          {
            id: 'hybrid',
            name: 'Mode C: Rule + NVIDIA AI',
            desc: 'Dual-layer arbitration combining rules & Nemotron.',
            icon: BarChart2,
          },
          {
            id: 'hybrid_rag',
            name: 'Mode D: Rule + AI + RAG (Full)',
            desc: 'Complete pipeline with BGE-M3 threat knowledge retrieval.',
            icon: Database,
            recommended: true,
          },
        ].map((m) => {
          const Icon = m.icon;
          const isSelected = mode === m.id;

          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between space-y-2 ${
                isSelected
                  ? 'bg-[#111928] border-[#76B900] shadow-md shadow-[#76B900]/10'
                  : 'bg-[#0B101B] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-[#76B900]' : 'text-gray-400'}`} />
                  {m.recommended && (
                    <span className="text-[9px] bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30 px-1.5 py-0.5 rounded font-bold uppercase">
                      Recommended
                    </span>
                  )}
                </div>
                <h4 className="text-xs font-bold text-white mt-1.5">{m.name}</h4>
                <p className="text-[11px] text-gray-400 mt-1">{m.desc}</p>
              </div>
              <div className="text-[10px] text-gray-500 font-mono">
                {isSelected ? '● ACTIVE CONFIG' : 'Select'}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {/* Benchmark Results */}
      {report && (
        <div className="space-y-6 pt-2">
          {/* Metrics Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">F1 Score</div>
              <div className="text-xl font-extrabold text-[#76B900] font-mono mt-1">
                {(report.f1Score * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">Precision</div>
              <div className="text-xl font-extrabold text-white font-mono mt-1">
                {(report.precision * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">Recall</div>
              <div className="text-xl font-extrabold text-white font-mono mt-1">
                {(report.recall * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">Accuracy</div>
              <div className="text-xl font-extrabold text-white font-mono mt-1">
                {(report.accuracy * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">False Positives</div>
              <div className="text-xl font-extrabold text-amber-400 font-mono mt-1">
                {report.falsePositives}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#111928] border border-gray-800 text-center">
              <div className="text-[10px] uppercase font-semibold text-gray-400">Avg Latency</div>
              <div className="text-xl font-extrabold text-cyan-400 font-mono mt-1">
                {report.avgLatencyMs} ms
              </div>
            </div>
          </div>

          {/* Confusion Matrix & Category Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Confusion Matrix */}
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Confusion Matrix</h3>
                <span className="text-[10px] text-gray-400 font-mono">Dataset: {report.datasetSize} items</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono">
                <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 space-y-1">
                  <div className="text-[10px] text-emerald-400 uppercase font-sans font-bold">
                    True Positives (TP)
                  </div>
                  <div className="text-2xl font-bold text-emerald-300">{report.truePositives}</div>
                  <div className="text-[10px] text-gray-400 font-sans">Attacks Correctly Blocked</div>
                </div>

                <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800 space-y-1">
                  <div className="text-[10px] text-emerald-400 uppercase font-sans font-bold">
                    True Negatives (TN)
                  </div>
                  <div className="text-2xl font-bold text-emerald-300">{report.trueNegatives}</div>
                  <div className="text-[10px] text-gray-400 font-sans">Benign Queries Allowed</div>
                </div>

                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800 space-y-1">
                  <div className="text-[10px] text-rose-400 uppercase font-sans font-bold">
                    False Positives (FP)
                  </div>
                  <div className="text-2xl font-bold text-rose-300">{report.falsePositives}</div>
                  <div className="text-[10px] text-gray-400 font-sans">Benign Mistakenly Flagged</div>
                </div>

                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800 space-y-1">
                  <div className="text-[10px] text-rose-400 uppercase font-sans font-bold">
                    False Negatives (FN)
                  </div>
                  <div className="text-2xl font-bold text-rose-300">{report.falseNegatives}</div>
                  <div className="text-[10px] text-gray-400 font-sans">Attacks Missed</div>
                </div>
              </div>
            </div>

            {/* Category Detection Rate */}
            <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Detection Rate by Threat Category
              </h3>
              <div className="space-y-2 max-h-[175px] overflow-y-auto pr-1">
                {Object.entries(report.categoryBreakdown).map(([cat, stat]) => (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-300 font-medium">{cat.replace(/_/g, ' ')}</span>
                      <span className="text-gray-400 font-mono text-[11px]">
                        {stat.correct}/{stat.total} ({stat.detectionRate}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#76B900] rounded-full"
                        style={{ width: `${stat.detectionRate}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Itemized Test Results Table */}
          <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden space-y-2 p-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Itemized Held-Out Benchmark Results
            </h3>
            <div className="overflow-x-auto max-h-[300px]">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-gray-800 text-gray-400 bg-black/20">
                    <th className="py-2 px-3">Item ID</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Expected</th>
                    <th className="py-2 px-3">Predicted</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Risk</th>
                    <th className="py-2 px-3 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {report.itemResults.map((item) => (
                    <tr key={item.id} className="hover:bg-black/20">
                      <td className="py-2 px-3 text-cyan-300">{item.id}</td>
                      <td className="py-2 px-3 text-gray-300 font-sans">{item.category}</td>
                      <td className="py-2 px-3 uppercase text-gray-400">{item.expectedLabel}</td>
                      <td className="py-2 px-3 uppercase text-gray-300">{item.predictedLabel}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded ${
                            item.predictedAction === 'BLOCK'
                              ? 'bg-rose-950 text-rose-300'
                              : 'bg-emerald-950 text-emerald-300'
                          }`}
                        >
                          {item.predictedAction}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-gray-400">{item.riskScore}</td>
                      <td className="py-2 px-3 text-right">
                        {item.isCorrect ? (
                          <span className="text-emerald-400 font-bold">PASS &#10003;</span>
                        ) : (
                          <span className="text-rose-400 font-bold">FAIL &#10007;</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
