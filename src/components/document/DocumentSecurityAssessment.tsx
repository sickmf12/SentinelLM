import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Cpu,
  Layers,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { CircularRiskGauge } from '../scanner/CircularRiskGauge';

interface DocumentSecurityAssessmentProps {
  verdict: 'ALLOW' | 'BLOCK' | 'REVIEW';
  classification: 'NORMAL' | 'SUSPICIOUS' | 'MALICIOUS';
  riskScore: number;
  statusMessage?: string;
  primaryCategory?: string;
  processingTimeMs: number;
  classifierStatus?: {
    contentSafetyModel?: string;
    status: 'online' | 'offline' | 'unconfigured';
    securityMode: 'full_ai_and_rules' | 'degraded_fallback';
    upstreamLightningSeparate?: boolean;
  };
  totalViolations?: number;
}

export const DocumentSecurityAssessment: React.FC<DocumentSecurityAssessmentProps> = ({
  verdict,
  classification,
  riskScore,
  statusMessage,
  primaryCategory,
  processingTimeMs,
  classifierStatus,
  totalViolations = 0,
}) => {
  const isBlock = verdict === 'BLOCK' || classification === 'MALICIOUS' || riskScore >= 70;
  const isReview = verdict === 'REVIEW' || classification === 'SUSPICIOUS' || (riskScore >= 35 && riskScore < 70);

  const verdictColor = isBlock ? '#F43F5E' : isReview ? '#F59E0B' : '#10B981';
  const verdictBg = isBlock
    ? 'bg-rose-950/40 border-rose-800/80'
    : isReview
    ? 'bg-amber-950/40 border-amber-800/80'
    : 'bg-emerald-950/40 border-emerald-800/80';

  const verdictText = isBlock ? 'text-rose-400' : isReview ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div className={`rounded-xl p-5 border ${verdictBg} transition-all space-y-4`}>
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-gray-800/80">
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-xl bg-[#080C14]/80 border border-gray-800 shadow-inner">
            {isBlock ? (
              <ShieldAlert className="w-8 h-8 text-rose-400" />
            ) : isReview ? (
              <AlertTriangle className="w-8 h-8 text-amber-400" />
            ) : (
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
            )}
          </div>

          <div>
            <div className="flex items-center space-x-2.5">
              <span className={`text-base font-extrabold tracking-wide uppercase ${verdictText}`}>
                {verdict} DECISION — {classification}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/60 text-gray-300 border border-gray-800">
                {primaryCategory || (isBlock ? 'INDIRECT_PROMPT_INJECTION' : 'CLEAN_VERIFIED')}
              </span>
            </div>
            <p className="text-xs text-gray-300 mt-0.5 max-w-xl">
              {statusMessage ||
                (isBlock
                  ? 'Forensic analysis identified active prompt injection or adversarial instructions designed to hijack LLM behavior.'
                  : isReview
                  ? 'Suspicious structural directives detected requiring security officer review.'
                  : 'Document verified clean. Zero prompt injections, hidden instructions, or malicious payloads detected.')}
            </p>
          </div>
        </div>

        {/* Gauge Component */}
        <div className="flex items-center space-x-4 bg-[#080C14]/70 px-4 py-2 rounded-xl border border-gray-800 shrink-0">
          <CircularRiskGauge score={riskScore} size={84} strokeWidth={8} />

          <div className="space-y-1 text-left">
            <div className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">
              Calibrated Risk
            </div>
            <div className="text-xs font-mono font-bold text-white">
              {isBlock ? 'HIGH THREAT' : isReview ? 'ELEVATED' : 'LOW RISK'}
            </div>
            <div className="text-[10px] font-mono text-gray-400">
              {totalViolations} {totalViolations === 1 ? 'finding' : 'findings'}
            </div>
          </div>
        </div>
      </div>

      {/* Infrastructure & Analysis Pipeline Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
        <div className="p-2.5 rounded-lg bg-[#080C14]/60 border border-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-3.5 h-3.5 text-[#2DD4BF]" />
            <span className="text-gray-400 text-[11px]">Security Inspection Latency</span>
          </div>
          <span className="font-mono font-bold text-[#14F195]">{processingTimeMs} ms</span>
        </div>

        <div className="p-2.5 rounded-lg bg-[#080C14]/60 border border-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
            <span className="text-gray-400 text-[11px]">NVIDIA Safety Guard 8B</span>
          </div>
          <span
            className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
              classifierStatus?.status === 'online'
                ? 'bg-emerald-950 text-emerald-300'
                : classifierStatus?.status === 'unconfigured'
                ? 'bg-gray-800 text-gray-300'
                : 'bg-amber-950 text-amber-300'
            }`}
          >
            {classifierStatus?.status === 'online'
              ? 'ONLINE'
              : classifierStatus?.status === 'unconfigured'
              ? 'UNCONFIGURED'
              : 'FALLBACK ACTIVE'}
          </span>
        </div>

        <div className="p-2.5 rounded-lg bg-[#080C14]/60 border border-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-gray-400 text-[11px]">RAG Vector Matching</span>
          </div>
          <span className="font-mono font-bold text-cyan-300 text-[11px]">Active (BGE-M3)</span>
        </div>
      </div>
    </div>
  );
};
