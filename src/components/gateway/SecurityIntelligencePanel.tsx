import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Cpu,
  Layers,
  Activity,
  FileCheck2,
  Lock,
} from 'lucide-react';
import { CircularRiskGauge } from '../scanner/CircularRiskGauge';

export interface GatewayVerdictData {
  status: 'ALLOWED' | 'BLOCKED' | 'REVIEW' | 'UNAUTHORIZED' | 'ERROR';
  statusCode?: number;
  riskScore?: number;
  gatewayLatencyMs?: number;
  totalLatencyMs?: number;
  upstreamLatencyMs?: number;
  primaryCategory?: string;
  detectedCategories?: string[];
  explanation?: string;
  securityMode?: string;
  ragBackend?: string;
  ragMatches?: number;
  ragHighestSimilarity?: number;
  responseSafety?: string;
  evidenceCount?: number;
}

interface SecurityIntelligencePanelProps {
  verdict: GatewayVerdictData | null;
  loading: boolean;
}

export const SecurityIntelligencePanel: React.FC<SecurityIntelligencePanelProps> = ({
  verdict,
  loading,
}) => {
  if (loading) {
    return (
      <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-5 flex flex-col items-center justify-center text-center space-y-3 min-h-[220px]">
        <div className="w-9 h-9 border-2 border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-gray-200">Evaluating Security Ingress</p>
          <p className="text-[11px] text-gray-400 font-mono">
            Running 15-Category Deterministic Rules + Safety Guard + BGE-M3 RAG...
          </p>
        </div>
      </div>
    );
  }

  if (!verdict) {
    return (
      <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-5 flex flex-col items-center justify-center text-center space-y-2 min-h-[220px]">
        <div className="w-10 h-10 rounded-full bg-[#111928] border border-gray-800 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5 text-gray-400" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-gray-300">Security Intelligence Standby</p>
          <p className="text-[11px] text-gray-400 max-w-xs leading-relaxed">
            Dispatch a prompt to inspect real-time deterministic matching, NVIDIA Safety Guard 8B, and BGE-M3 threat telemetry.
          </p>
        </div>
      </div>
    );
  }

  const isBlocked = verdict.status === 'BLOCKED';
  const isUnauthorized = verdict.status === 'UNAUTHORIZED';
  const isReview = verdict.status === 'REVIEW';
  const isAllowed = verdict.status === 'ALLOWED';

  const riskScore = verdict.riskScore ?? (isBlocked ? 90 : 0);

  const cardBorder = isBlocked
    ? 'border-rose-800/80 bg-rose-950/20'
    : isUnauthorized
    ? 'border-amber-800/80 bg-amber-950/20'
    : isReview
    ? 'border-amber-800/80 bg-amber-950/20'
    : 'border-emerald-800/80 bg-emerald-950/20';

  const titleColor = isBlocked
    ? 'text-rose-400'
    : isUnauthorized || isReview
    ? 'text-amber-400'
    : 'text-emerald-400';

  const isFullAiMode = verdict.securityMode === 'full_ai_and_rules';

  return (
    <div className={`rounded-xl border ${cardBorder} p-4 space-y-3.5 transition-all`}>
      {/* Top Verdict Row */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-800/80">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-[#080C14]/90 border border-gray-800 shrink-0">
            {isBlocked ? (
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            ) : isUnauthorized ? (
              <Lock className="w-6 h-6 text-amber-400" />
            ) : isReview ? (
              <AlertTriangle className="w-6 h-6 text-amber-400" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            )}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className={`text-sm font-extrabold uppercase tracking-wide ${titleColor}`}>
                {isBlocked
                  ? 'HTTP 403 FORBIDDEN — BLOCKED'
                  : isUnauthorized
                  ? 'HTTP 401 UNAUTHORIZED'
                  : isReview
                  ? 'HTTP 200 — REVIEW ADVISORY'
                  : 'HTTP 200 OK — ALLOWED'}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 text-gray-300 border border-gray-800">
                {verdict.primaryCategory || (isBlocked ? 'THREAT_INTERCEPTED' : 'CLEAN_PROMPT')}
              </span>
            </div>
            <p className="text-xs text-gray-300 mt-0.5 max-w-md line-clamp-2">
              {verdict.explanation ||
                (isBlocked
                  ? 'Adversarial instruction or security policy violation intercepted by gateway.'
                  : 'Input verified clean. Request forwarded to upstream generation model.')}
            </p>
          </div>
        </div>

        {/* Circular Risk Score Gauge */}
        <div className="shrink-0 bg-[#080C14]/70 px-3 py-1.5 rounded-lg border border-gray-800 flex items-center space-x-3">
          <CircularRiskGauge score={riskScore} size={64} strokeWidth={6} />
          <div className="text-left font-mono">
            <span className="text-[9px] text-gray-400 uppercase block">Risk Score</span>
            <span
              className={`text-xs font-bold ${
                isBlocked ? 'text-rose-400' : isReview ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {isBlocked ? 'HIGH' : isReview ? 'ELEVATED' : 'MINIMAL'}
            </span>
          </div>
        </div>
      </div>

      {/* Tri-Layer Security Guardrail Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {/* Layer 1: Deterministic Engine */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-400 uppercase">Deterministic Rules</span>
            <span className="font-mono text-[10px] text-cyan-300">15 Rules</span>
          </div>
          <div className="font-mono text-xs font-bold text-white flex items-center space-x-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isBlocked ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            <span>{isBlocked ? `${verdict.evidenceCount ?? 1} Rule Triggered` : 'Zero Violations'}</span>
          </div>
        </div>

        {/* Layer 2: NVIDIA Safety Guard 8B */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-400 uppercase">Safety Guard 8B</span>
            <span
              className={`font-mono text-[9px] px-1 py-0.2 rounded font-bold ${
                isFullAiMode ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'
              }`}
            >
              {isFullAiMode ? 'ONLINE' : 'FALLBACK'}
            </span>
          </div>
          <div className="font-mono text-xs font-bold text-white truncate">
            {verdict.responseSafety ? `Response: ${verdict.responseSafety}` : isBlocked ? 'Input Unsafe' : 'Input Safe'}
          </div>
        </div>

        {/* Layer 3: RAG Threat Intel */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-400 uppercase">RAG Threat Intel</span>
            <span className="font-mono text-[10px] text-cyan-300">BGE-M3</span>
          </div>
          <div className="font-mono text-xs font-bold text-white">
            {verdict.ragMatches !== undefined
              ? `${verdict.ragMatches} Matches (${((verdict.ragHighestSimilarity ?? 0) * 100).toFixed(0)}%)`
              : '0 Matches'}
          </div>
        </div>
      </div>

      {/* Latency Breakdown Bar */}
      <div className="px-3 py-1.5 rounded-lg bg-[#080C14]/60 border border-gray-800/60 flex items-center justify-between text-[11px] font-mono text-gray-400">
        <div className="flex items-center space-x-1.5">
          <Clock className="w-3.5 h-3.5 text-[#2DD4BF]" />
          <span>Gateway Security Overhead:</span>
          <span className="text-[#14F195] font-bold">
            {verdict.gatewayLatencyMs !== undefined ? `${verdict.gatewayLatencyMs} ms` : '—'}
          </span>
        </div>

        {verdict.totalLatencyMs !== undefined && (
          <div className="flex items-center space-x-1">
            <span>Total Round-Trip:</span>
            <span className="text-white font-bold">{verdict.totalLatencyMs} ms</span>
          </div>
        )}
      </div>
    </div>
  );
};
