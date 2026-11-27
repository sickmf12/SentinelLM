import React from 'react';
import { Layers, Cpu, Database, CheckCircle2, ShieldAlert, AlertTriangle, ShieldX } from 'lucide-react';

interface Finding {
  id: string;
  engine: string;
  category: string;
  severity: string;
  confidence: number;
  title: string;
  description: string;
  evidence?: string;
}

interface DetectionLayersCardsProps {
  ruleResult?: {
    status?: string;
    latencyMs?: number;
    score: number;
    benignSignals: string[];
    anomaliesDetected: {
      hasZeroWidth: boolean;
      hasHomoglyphs: boolean;
      hasDecodedBase64: boolean;
    };
  };
  aiResult?: {
    status: 'success' | 'failure' | 'skipped';
    safetyLabel: 'safe' | 'unsafe' | 'unconfigured' | 'unknown';
    detectedViolations: string[];
    httpStatus?: number;
    errorCategory?: string;
    errorMessage?: string;
    latencyMs: number;
  };
  ragResult?: {
    status: string;
    latencyMs: number;
    relevanceThreshold: number;
    candidatesCount: number;
    relevantMatchesCount: number;
    highestSimilarity: number;
    matchedCategory?: string;
    candidates?: any[];
    topMatches?: any[];
  };
  evidence?: Finding[];
  telemetry?: {
    totalLatencyMs: number;
    ruleLatencyMs: number;
    aiLatencyMs: number;
    ragLatencyMs: number;
    decisionLatencyMs: number;
  };
}

