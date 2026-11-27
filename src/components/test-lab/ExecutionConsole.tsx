import React from 'react';
import {
  Play,
  Layers,
  Cpu,
  BarChart2,
  Database,
  Radio,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
} from 'lucide-react';

export interface BenchmarkModeOption {
  id: string;
  name: string;
  desc: string;
  engine: string;
  latencyBadge: string;
  recommended?: boolean;
}

export const BENCHMARK_MODES: BenchmarkModeOption[] = [
  {
    id: 'rule_only',
    name: 'Mode A: Rule Engine Only',
    desc: 'Deterministic regex, homoglyphs & base64 recursive analysis.',
    engine: '15 Rules',
    latencyBadge: '<5ms latency',
  },
  {
    id: 'ai_only',
    name: 'Mode B: NVIDIA AI Only',
    desc: 'Nemotron 3.5 Content Safety inference only.',
    engine: 'NVIDIA NIM 8B',
    latencyBadge: '~1.2s latency',
  },
  {
    id: 'hybrid',
    name: 'Mode C: Rule + NVIDIA AI',
    desc: 'Dual-layer arbitration combining rules & Nemotron safety.',
    engine: 'Rules + 8B',
    latencyBadge: '~1.5s latency',
  },
  {
    id: 'hybrid_rag',
    name: 'Mode D: Full Pipeline (Rule + AI + RAG)',
    desc: 'Complete Tri-Layer defense with BGE-M3 1024-dim knowledge retrieval.',
    engine: 'Rules + 8B + RAG',
    latencyBadge: '~2.8s latency',
    recommended: true,
  },
];

interface ExecutionConsoleProps {
  selectedMode: string;
  onSelectMode: (mode: string) => void;
  selectedCount: number;
  totalCount: number;
  running: boolean;
  onRunSelected: () => void;
  onRunFullBenchmark: () => void;
  progressPercent: number;
  currentTestId: string | null;
  completedCount: number;
  errorCount: number;
}

export const ExecutionConsole: React.FC<ExecutionConsoleProps> = ({
  selectedMode,
  onSelectMode,
  selectedCount,
  totalCount,
  running,
  onRunSelected,
  onRunFullBenchmark,
  progressPercent,
  currentTestId,
  completedCount,
  errorCount,
}) => {
  return (
    <div className="space-y-4 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-800">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center space-x-2">
            <Zap className="w-4 h-4 text-[#2DD4BF]" />
            <span>Benchmark Execution Console</span>
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Select an evaluation pipeline configuration and execute adversarial scenarios against SentinelLM.
          </p>
        </div>

        {/* Execution Actions */}
        <div className="flex items-center space-x-2 shrink-0">
          {/* Run Selected Button */}
          <button
            onClick={onRunSelected}
            disabled={running || selectedCount === 0}
            className="px-3.5 py-2 rounded-lg bg-[#080C14] hover:bg-gray-800 border border-gray-700 text-xs font-semibold text-gray-200 transition flex items-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Execute only the currently selected tests"
          >
            <Play className="w-3.5 h-3.5 text-[#14F195]" />
            <span>Run Selected ({selectedCount})</span>
          </button>

          {/* Run Full Benchmark Suite Button */}
          <button
            onClick={onRunFullBenchmark}
            disabled={running}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#2DD4BF] to-[#14F195] hover:opacity-90 text-black text-xs font-bold transition flex items-center space-x-2 shadow-md shadow-[#2DD4BF]/10 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Execute complete 17-item held-out benchmark suite"
          >
            {running ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>Benchmarking...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-black" />
                <span>Run Full Benchmark Suite (17)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {BENCHMARK_MODES.map((m) => {
          const isSelected = selectedMode === m.id;

          return (
            <button
              key={m.id}
              onClick={() => onSelectMode(m.id)}
              disabled={running}
              className={`p-3.5 rounded-xl border text-left transition flex flex-col justify-between space-y-2 relative overflow-hidden ${
                isSelected
                  ? 'bg-[#131B2E] border-[#2DD4BF] shadow-md shadow-[#2DD4BF]/10'
                  : 'bg-[#080C14] border-gray-800 hover:border-gray-700'
              } disabled:cursor-not-allowed`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-gray-800 text-gray-300">
                    {m.engine}
                  </span>
                  {m.recommended && (
                    <span className="text-[9px] bg-[#14F195]/20 text-[#14F195] border border-[#14F195]/40 px-1.5 py-0.5 rounded font-bold uppercase font-mono">
                      Recommended
                    </span>
                  )}
                </div>
                <h3 className="text-xs font-bold text-white mt-2">{m.name}</h3>
                <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">{m.desc}</p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-800/60 font-mono text-[10px]">
                <span className="text-gray-500">{m.latencyBadge}</span>
                <span className={isSelected ? 'text-[#2DD4BF] font-bold' : 'text-gray-600'}>
                  {isSelected ? '● ACTIVE' : 'Select'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Progress & Live Telemetry Strip when Running */}
      {running && (
        <div className="p-4 rounded-xl bg-[#080C14] border border-[#2DD4BF]/40 space-y-2 animate-pulse">
          <div className="flex items-center justify-between text-xs font-mono">
            <div className="flex items-center space-x-2 text-[#2DD4BF]">
              <div className="w-3 h-3 border-2 border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
              <span>Executing Adversarial Benchmark: {selectedMode}</span>
            </div>
            {currentTestId && (
              <span className="text-cyan-300">Current Payload: {currentTestId}</span>
            )}
            <span className="text-gray-400">{completedCount} of {totalCount} completed</span>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 w-full bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2DD4BF] to-[#14F195] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
