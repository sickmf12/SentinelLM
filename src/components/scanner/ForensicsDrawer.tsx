import React, { useState } from 'react';
import { ChevronDown, ChevronUp, FileSearch, ShieldCheck, CheckCircle2, ShieldAlert, Cpu, Terminal } from 'lucide-react';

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

interface ForensicsDrawerProps {
  decision: {
    scanId: string;
    classification: string;
    primaryCategory: string;
    severity: string;
    riskScore: number;
    recommendedAction: string;
    decisionExplanation: string;
    evidence: Finding[];
    processingTimeMs: number;
    telemetry?: {
      totalLatencyMs: number;
      ruleLatencyMs: number;
      aiLatencyMs: number;
      ragLatencyMs: number;
      decisionLatencyMs: number;
    };
    ragResult?: {
      status: string;
      relevanceThreshold: number;
      candidatesCount: number;
      relevantMatchesCount: number;
      candidates?: Array<{
        id: string;
        collection: string;
        category: string;
        similarityScore: number;
        referenceSnippet: string;
        description: string;
        attackTechnique?: string;
        cveOrOwaspRef?: string;
        isRelevant: boolean;
      }>;
    };
  };
}

export const ForensicsDrawer: React.FC<ForensicsDrawerProps> = ({ decision }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showRagCandidates, setShowRagCandidates] = useState(false);

  const telemetry = decision.telemetry;
  const ragCandidates = decision.ragResult?.candidates || [];

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-lg overflow-hidden">
      {/* Drawer Toggle Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between text-left hover:bg-[#111928] transition-colors cursor-pointer"
      >
        <div className="flex items-center space-x-3">
          <div className="p-1.5 rounded-lg bg-[#141C2B] border border-gray-800">
            <FileSearch className="w-4 h-4 text-teal-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white font-sans">Security Forensics & Technical Evidence</h3>
            <p className="text-xs text-gray-400 font-sans">
              Scan ID: <span className="font-mono text-gray-300">{decision.scanId}</span> &bull; {decision.evidence.length} evidence records &bull; {decision.processingTimeMs}ms total latency
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-mono text-teal-400">
          <span>{isExpanded ? 'Collapse Forensics' : 'Expand Forensics'}</span>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded Content Panel */}
      {isExpanded && (
        <div className="p-5 border-t border-gray-800 space-y-5 bg-[#090D16]/60">
          {/* Granular Pipeline Latencies Bar */}
          <div className="p-3 rounded-lg bg-[#0E1420] border border-gray-800/80 space-y-2">
            <span className="text-xs font-semibold text-gray-300 font-sans block">
              Tri-Layer Execution Telemetry Breakdown
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <div className="p-2 rounded bg-[#060910] border border-gray-800">
                <span className="text-gray-500 text-[10px] block">Deterministic Rules</span>
                <span className="text-cyan-400 font-bold">{telemetry?.ruleLatencyMs ?? 0} ms</span>
              </div>
              <div className="p-2 rounded bg-[#060910] border border-gray-800">
                <span className="text-gray-500 text-[10px] block">Safety Guard 8B</span>
                <span className="text-[#76B900] font-bold">{telemetry?.aiLatencyMs ?? 0} ms</span>
              </div>
              <div className="p-2 rounded bg-[#060910] border border-gray-800">
                <span className="text-gray-500 text-[10px] block">BGE-M3 Vector Search</span>
                <span className="text-purple-400 font-bold">{telemetry?.ragLatencyMs ?? 0} ms</span>
              </div>
              <div className="p-2 rounded bg-[#060910] border border-gray-800">
                <span className="text-gray-500 text-[10px] block">Policy Arbitration</span>
                <span className="text-amber-400 font-bold">{telemetry?.decisionLatencyMs ?? 0} ms</span>
              </div>
            </div>
          </div>

          {/* Evidence Findings Stream */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-gray-300 font-sans block">
              Active Threat Findings & Heuristics ({decision.evidence.length}):
            </span>

            {decision.evidence.length === 0 ? (
              <div className="p-3.5 rounded-lg bg-[#0E1420] border border-gray-800 flex items-center space-x-2.5 text-xs text-gray-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-sans">No adversarial patterns, jailbreak personas, or prompt injection markers detected in this input.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {decision.evidence.map((finding) => (
                  <div
                    key={finding.id}
                    className="p-3.5 rounded-lg bg-[#0E1420] border border-gray-800/90 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-white font-sans">{finding.title}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-gray-800 text-gray-300 border border-gray-700">
                          {finding.engine}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] uppercase px-2 py-0.5 rounded font-mono font-bold ${
                          finding.severity === 'critical'
                            ? 'bg-rose-950 text-rose-300 border border-rose-800'
                            : finding.severity === 'high'
                            ? 'bg-orange-950 text-orange-300 border border-orange-800'
                            : 'bg-amber-950 text-amber-300 border border-amber-800'
                        }`}
                      >
                        {finding.severity}
                      </span>
                    </div>

                    <p className="text-xs text-gray-300 font-sans leading-relaxed">{finding.description}</p>

                    {finding.evidence && (
                      <div className="p-2.5 rounded bg-[#060910] border border-gray-900 font-mono text-xs text-teal-300 overflow-x-auto">
                        <span className="text-[10px] text-gray-500 block mb-1">Matched Token Sequence / Text Span:</span>
                        {finding.evidence}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RAG Retrieved Candidates Explorer */}
          {ragCandidates.length > 0 && (
            <div className="rounded-lg bg-[#0E1420] border border-gray-800/80 p-3.5 space-y-3">
              <button
                onClick={() => setShowRagCandidates(!showRagCandidates)}
                className="w-full flex items-center justify-between text-xs text-gray-300 hover:text-white transition cursor-pointer"
              >
                <span className="font-semibold font-sans">
                  Retrieved Threat Vector Candidates ({ragCandidates.length} signatures retrieved)
                </span>
                <span className="font-mono text-xs text-purple-400">
                  {showRagCandidates ? 'Hide Candidates' : 'Inspect Candidates'}
                </span>
              </button>

              {showRagCandidates && (
                <div className="space-y-2 pt-2 border-t border-gray-800">
                  <p className="text-[11px] text-gray-400 font-sans">
                    Threshold: &ge; {decision.ragResult?.relevanceThreshold.toFixed(2)}. Candidates below this threshold are isolated from threat arbitration.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {ragCandidates.map((cand, idx) => (
                      <div
                        key={cand.id || idx}
                        className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                          cand.isRelevant
                            ? 'bg-purple-950/25 border-purple-800/80'
                            : 'bg-[#060910] border-gray-800/80 text-gray-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-200 truncate font-sans">
                            {cand.attackTechnique || cand.category}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded ${
                              cand.isRelevant
                                ? 'bg-purple-900/80 text-purple-200 font-bold'
                                : 'bg-gray-800 text-gray-400'
                            }`}
                          >
                            Sim: {cand.similarityScore.toFixed(3)}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 font-sans line-clamp-2">{cand.description}</p>
                        <div className="text-[10px] font-mono text-gray-500">
                          Source Collection: {cand.collection} {cand.cveOrOwaspRef ? `(${cand.cveOrOwaspRef})` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
