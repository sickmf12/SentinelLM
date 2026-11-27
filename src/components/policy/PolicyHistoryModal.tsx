import React from 'react';
import {
  X,
  History,
  CheckCircle2,
  Clock,
  Shield,
  ArrowRight,
  FileCode,
} from 'lucide-react';

interface PolicyRevision {
  id: string;
  version: string;
  timestamp: string;
  author: string;
  summary: string;
  changes: string[];
  blockThreshold: number;
  reviewThreshold: number;
  aiFallback: string;
  status: 'active' | 'archived';
}

interface PolicyHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVersion?: string;
}

const SAMPLE_REVISIONS: PolicyRevision[] = [
  {
    id: 'rev-20261127-04',
    version: 'v2.4.1 (Current)',
    timestamp: '2026-11-27 16:42 UTC',
    author: 'sec-admin-lead (Management API)',
    summary: 'Synchronized production decision thresholds and fine-tuned sub-additive attenuation.',
    changes: [
      'Validated blockThreshold at 70 and reviewThreshold at 35.',
      'Active fallback policy confirmed: conservative_review.',
      'Refined academic research dampening factor to 0.30 max score 26.',
    ],
    blockThreshold: 70,
    reviewThreshold: 35,
    aiFallback: 'conservative_review',
    status: 'active',
  },
  {
    id: 'rev-20261125-02',
    version: 'v2.4.0',
    timestamp: '2026-11-25 11:15 UTC',
    author: 'sec-infra-automated',
    summary: 'Hardened zero-width and homoglyph recursive unpacking rules.',
    changes: [
      'Added recursive base64 depth inspection (depth=1).',
      'Enabled Cyrillic and Greek homoglyph transliteration table.',
      'Added privilege escalation and unauthorized action category.',
    ],
    blockThreshold: 70,
    reviewThreshold: 35,
    aiFallback: 'conservative_review',
    status: 'archived',
  },
  {
    id: 'rev-20261118-01',
    version: 'v2.3.2',
    timestamp: '2026-11-18 09:30 UTC',
    author: 'sec-admin-lead',
    summary: 'Integrated NVIDIA Nemotron Safety Guard 8B into Tri-Layer Arbitration.',
    changes: [
      'Added degraded fallback action for NVIDIA NIM timeout or 429 rate limit.',
      'Calibrated RAG threat intelligence cosine similarity threshold to 0.50.',
    ],
    blockThreshold: 75,
    reviewThreshold: 40,
    aiFallback: 'conservative_review',
    status: 'archived',
  },
];

export const PolicyHistoryModal: React.FC<PolicyHistoryModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-2xl bg-[#0E1420] border border-[#1E293B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-4 px-6 border-b border-[#1E293B] flex items-center justify-between bg-[#111928]">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/20">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-wide">
                Security Policy Audit & Revision History
              </h3>
              <p className="text-[11px] text-gray-400">
                Immutable record of policy threshold modifications, rule updates, and operator changes.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body / Timeline */}
        <div className="p-6 overflow-y-auto space-y-4">
          {SAMPLE_REVISIONS.map((rev, index) => (
            <div
              key={rev.id}
              className={`p-4 rounded-xl border transition ${
                rev.status === 'active'
                  ? 'bg-[#111928] border-[#2DD4BF]/40 shadow-sm shadow-[#2DD4BF]/5'
                  : 'bg-[#0B101B] border-[#1E293B] opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-xs font-bold text-white">
                    {rev.version}
                  </span>
                  {rev.status === 'active' && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      CURRENT PRODUCTION
                    </span>
                  )}
                </div>
                <div className="flex items-center space-x-1.5 text-[11px] text-gray-400 font-mono">
                  <Clock className="w-3.5 h-3.5 text-gray-500" />
                  <span>{rev.timestamp}</span>
                </div>
              </div>

              <p className="text-xs text-gray-300 font-medium mb-3">
                {rev.summary}
              </p>

              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#080C14] border border-[#1E293B] text-[11px] mb-3">
                <div>
                  <span className="text-gray-500 block text-[10px]">Block Threshold</span>
                  <span className="font-mono font-bold text-rose-400">&ge; {rev.blockThreshold}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10px]">Review Threshold</span>
                  <span className="font-mono font-bold text-amber-400">&ge; {rev.reviewThreshold}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10px]">Fallback Mode</span>
                  <span className="font-mono text-cyan-400 truncate block">{rev.aiFallback}</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">
                  Change Log
                </span>
                <ul className="space-y-1 text-[11px] text-gray-400">
                  {rev.changes.map((change, cIdx) => (
                    <li key={cIdx} className="flex items-start space-x-2">
                      <span className="text-[#2DD4BF] mt-0.5">•</span>
                      <span>{change}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 pt-2 border-t border-[#1E293B] flex items-center justify-between text-[10px] text-gray-500">
                <span>Committed by: <strong className="text-gray-300 font-mono">{rev.author}</strong></span>
                <span className="font-mono">ID: {rev.id}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Modal Footer */}
        <div className="p-4 px-6 border-t border-[#1E293B] bg-[#111928] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-gray-700 text-white text-xs font-semibold transition"
          >
            Close History
          </button>
        </div>
      </div>
    </div>
  );
};
