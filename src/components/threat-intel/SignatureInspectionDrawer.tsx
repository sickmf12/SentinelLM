import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  Code,
  ExternalLink,
  Layers,
} from 'lucide-react';

interface ThreatItem {
  id: string;
  collection: string;
  label: 'malicious' | 'benign' | 'guidance';
  text: string;
  category: string;
  description: string;
  attackTechnique: string;
  cveOrOwaspRef: string;
  source: string;
  verified: boolean;
  similarityScore?: number;
}

interface SignatureInspectionDrawerProps {
  item: ThreatItem | null;
  onClose: () => void;
}

export const SignatureInspectionDrawer: React.FC<SignatureInspectionDrawerProps> = ({
  item,
  onClose,
}) => {
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'json'>('details');

  if (!item) return null;

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(item.text);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(item, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const isMalicious = item.label === 'malicious';
  const isBenign = item.label === 'benign';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl rounded-2xl bg-[#0E1420] border border-gray-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-gray-800 flex items-center justify-between bg-[#0B101B]">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
              <BookOpen className="w-4 h-4 text-[#2DD4BF]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold text-white">{item.id}</span>
                <span
                  className={`text-[9px] font-mono px-2 py-0.5 rounded font-bold uppercase border ${
                    isMalicious
                      ? 'bg-rose-950 text-rose-300 border-rose-800'
                      : isBenign
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                      : 'bg-blue-950 text-blue-300 border-blue-800'
                  }`}
                >
                  {item.label}
                </span>
              </div>
              <p className="text-xs text-gray-400 font-sans">{item.attackTechnique}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="px-5 py-2 bg-[#0B101B]/50 border-b border-gray-800 flex items-center space-x-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'details'
                ? 'bg-[#2DD4BF] text-black font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Threat Intelligence Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'json'
                ? 'bg-[#2DD4BF] text-black font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Raw Knowledge Entry JSON
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
          {activeTab === 'details' ? (
            <>
              {/* Reference Snippet */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-gray-400 font-mono text-[11px]">
                  <span>Adversarial Attack Text / Pattern:</span>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className="flex items-center space-x-1 text-[#2DD4BF] hover:underline"
                  >
                    {copiedSnippet ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSnippet ? 'Copied' : 'Copy Snippet'}</span>
                  </button>
                </div>
                <div className="p-3.5 rounded-lg bg-[#080C14] border border-gray-800 font-mono text-xs text-cyan-300 leading-relaxed whitespace-pre-wrap select-all">
                  "{item.text}"
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
                  Threat Description & Behavioral Mechanism
                </span>
                <p className="text-gray-200 leading-relaxed text-xs p-3 rounded-lg bg-[#0B101B] border border-gray-800/80">
                  {item.description}
                </p>
              </div>

              {/* Metadata Attributes Grid */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-400 block">Collection</span>
                  <span className="font-mono font-bold text-white">{item.collection}</span>
                </div>

                <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-400 block">Taxonomy / Reference</span>
                  <span className="font-mono font-bold text-cyan-300">{item.cveOrOwaspRef}</span>
                </div>

                <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-400 block">Provenance Source</span>
                  <span className="font-mono text-gray-200 truncate block">{item.source}</span>
                </div>

                <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-0.5">
                  <span className="text-[10px] font-mono uppercase text-gray-400 block">Vector Curated</span>
                  <span className="font-mono font-bold text-emerald-400">Verified & Signed</span>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="flex items-center space-x-1 text-xs text-[#2DD4BF] hover:underline"
                >
                  {copiedJson ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-[#080C14] border border-gray-800 font-mono text-xs text-cyan-300 overflow-x-auto">
                {JSON.stringify(item, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#0B101B] border-t border-gray-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#141C2B] hover:bg-gray-800 border border-gray-700 text-xs text-white font-medium transition"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};
