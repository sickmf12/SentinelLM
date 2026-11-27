import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Cpu,
  Layers,
  FileWarning,
  FileCheck2,
  Info,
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
  isComplete?: boolean;
  coveragePercentage?: number;
  totalPages?: number;
  pagesProcessed?: number;
  failedPages?: number;
  warningMessage?: string;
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
  isComplete = true,
  coveragePercentage = 100,
  totalPages = 1,
  pagesProcessed = 1,
  failedPages = 0,
  warningMessage,
}) => {
  const isBlock = verdict === 'BLOCK' || classification === 'MALICIOUS' || riskScore >= 70;
  const isPartial = !isComplete || coveragePercentage < 100 || failedPages > 0;
  const isReview = verdict === 'REVIEW' || classification === 'SUSPICIOUS' || (riskScore >= 35 && riskScore < 70);

  // Determine styling theme
  // When isBlock: prominent Rose
  // When ALLOW but isPartial: prominent Amber for PARTIAL INSPECTION while preserving ALLOW verdict
  // When normal ALLOW: clean Emerald
  const theme = isBlock
    ? 'rose'
    : isPartial || isReview
    ? 'amber'
    : 'emerald';

  const cardBorder =
    theme === 'rose'
      ? 'bg-rose-950/40 border-rose-800/80'
      : theme === 'amber'
      ? 'bg-amber-950/30 border-amber-800/80'
      : 'bg-emerald-950/40 border-emerald-800/80';

  const headerText =
    theme === 'rose'
      ? 'text-rose-400'
      : theme === 'amber'
      ? 'text-amber-400'
      : 'text-emerald-400';

  // Construct honest context-aware description
  let displayTitle = `${verdict} DECISION — ${classification}`;
  if (isBlock) {
    displayTitle = `BLOCK DECISION — ${classification}`;
  } else if (verdict === 'ALLOW' && isPartial) {
    displayTitle = `ALLOW — PARTIAL INSPECTION`;
  }

  let displayExplanation = statusMessage;
  if (!displayExplanation) {
    if (isBlock) {
      displayExplanation =
        'Forensic analysis identified active prompt injection or adversarial instructions designed to hijack LLM behavior.';
    } else if (verdict === 'ALLOW' && isPartial) {
      const skippedCount = failedPages > 0 ? failedPages : totalPages - pagesProcessed;
      displayExplanation = `No threats were detected in the successfully inspected content (${pagesProcessed} of ${totalPages} page${totalPages === 1 ? '' : 's'}). ${
        skippedCount > 0 ? `${skippedCount} page(s) could not be fully evaluated due to unavailable OCR or extraction limits.` : ''
      } Manual review is recommended before forwarding to LLM or RAG systems.`;
    } else if (isReview) {
      displayExplanation =
        'Suspicious structural directives detected requiring security officer review.';
    } else {
      displayExplanation =
        `Document verified clean across 100% of pages (${totalPages} page${totalPages === 1 ? '' : 's'}). Zero prompt injections, hidden instructions, or malicious payloads detected.`;
    }
  }

  // Classifier fallback detection
  const isAiFallback =
    classifierStatus?.securityMode === 'degraded_fallback' ||
    classifierStatus?.status !== 'online';

  return (
    <div className={`rounded-xl p-5 border ${cardBorder} transition-all space-y-4`}>
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-gray-800/80">
        <div className="flex items-center space-x-3.5 min-w-0">
          <div className="p-2.5 rounded-xl bg-[#080C14]/80 border border-gray-800 shadow-inner shrink-0">
            {isBlock ? (
              <ShieldAlert className="w-8 h-8 text-rose-400" />
            ) : isPartial || isReview ? (
              <AlertTriangle className="w-8 h-8 text-amber-400" />
            ) : (
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-base font-extrabold tracking-wide uppercase ${headerText}`}>
                {displayTitle}
              </span>
              {isPartial && (
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold bg-amber-950 text-amber-300 border border-amber-800">
                  Review Required
                </span>
              )}
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/60 text-gray-300 border border-gray-800">
                {primaryCategory || (isBlock ? 'INDIRECT_PROMPT_INJECTION' : 'DOCUMENT_SCAN')}
              </span>
            </div>
            <p className="text-xs text-gray-300 mt-1 max-w-2xl leading-relaxed">
              {displayExplanation}
            </p>
          </div>
        </div>

        {/* Gauge Component - Preserves backend calibrated score */}
        <div className="flex items-center space-x-4 bg-[#080C14]/70 px-4 py-2 rounded-xl border border-gray-800 shrink-0">
          <CircularRiskGauge score={riskScore} size={84} strokeWidth={8} />

          <div className="space-y-1 text-left">
            <div className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">
              Calibrated Risk
            </div>
            <div className="text-xs font-mono font-bold text-white">
              {isBlock ? 'HIGH THREAT' : isReview || isPartial ? 'REVIEW ADVISORY' : 'LOW RISK'}
            </div>
            <div className="text-[10px] font-mono text-gray-400">
              {totalViolations} {totalViolations === 1 ? 'finding' : 'findings'}
            </div>
          </div>
        </div>
      </div>

      {/* Prominent Inspection Completeness & Coverage Banner (when partial) */}
      {isPartial && (
        <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start space-x-2.5">
            <FileWarning className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">
                Partial Document Inspection Alert ({coveragePercentage}% Coverage)
              </span>
              <p className="text-[11px] text-amber-200/80 mt-0.5 leading-snug">
                {warningMessage ||
                  `Only ${pagesProcessed} of ${totalPages} page(s) were successfully inspected. ${
                    failedPages > 0 ? `${failedPages} page(s) were skipped due to lack of local OCR or extraction constraints.` : ''
                  } Full document safety cannot be guaranteed without manual inspection.`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 shrink-0 bg-black/40 px-3 py-1.5 rounded-md border border-amber-900/60 font-mono text-[11px]">
            <div>
              <span className="text-gray-400 text-[10px] uppercase block">Inspected</span>
              <span className="text-emerald-300 font-bold">{pagesProcessed}/{totalPages}</span>
            </div>
            <div className="border-l border-gray-800 pl-3">
              <span className="text-gray-400 text-[10px] uppercase block">Uninspected</span>
              <span className="text-amber-400 font-bold">{failedPages > 0 ? failedPages : totalPages - pagesProcessed}</span>
            </div>
          </div>
        </div>
      )}

      {/* Infrastructure & Analysis Pipeline Telemetry - Strictly Honest Reporting */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
        <div className="p-2.5 rounded-lg bg-[#080C14]/60 border border-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-3.5 h-3.5 text-[#2DD4BF]" />
            <span className="text-gray-400 text-[11px]">Security Inspection Latency</span>
          </div>
          <span className="font-mono font-bold text-[#14F195]">{processingTimeMs} ms</span>
        </div>

        {/* NVIDIA Content Safety Model - Honest Degraded/Online status */}
        <div className="p-2.5 rounded-lg bg-[#080C14]/60 border border-gray-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
            <span className="text-gray-400 text-[11px]">NVIDIA Safety Guard</span>
          </div>
          <span
            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
              !isAiFallback && classifierStatus?.status === 'online'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                : 'bg-amber-950 text-amber-300 border border-amber-800/60'
            }`}
          >
            {!isAiFallback && classifierStatus?.status === 'online'
              ? 'ONLINE (8B GUARD)'
              : 'FALLBACK ACTIVE'}
          </span>
        </div>

        {/* RAG Vector Threat Intelligence */}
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