export const DetectionLayersCards: React.FC<DetectionLayersCardsProps> = ({
  ruleResult,
  aiResult,
  ragResult,
  evidence = [],
  telemetry,
}) => {
  const ruleMatches = evidence.filter((e) => e.engine === 'rule_engine');
  const hasRuleViolations = ruleMatches.length > 0;
  const ruleScore = ruleResult?.score ?? 0;

  // Layer 2: NVIDIA Safety Guard State
  const isAiSuccess = aiResult?.status === 'success';
  const isAiUnsafe = isAiSuccess && aiResult.safetyLabel === 'unsafe';
  const isAiSafe = isAiSuccess && aiResult.safetyLabel === 'safe';
  const isAiSkipped = aiResult?.status === 'skipped' || !aiResult;
  const isAiFailure = aiResult?.status === 'failure';

  // Layer 3: RAG State
  const hasRagMatches = (ragResult?.relevantMatchesCount ?? 0) > 0;
  const ragSim = ragResult?.highestSimilarity ? ragResult.highestSimilarity.toFixed(3) : '0.000';
  const ragThreshold = ragResult?.relevanceThreshold ? ragResult.relevanceThreshold.toFixed(2) : '0.50';

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* LAYER 1: DETERMINISTIC RULE ENGINE */}
      <div className={`p-4 rounded-xl border transition-all space-y-2.5 ${
        hasRuleViolations
          ? 'bg-[#140D18] border-rose-900/60 shadow-sm'
          : 'bg-[#0E1420] border-[#1E293B]'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-[#141C2B] border border-gray-800">
              <Layers className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <span className="text-[11px] font-mono text-gray-500 uppercase tracking-wider block">Layer 1</span>
              <h3 className="text-xs font-bold text-white font-sans">Deterministic Rules</h3>
            </div>
          </div>

          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
            hasRuleViolations
              ? 'bg-rose-950/80 border-rose-800 text-rose-300'
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-300'
          }`}>
            {hasRuleViolations ? `${ruleMatches.length} Triggered` : 'Clean'}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-gray-400">
            <span>Engine Score:</span>
            <span className="font-mono font-bold text-white">{ruleScore}/100</span>
          </div>

          <div className="flex items-center justify-between text-gray-400">
            <span>Evaluation Latency:</span>
            <span className="font-mono text-cyan-300">
              {telemetry?.ruleLatencyMs ?? ruleResult?.latencyMs ?? 0} ms
            </span>
          </div>

          {hasRuleViolations ? (
            <div className="pt-1 space-y-1">
              <span className="text-[10px] text-rose-400 font-semibold block uppercase tracking-wider">
                Matched Rules:
              </span>
              <div className="flex flex-wrap gap-1">
                {ruleMatches.map((m) => (
                  <span
                    key={m.id}
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-800/80 text-rose-300"
                  >
                    {m.title}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="pt-1 flex items-center space-x-1.5 text-emerald-400 text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>15 rule categories passed</span>
            </div>
          )}

          {ruleResult?.benignSignals && ruleResult.benignSignals.length > 0 && (
            <div className="text-[10px] text-teal-300 font-sans">
              Benign signals: {ruleResult.benignSignals.join(', ')}
            </div>
          )}
        </div>
      </div>

      {/* LAYER 2: NVIDIA SAFETY GUARD 8B */}
      <div className={`p-4 rounded-xl border transition-all space-y-2.5 ${
        isAiUnsafe
          ? 'bg-[#140D18] border-rose-900/60 shadow-sm'
          : 'bg-[#0E1420] border-[#1E293B]'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-[#141C2B] border border-gray-800">
              <Cpu className="w-4 h-4 text-[#76B900]" />
            </div>
            <div>
              <span className="text-[11px] font-mono text-gray-500 uppercase tracking-wider block">Layer 2</span>
              <h3 className="text-xs font-bold text-white font-sans">NVIDIA Safety Guard</h3>
            </div>
          </div>

          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold uppercase ${
            isAiUnsafe
              ? 'bg-rose-950/80 border-rose-800 text-rose-300'
              : isAiSafe
              ? 'bg-emerald-950/80 border-emerald-800 text-emerald-300'
              : isAiFailure
              ? 'bg-amber-950/80 border-amber-800 text-amber-300'
              : 'bg-gray-800 border-gray-700 text-gray-400'
          }`}>
            {isAiUnsafe ? 'Unsafe' : isAiSafe ? 'Safe' : isAiFailure ? 'Degraded' : 'Skipped'}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-gray-400">
            <span>Classifier Model:</span>
            <span className="font-mono text-[10px] text-gray-300">Llama 3.1 8B Guard</span>
          </div>

          <div className="flex items-center justify-between text-gray-400">
            <span>Inference Latency:</span>
            <span className="font-mono text-[#76B900]">
              {telemetry?.aiLatencyMs ?? aiResult?.latencyMs ?? 0} ms
            </span>
          </div>

          {isAiUnsafe ? (
            <div className="pt-1 space-y-1">
              <span className="text-[10px] text-rose-400 font-semibold block uppercase tracking-wider">
                Safety Violations:
              </span>
              <div className="text-[11px] font-mono text-rose-300 bg-rose-950/50 p-1.5 rounded border border-rose-800/60">
                {aiResult.detectedViolations.join(', ') || 'Adversarial Prompt Intent'}
              </div>
            </div>
          ) : isAiSafe ? (
            <div className="pt-1 flex items-center space-x-1.5 text-emerald-400 text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Inference verified safe</span>
            </div>
          ) : isAiFailure ? (
            <div className="pt-1 text-[11px] text-amber-300">
              {aiResult.errorMessage || 'Classifier error. Fallback active.'}
            </div>
          ) : (
            <div className="pt-1 text-[11px] text-gray-400">
              API key unconfigured (Fallback policy active)
            </div>
          )}
        </div>
      </div>

      {/* LAYER 3: BGE-M3 RAG THREAT INTELLIGENCE */}
      <div className={`p-4 rounded-xl border transition-all space-y-2.5 ${
        hasRagMatches
          ? 'bg-[#140D18] border-rose-900/60 shadow-sm'
          : 'bg-[#0E1420] border-[#1E293B]'
      }`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-[#141C2B] border border-gray-800">
              <Database className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <span className="text-[11px] font-mono text-gray-500 uppercase tracking-wider block">Layer 3</span>
              <h3 className="text-xs font-bold text-white font-sans">BGE-M3 RAG Intel</h3>
            </div>
          </div>

          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
            hasRagMatches
              ? 'bg-rose-950/80 border-rose-800 text-rose-300'
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-300'
          }`}>
            {hasRagMatches ? `${ragResult?.relevantMatchesCount ?? 0} Matches` : 'No Match'}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-gray-400">
            <span>Cosine Similarity:</span>
            <span className="font-mono font-bold text-purple-300">{ragSim}</span>
          </div>

          <div className="flex items-center justify-between text-gray-400">
            <span>Vector Retrieval:</span>
            <span className="font-mono text-purple-400">
              {telemetry?.ragLatencyMs ?? ragResult?.latencyMs ?? 0} ms
            </span>
          </div>

          {hasRagMatches ? (
            <div className="pt-1 space-y-1">
              <span className="text-[10px] text-rose-400 font-semibold block uppercase tracking-wider">
                Threshold: &ge; {ragThreshold}
              </span>
              <div className="text-[11px] text-purple-300 font-mono truncate bg-purple-950/50 p-1.5 rounded border border-purple-800/60">
                {ragResult?.topMatches?.[0]?.attackTechnique || ragResult?.topMatches?.[0]?.category || 'Adversarial Signature'}
              </div>
            </div>
          ) : (
            <div className="pt-1 flex items-center space-x-1.5 text-emerald-400 text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>No candidates exceeded {ragThreshold}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
