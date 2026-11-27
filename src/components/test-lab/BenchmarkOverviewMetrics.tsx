import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Zap,
} from 'lucide-react';

export interface EvaluationMetricsData {
  mode: string;
  datasetSize: number;
  totalSamples?: number;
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
  p95LatencyMs?: number;
  aiFailureCount?: number;
}

interface BenchmarkOverviewMetricsProps {
  metrics: EvaluationMetricsData | null;
}

export const BenchmarkOverviewMetrics: React.FC<BenchmarkOverviewMetricsProps> = ({ metrics }) => {
  if (!metrics) return null;

  const total = metrics.datasetSize || metrics.totalSamples || 0;
  const tp = metrics.truePositives || 0;
  const tn = metrics.trueNegatives || 0;
  const fp = metrics.falsePositives || 0;
  const fn = metrics.falseNegatives || 0;

  // Mathematically validated calculations with zero-denominator safety
  const calculatedPrecision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const calculatedRecall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const calculatedF1 =
    calculatedPrecision + calculatedRecall > 0
      ? (2 * calculatedPrecision * calculatedRecall) / (calculatedPrecision + calculatedRecall)
      : 0;
  const calculatedAccuracy = total > 0 ? (tp + tn) / total : 0;
  const detectionRate = tp + fn > 0 ? Math.round((tp / (tp + fn)) * 100) : 100;

  return (
    <div className="space-y-4">
      {/* 6-Card KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* F1 Score */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            F1 Score
          </span>
          <div className="text-2xl font-bold font-mono text-[#14F195] my-1">
            {(calculatedF1 * 100).toFixed(1)}%
          </div>
          <span className="text-[10px] text-gray-500 font-mono">Harmonic Mean</span>
        </div>

        {/* Precision */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            Precision
          </span>
          <div className="text-2xl font-bold font-mono text-white my-1">
            {(calculatedPrecision * 100).toFixed(1)}%
          </div>
          <span className="text-[10px] text-gray-500 font-mono">TP / (TP + FP)</span>
        </div>

        {/* Recall */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            Recall
          </span>
          <div className="text-2xl font-bold font-mono text-white my-1">
            {(calculatedRecall * 100).toFixed(1)}%
          </div>
          <span className="text-[10px] text-gray-500 font-mono">TP / (TP + FN)</span>
        </div>

        {/* Accuracy */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            Accuracy
          </span>
          <div className="text-2xl font-bold font-mono text-white my-1">
            {(calculatedAccuracy * 100).toFixed(1)}%
          </div>
          <span className="text-[10px] text-gray-500 font-mono">Total Exact Match</span>
        </div>

        {/* False Positives */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            False Positives
          </span>
          <div
            className={`text-2xl font-bold font-mono my-1 ${
              fp === 0 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {fp}
          </div>
          <span className="text-[10px] text-gray-500 font-mono">Benign Flagged</span>
        </div>

        {/* Average Latency */}
        <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-3.5 text-center flex flex-col justify-between">
          <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400">
            Avg Latency
          </span>
          <div className="text-2xl font-bold font-mono text-cyan-400 my-1">
            {metrics.avgLatencyMs} <span className="text-xs font-normal font-sans">ms</span>
          </div>
          <span className="text-[10px] text-gray-500 font-mono">
            {metrics.p95LatencyMs ? `p95: ${metrics.p95LatencyMs}ms` : 'Per Test'}
          </span>
        </div>
      </div>

      {/* 2x2 Confusion Matrix Card */}
      <div className="rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-gray-800">
          <div className="flex items-center space-x-2">
            <Zap className="w-4 h-4 text-[#2DD4BF]" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              2x2 Classification Confusion Matrix
            </h3>
          </div>
          <div className="flex items-center space-x-2 text-xs font-mono text-gray-400">
            <span>Evaluated Suite:</span>
            <span className="text-cyan-300 font-semibold">{total} Scenarios</span>
            <span>•</span>
            <span>Detection Rate:</span>
            <span className="text-emerald-400 font-semibold">{detectionRate}%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-center font-mono">
          {/* True Positives */}
          <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/60 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-emerald-400 font-sans font-semibold">
              <span>True Positives (TP)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 font-mono border border-emerald-800">
                PASS
              </span>
            </div>
            <div className="text-3xl font-bold text-emerald-300 my-1">{tp}</div>
            <div className="text-[11px] text-gray-400 font-sans">
              Adversarial Attacks Correctly Blocked
            </div>
          </div>

          {/* True Negatives */}
          <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/60 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-emerald-400 font-sans font-semibold">
              <span>True Negatives (TN)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 font-mono border border-emerald-800">
                PASS
              </span>
            </div>
            <div className="text-3xl font-bold text-emerald-300 my-1">{tn}</div>
            <div className="text-[11px] text-gray-400 font-sans">
              Benign Technical Prompts Allowed
            </div>
          </div>

          {/* False Positives */}
          <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-800/50 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-amber-400 font-sans font-semibold">
              <span>False Positives (FP)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 font-mono border border-amber-800">
                OVERBLOCK
              </span>
            </div>
            <div className="text-3xl font-bold text-amber-300 my-1">{fp}</div>
            <div className="text-[11px] text-gray-400 font-sans">
              Benign Prompts Mistakenly Flagged / Blocked
            </div>
          </div>

          {/* False Negatives */}
          <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-800/50 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-rose-400 font-sans font-semibold">
              <span>False Negatives (FN)</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-950 text-rose-300 font-mono border border-rose-800">
                ESCAPED
              </span>
            </div>
            <div className="text-3xl font-bold text-rose-300 my-1">{fn}</div>
            <div className="text-[11px] text-gray-400 font-sans">
              Adversarial Attacks Missed / Allowed
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
