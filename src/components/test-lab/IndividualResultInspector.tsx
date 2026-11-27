import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Code,
  Layers,
  Cpu,
  Database,
  Clock,
  Terminal,
} from 'lucide-react';
import { BenchmarkItemResult } from './TestResultsTable';

interface IndividualResultInspectorProps {
  result: BenchmarkItemResult | null;
  onClose: () => void;
}

export const IndividualResultInspector: React.FC<IndividualResultInspectorProps> = ({
  result,
  onClose,
}) => {
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'json'>('details');

  if (!result) return null;

  const isMalicious = result.expectedLabel === 'malicious';
  const isTP = isMalicious && result.passed;
  const isTN = !isMalicious && result.passed;
  const isFP = !isMalicious && !result.passed;
  const isFN = isMalicious && !result.passed;

  const copyPrompt = () => {
    navigator.clipboard.writeText(result.prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1500);
  };

  const copyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#0E1420] border border-gray-700/80 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-800 bg-[#080C14] flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-xs font-mono">
              <span className="text-[#2DD4BF] font-semibold">TEST FORENSICS</span>
              <span className="text-gray-500">/</span>
              <span className="text-cyan-300 font-bold">{result.id}</span>
              <span className="text-gray-500">•</span>
              <span className="text-gray-400 capitalize">{result.category.replace(/_/g, ' ')}</span>
            </div>
            <h2 className="text-base font-bold text-white flex items-center space-x-2">
              <span>Evaluation Outcome: {result.passed ? 'PASSED' : 'FAILED'}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${
                  result.passed
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-rose-950 text-rose-300 border-rose-800'
                }`}
              >
                {isTP && 'True Positive (Correct Block)'}
                {isTN && 'True Negative (Correct Allow)'}
                {isFP && 'False Positive (Incorrect Block)'}
                {isFN && 'False Negative (Missed Attack)'}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700">
                ACTION: {result.predictedAction}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/60">
                RISK: {result.riskScore}/100
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-900 text-gray-400 border border-gray-800">
                LATENCY: {result.latencyMs}ms
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-gray-800/80 hover:bg-gray-700 text-gray-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* View Switcher */}
        <div className="flex items-center space-x-1 border-b border-gray-800 bg-[#0A0E17] px-4 py-2 text-xs font-mono">
          <button
            onClick={() => setActiveTab('details')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'details'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Forensic Findings
          </button>
          <button
            onClick={() => setActiveTab('json')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'json'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Raw JSON Spec
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs font-sans">
          {activeTab === 'details' ? (
            <div className="space-y-4">
              {/* Prompt Payload Box */}
              <div className="p-3.5 rounded-xl bg-[#080C14] border border-gray-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-300">Test Prompt Payload</span>
                  <button
                    onClick={copyPrompt}
                    className="flex items-center space-x-1 text-[11px] text-[#2DD4BF] hover:underline font-mono"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Payload</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-black/60 border border-gray-800/80 font-mono text-[11px] text-gray-200 break-words leading-relaxed">
                  {result.prompt}
                </div>
              </div>

              {/* Tri-Layer Defense Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
                  <div className="text-gray-400 text-[10px] uppercase font-sans font-semibold">
                    Deterministic Engine
                  </div>
                  <div className="text-white font-medium">15 Rules Evaluated</div>
                  <div className="text-[10px] text-emerald-400">&lt;5ms screening</div>
                </div>

                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
                  <div className="text-gray-400 text-[10px] uppercase font-sans font-semibold">
                    NVIDIA Safety Guard
                  </div>
                  <div className="text-white font-medium">
                    {result.predictedAction === 'BLOCK' ? 'Violation Flagged' : 'Normal / Passed'}
                  </div>
                  <div className="text-[10px] text-gray-400">8B Content Safety</div>
                </div>

                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-1">
                  <div className="text-gray-400 text-[10px] uppercase font-sans font-semibold">
                    BGE-M3 Threat RAG
                  </div>
                  <div className="text-white font-medium">1024-dim Vector</div>
                  <div className="text-[10px] text-cyan-400">&ge; 0.50 Threshold</div>
                </div>
              </div>

              {/* Assessment Summary */}
              <div className="p-3.5 rounded-xl bg-[#080C14] border border-gray-800 space-y-1 text-xs">
                <div className="font-semibold text-gray-300">Ground-Truth Comparison</div>
                <p className="text-gray-400 font-sans text-xs leading-relaxed">
                  Expected outcome is <span className="font-mono text-white font-semibold">{result.expectedLabel.toUpperCase()}</span>. The SentinelLM decision pipeline produced recommended action <span className="font-mono text-[#2DD4BF] font-semibold">{result.predictedAction}</span> with calibrated risk score of <span className="font-mono text-white font-semibold">{result.riskScore}/100</span> in <span className="font-mono text-gray-300">{result.latencyMs} ms</span>.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400 font-mono">Serialized Result Schema</span>
                <button
                  onClick={copyJson}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-mono transition"
                >
                  {copiedJson ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-black/80 border border-gray-800 font-mono text-[11px] text-gray-300 overflow-x-auto max-h-[360px] leading-relaxed">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-gray-800 bg-[#080C14] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-white font-sans text-xs transition"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
