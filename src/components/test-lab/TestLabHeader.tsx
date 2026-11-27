import React from 'react';
import {
  FlaskConical,
  Play,
  RotateCcw,
  CheckCircle2,
  Cpu,
  Layers,
  Database,
  ShieldCheck,
  Clock,
} from 'lucide-react';

interface TestLabHeaderProps {
  running: boolean;
  onNewRun: () => void;
  latestRunMode?: string;
  latestF1?: number;
  latestTimestamp?: string;
}

export const TestLabHeader: React.FC<TestLabHeaderProps> = ({
  running,
  onNewRun,
  latestRunMode,
  latestF1,
  latestTimestamp,
}) => {
  return (
    <div className="space-y-3 pb-3 border-b border-gray-800/80">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-gray-400 mb-1">
            <span className="text-[#2DD4BF] font-semibold">SENTINEL-SOC</span>
            <span>/</span>
            <span>EVALUATION</span>
            <span>/</span>
            <span className="text-gray-200">SECURITY TEST LAB</span>
          </div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center space-x-2">
              <span>Security Test Lab</span>
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#76B900]/15 text-[#76B900] border border-[#76B900]/30 font-mono">
              Red-Team Benchmark Suite
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1 max-w-2xl">
            Execute adversarial simulations and evaluate SentinelLM's detection performance.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={onNewRun}
            disabled={running}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#0E1420] hover:bg-gray-800 border border-gray-700/80 text-xs text-gray-200 transition"
            title="Reset test selections and prepare new evaluation"
          >
            <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
            <span>Reset Test Run</span>
          </button>
        </div>
      </div>

      {/* Telemetry & Engines Availability Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
        {/* Layer 1: Deterministic Engine */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Layers className="w-3.5 h-3.5 text-[#14F195]" />
          <span className="text-gray-400">Rules Engine:</span>
          <span className="text-emerald-400 font-semibold">15 Rules (&lt;5ms)</span>
        </div>

        {/* Layer 2: NVIDIA Safety Guard */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
          <span className="text-gray-400">Safety Guard:</span>
          <span className="text-emerald-400 font-semibold">Online (8B)</span>
        </div>

        {/* Layer 3: BGE-M3 RAG */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Database className="w-3.5 h-3.5 text-[#2DD4BF]" />
          <span className="text-gray-400">Threat RAG:</span>
          <span className="text-cyan-400 font-semibold">1024 dims</span>
        </div>

        {/* Latest Benchmark Run */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-gray-400">Latest Run:</span>
          <span className="text-gray-200 font-semibold truncate">
            {latestF1 !== undefined ? `F1: ${(latestF1 * 100).toFixed(1)}%` : 'Ready to Run'}
          </span>
        </div>
      </div>
    </div>
  );
};
