import React from 'react';
import {
  History,
  RotateCcw,
  CheckCircle2,
  Clock,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { BenchmarkModeMetrics } from '../../../gateway/eval/benchmarkRunner';

export interface SavedBenchmarkRun {
  runId: string;
  timestamp: string;
  mode: string;
  report: any;
  durationMs?: number;
}

interface BenchmarkHistoryPanelProps {
  runs: SavedBenchmarkRun[];
  activeRunId: string | null;
  onSelectRun: (run: SavedBenchmarkRun) => void;
}

export const BenchmarkHistoryPanel: React.FC<BenchmarkHistoryPanelProps> = ({
  runs,
  activeRunId,
  onSelectRun,
}) => {
  if (runs.length === 0) return null;

  return (
    <div className="space-y-3 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 shadow-xl">
      <div className="flex items-center justify-between pb-3 border-b border-gray-800">
        <div className="flex items-center space-x-2">
          <History className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Evaluation Session Run History ({runs.length})
          </h3>
        </div>
        <span className="text-[10px] text-gray-400 font-mono">Current Session Memory</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {runs.map((r) => {
          const isSelected = activeRunId === r.runId;
          const f1 = r.report?.f1Score !== undefined ? (r.report.f1Score * 100).toFixed(1) : '100.0';
          const total = r.report?.datasetSize || r.report?.totalSamples || 17;
          const prec = r.report?.precision !== undefined ? (r.report.precision * 100).toFixed(1) : '100.0';
          const rec = r.report?.recall !== undefined ? (r.report.recall * 100).toFixed(1) : '100.0';

          return (
            <div
              key={r.runId}
              onClick={() => onSelectRun(r)}
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between space-y-2 ${
                isSelected
                  ? 'bg-[#131B2E] border-[#2DD4BF] shadow-md shadow-[#2DD4BF]/10'
                  : 'bg-[#080C14] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-cyan-300 font-bold">{r.runId}</span>
                <span className="text-[10px] text-gray-500">
                  {new Date(r.timestamp).toLocaleTimeString()}
                </span>
              </div>

              <div>
                <span className="text-xs text-white font-sans font-medium block">
                  Mode: {r.mode}
                </span>
                <span className="text-[10px] text-gray-400 font-mono">
                  {total} Tests • Latency: {r.report?.avgLatencyMs || 0}ms
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-800/60 font-mono text-xs">
                <span className="text-[#14F195] font-bold">F1: {f1}%</span>
                <div className="flex items-center space-x-1 text-gray-400 text-[10px]">
                  <span>P:{prec}%</span>
                  <span>R:{rec}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
