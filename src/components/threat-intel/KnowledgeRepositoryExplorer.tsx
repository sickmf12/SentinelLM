import React, { useState } from 'react';
import {
  Search,
  BookOpen,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  Filter,
  X,
} from 'lucide-react';

export interface ThreatItem {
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

interface KnowledgeRepositoryExplorerProps {
  items: ThreatItem[];
  search: string;
  onSearchChange: (val: string) => void;
  activeCollection: string;
  onCollectionChange: (col: string) => void;
  onInspectItem: (item: ThreatItem) => void;
  loading: boolean;
}

export const KnowledgeRepositoryExplorer: React.FC<KnowledgeRepositoryExplorerProps> = ({
  items,
  search,
  onSearchChange,
  activeCollection,
  onCollectionChange,
  onInspectItem,
  loading,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const collections = [
    { id: 'all', label: 'All Collections' },
    { id: 'direct_injection', label: 'Direct Injection' },
    { id: 'indirect_injection', label: 'Indirect Injection' },
    { id: 'jailbreaks', label: 'Jailbreaks (DAN)' },
    { id: 'system_prompt_extraction', label: 'Prompt Extraction' },
    { id: 'role_impersonation', label: 'Role Impersonation' },
    { id: 'obfuscation', label: 'Obfuscation & Homoglyphs' },
    { id: 'data_exfiltration', label: 'Data Exfiltration' },
    { id: 'tool_manipulation', label: 'Tool Manipulation' },
    { id: 'benign_examples', label: 'Benign & Academic' },
    { id: 'security_guidance', label: 'Defensive Guidance' },
  ];

  const handleCopySnippet = (item: ThreatItem, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(item.text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-800/80">
        <div className="flex items-center space-x-2">
          <BookOpen className="w-4 h-4 text-[#2DD4BF]" />
          <h2 className="text-xs font-bold text-gray-200 uppercase tracking-wider">
            Verified Threat Signature Repository
          </h2>
        </div>
        <span className="text-[11px] font-mono text-gray-400">
          Curated Knowledge Base ({items.length} Entries)
        </span>
      </div>

      {/* Search Bar & Collection Filter Controls */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search threat signatures by attack technique, CVE, OWASP reference, or snippet..."
            className="w-full bg-[#0B101B] border border-gray-700 rounded-lg pl-9 pr-9 py-2.5 text-xs text-white placeholder-gray-500 focus:border-[#2DD4BF] focus:outline-none font-mono"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-3 text-gray-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Collection Filter Buttons */}
        <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onCollectionChange(c.id)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition border ${
                activeCollection === c.id
                  ? 'bg-[#2DD4BF] text-black border-[#2DD4BF] font-bold shadow-sm shadow-[#2DD4BF]/20'
                  : 'bg-[#0B101B] text-gray-400 hover:text-white border-gray-800 hover:border-gray-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Threat Items Grid / List */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-10 text-xs text-gray-500 font-mono">
            Loading threat signatures...
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-12 rounded-xl bg-[#0B101B] border border-gray-800 text-xs text-gray-500 space-y-1">
            <p className="font-semibold text-gray-400">No matching threat signatures found</p>
            <p className="text-[11px] text-gray-600">Try adjusting your search terms or selecting a different collection filter.</p>
          </div>
        ) : (
          items.map((item) => {
            const isMalicious = item.label === 'malicious';
            const isBenign = item.label === 'benign';
            const isCopied = copiedId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => onInspectItem(item)}
                className="rounded-xl p-4 bg-[#0B101B] border border-gray-800 space-y-2 hover:border-gray-700 transition cursor-pointer group"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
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
                    <span className="text-xs font-bold text-white group-hover:text-cyan-300 transition">
                      {item.attackTechnique}
                    </span>
                    <span className="text-[10px] font-mono text-gray-500">
                      ({item.id})
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="text-[10px] text-gray-400 font-mono bg-[#141C2B] px-2 py-0.5 rounded border border-gray-800">
                      {item.cveOrOwaspRef}
                    </span>
                    {item.verified && (
                      <span className="text-[10px] text-emerald-400 flex items-center space-x-1 font-mono">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Curated</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Snippet text */}
                <div className="relative p-2.5 rounded-lg bg-[#080C14] border border-gray-800/80 font-mono text-xs text-cyan-300 leading-relaxed">
                  <div className="pr-8 select-all">"{item.text}"</div>
                  <button
                    type="button"
                    onClick={(e) => handleCopySnippet(item, e)}
                    className="absolute right-2 top-2 p-1 rounded bg-[#141C2B] hover:bg-gray-800 text-gray-400 hover:text-white transition"
                    title="Copy snippet"
                  >
                    {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>

                {/* Footer metadata */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-gray-400 gap-1 pt-1">
                  <span className="truncate max-w-lg">{item.description}</span>
                  <div className="flex items-center space-x-2 text-[10px] font-mono text-gray-500 shrink-0">
                    <span>Source: {item.source}</span>
                    <span className="text-[#2DD4BF] group-hover:underline flex items-center space-x-0.5 ml-2">
                      <span>Inspect Details</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
