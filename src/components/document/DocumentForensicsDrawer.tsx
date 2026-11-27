import React, { useState } from 'react';
import {
  FileText,
  ShieldAlert,
  AlertTriangle,
  Info,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Terminal,
  Layers,
  HelpCircle,
  FileWarning,
} from 'lucide-react';

interface Finding {
  id?: string;
  title: string;
  severity: string;
  description: string;
  evidence?: string;
  engine?: string;
}

interface PageReport {
  pageNumber: number;
  extractedLength?: number;
  charCount?: number;
  preview: string;
  riskScore: number;
  status?: string;
  findings: Array<{ title: string; severity: string; description: string; evidence?: string }>;
}

interface DocumentForensicsDrawerProps {
  aggregatedFindings: Finding[];
  pages: PageReport[];
  extractedText: string;
  isComplete?: boolean;
  coveragePercentage?: number;
  totalPages?: number;
  pagesProcessed?: number;
  failedPages?: number;
  warningMessage?: string;
  className?: string;
}

export const DocumentForensicsDrawer: React.FC<DocumentForensicsDrawerProps> = ({
  aggregatedFindings,
  pages,
  extractedText,
  isComplete = true,
  coveragePercentage = 100,
  totalPages,
  pagesProcessed,
  failedPages,
  warningMessage,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<'findings' | 'pages' | 'text'>('findings');
  const [copiedText, setCopiedText] = useState(false);

  const isPartial = !isComplete || (coveragePercentage !== undefined && coveragePercentage < 100);
  const uninspectedCount = failedPages !== undefined ? failedPages : (totalPages && pagesProcessed ? totalPages - pagesProcessed : 0);

  const handleCopyText = () => {
    if (extractedText) {
      navigator.clipboard.writeText(extractedText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    }
  };

  const getSeverityBadge = (sev: string) => {
    const s = sev.toLowerCase();
    if (s === 'critical' || s === 'high') {
      return 'bg-rose-950 text-rose-300 border-rose-800';
    }
    if (s === 'medium') {
      return 'bg-amber-950 text-amber-300 border-amber-800';
    }
    return 'bg-blue-950 text-blue-300 border-blue-800';
  };

  return (
    <div className={`rounded-xl bg-[#0E1420] border border-gray-800 overflow-hidden space-y-4 p-4 ${className}`}>
      {/* Header & Navigation Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-800">
        <div className="flex items-center space-x-2">
          <Terminal className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-gray-200">Forensic Evidence & Threat Disclosures</h3>
        </div>

        <div className="flex items-center space-x-1.5 bg-[#0B101B] p-1 rounded-lg border border-gray-800 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('findings')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'findings'
                ? 'bg-[#2DD4BF] text-black font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Threat Violations ({aggregatedFindings.length})
          </button>
          {pages.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('pages')}
              className={`px-3 py-1 rounded-md transition ${
                activeTab === 'pages'
                  ? 'bg-[#2DD4BF] text-black font-bold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Page Audit ({pages.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className={`px-3 py-1 rounded-md transition ${
              activeTab === 'text'
                ? 'bg-[#2DD4BF] text-black font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Extracted Text Stream
          </button>
        </div>
      </div>

      {/* Honest OCR Capability & Coverage Notice */}
      <div className="p-3.5 rounded-lg bg-[#0B101B] border border-cyan-900/40 space-y-1.5">
        <div className="flex items-center space-x-2 text-cyan-300 text-xs font-bold">
          <Info className="w-4 h-4 shrink-0 text-[#2DD4BF]" />
          <span>Forensic OCR & Text Stream Extraction Protocol</span>
        </div>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          SentinelLM utilizes PyMuPDF high-speed literal stream extraction with a secondary <code className="text-cyan-300">pdf-parse</code> stream parser. Rasterized or scanned pages lacking an extractable digital text layer are marked as <span className="font-mono text-amber-300 bg-amber-950/60 px-1 py-0.5 rounded border border-amber-800/60">ocr_unavailable_scanned_page</span> and flagged for manual review rather than falsely asserted as clean.
        </p>
        {warningMessage && (
          <div className="mt-1 p-2 rounded bg-amber-950/40 border border-amber-800 text-[11px] text-amber-300 flex items-center space-x-2">
            <FileWarning className="w-3.5 h-3.5 shrink-0" />
            <span>{warningMessage}</span>
          </div>
        )}
      </div>

      {/* Tab: Threat Violations */}
      {activeTab === 'findings' && (
        <div className="space-y-2.5">
          {aggregatedFindings.length === 0 ? (
            <div className="p-6 rounded-lg bg-[#0B101B] border border-gray-800/80 text-center space-y-1.5 text-xs">
              {isPartial ? (
                <>
                  <p className="font-bold text-amber-400">Zero Threat Violations Detected in Inspected Pages</p>
                  <p className="text-[11px] text-gray-400 max-w-lg mx-auto">
                    No threats were found in the successfully parsed content. However, {uninspectedCount > 0 ? `${uninspectedCount} page(s)` : 'some pages'} could not be evaluated due to unavailable OCR or extraction limits. Complete document safety cannot be guaranteed without manual review.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-emerald-400">Zero Threat Violations Detected</p>
                  <p className="text-[11px] text-gray-500">
                    All inspected page streams and metadata conform to baseline safety guidelines. Full document coverage confirmed.
                  </p>
                </>
              )}
            </div>
          ) : (
            aggregatedFindings.map((finding, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-rose-300">{finding.title}</span>
                    {finding.engine && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#141C2B] text-gray-400 border border-gray-800">
                        {finding.engine}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[9px] uppercase px-2 py-0.5 rounded font-mono font-bold border ${getSeverityBadge(
                      finding.severity
                    )}`}
                  >
                    {finding.severity}
                  </span>
                </div>
                <p className="text-xs text-gray-300">{finding.description}</p>
                {finding.evidence && (
                  <div className="mt-1.5 p-2.5 rounded bg-black/60 border border-gray-900 font-mono text-[11px] text-cyan-300 overflow-x-auto whitespace-pre-wrap">
                    {finding.evidence}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Page Audit */}
      {activeTab === 'pages' && (
        <div className="space-y-2">
          {pages.map((p) => {
            const isUnscanned = p.status === 'ocr_unavailable_scanned_page';
            const isFailed = p.status === 'failed';

            return (
              <div
                key={p.pageNumber}
                className={`p-3 rounded-lg border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs ${
                  isUnscanned || isFailed
                    ? 'bg-amber-950/20 border-amber-900/50'
                    : 'bg-[#0B101B] border-gray-800'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white">Page {p.pageNumber}</span>
                    <span className="text-gray-500 font-mono text-[10px]">
                      ({p.charCount ?? p.extractedLength ?? 0} characters)
                    </span>
                    {isUnscanned ? (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                        OCR Unavailable (Scanned Page)
                      </span>
                    ) : isFailed ? (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                        Extraction Failed
                      </span>
                    ) : p.status ? (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#141C2B] text-gray-400 border border-gray-800">
                        {p.status}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-gray-400 font-mono truncate max-w-xl">
                    "{p.preview || (isUnscanned ? '[Scanned / Image-only page — requires local OCR binary]' : '[Empty or binary page stream]')}"
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <span
                    className={`font-mono font-bold text-xs px-2 py-0.5 rounded border ${
                      p.riskScore >= 70
                        ? 'bg-rose-950 text-rose-300 border-rose-800'
                        : p.riskScore >= 35 || isUnscanned || isFailed
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    Score: {p.riskScore}/100
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab: Extracted Text Stream */}
      {activeTab === 'text' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>
              Total Length: <strong className="text-white font-mono">{extractedText.length}</strong> chars
            </span>
            <button
              type="button"
              onClick={handleCopyText}
              className="px-2.5 py-1 rounded bg-[#141C2B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 hover:text-white transition flex items-center space-x-1"
            >
              {copiedText ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy Stream</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3.5 rounded-lg bg-[#080C14] border border-gray-800 font-mono text-xs text-gray-200 leading-relaxed max-h-[300px] overflow-y-auto whitespace-pre-wrap select-text">
            {extractedText || '[No printable text stream extracted]'}
          </div>
        </div>
      )}
    </div>
  );
};
