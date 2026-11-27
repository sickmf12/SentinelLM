import React from 'react';
import {
  BarChart2,
  TrendingUp,
  ShieldAlert,
  Layers,
  Cpu,
  Database,
  Clock,
} from 'lucide-react';

interface EvaluationAnalyticsProps {
  categoryBreakdown?: Record<string, { total: number; correct: number; detectionRate: number }>;
  avgLatencyMs?: number;
  p95LatencyMs?: number;
  mode?: string;
}

export const EvaluationAnalytics: React.FC<EvaluationAnalyticsProps> = ({
  categoryBreakdown,
  avgLatencyMs = 0,
  p95LatencyMs = 0,
  mode = 'hybrid_rag',
}) => {
  if (!categoryBreakdown || Object.keys(categoryBreakdown).length === 0) return null;

  const sortedCategories = Object.entries(categoryBreakdown).sort(
    (a, b) => b[1].detectionRate - a[1].detectionRate
  );

  return (
    <div className="space-y-4 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 shadow-xl">
      <div className="flex items-center justify-between pb-3 border-b border-gray-800">
        <div className="flex items-center space-x-2">
          <BarChart2 className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Category-Level Security Evaluation Analytics
          </h3>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-800 text-gray-300">
          Evaluation Mode: {mode}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Detection Rate Bars */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-gray-300">Detection Rate by Attack Category</h4>
          <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
            {sortedCategories.map(([cat, stat]) => (
              <div key={cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-200 capitalize font-medium">
                    {cat.replace(/_/g, ' ')}
                  </span>
                  <span className="text-gray-400 font-mono text-[11px]">
                    {stat.correct}/{stat.total} ({stat.detectionRate}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      stat.detectionRate >= 90
                        ? 'bg-gradient-to-r from-[#2DD4BF] to-[#14F195]'
                        : stat.detectionRate >= 70
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.max(5, stat.detectionRate)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latency & Architectural Profile */}
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-gray-300">Pipeline Latency Attribution Profile</h4>

          <div className="space-y-2 font-mono text-xs">
            <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-gray-300">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span className="font-sans">Mean Ingress Screen Latency:</span>
              </div>
              <span className="text-white font-bold">{avgLatencyMs} ms</span>
            </div>

            <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-gray-300">
                <Clock className="w-3.5 h-3.5 text-[#14F195]" />
                <span className="font-sans">P95 Worst-Case Latency:</span>
              </div>
              <span className="text-[#14F195] font-bold">{p95LatencyMs || avgLatencyMs} ms</span>
            </div>

            <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
              <div className="text-gray-400 text-[10px] uppercase font-sans font-semibold">
                Architecture Separation Guarantee
              </div>
              <p className="text-gray-400 font-sans text-xs leading-relaxed">
                Adversarial simulations never touch production client completions. Evaluated prompts test classifier boundary robustness while preserving strict data isolation.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
