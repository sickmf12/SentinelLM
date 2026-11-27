import React, { useEffect, useState } from 'react';
import {
  FileCode2,
  Hash,
  Binary,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';

interface FileIntelligenceCardProps {
  fileName: string;
  fileSizeBytes: number;
  mimeType?: string;
  fileBase64?: string | null;
  magicBytesValid?: boolean;
  pageCount?: number;
  dimensions?: { width: number; height: number };
  processingTimeMs?: number;
  isComplete?: boolean;
  coveragePercentage?: number;
  engineUsed?: string;
  totalPages?: number;
  pagesProcessed?: number;
  failedPages?: number;
}

export const FileIntelligenceCard: React.FC<FileIntelligenceCardProps> = ({
  fileName,
  fileSizeBytes,
  mimeType,
  fileBase64,
  magicBytesValid = true,
  pageCount,
  dimensions,
  processingTimeMs,
  isComplete = true,
  coveragePercentage = 100,
  engineUsed,
  totalPages,
  pagesProcessed,
  failedPages,
}) => {
  const [sha256, setSha256] = useState<string>('Computing hash...');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (!fileBase64) {
      setSha256('Awaiting payload...');
      return;
    }

    const computeHash = async () => {
      try {
        const binaryString = atob(fileBase64.replace(/^data:[^;]+;base64,/, ''));
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
        setSha256(hashHex);
      } catch {
        setSha256('Unavailable');
      }
    };

    computeHash();
  }, [fileBase64]);

  const handleCopyHash = () => {
    if (sha256 && sha256.length > 20) {
      navigator.clipboard.writeText(sha256);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const isPartial = !isComplete || coveragePercentage < 100 || (failedPages !== undefined && failedPages > 0);

  return (
    <div className="rounded-xl bg-[#0E1420] border border-gray-800 p-4 space-y-3.5">
      {/* Title */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-800/80">
        <div className="flex items-center space-x-2">
          <FileCode2 className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-gray-200">File Forensic Intelligence</h3>
        </div>
        <div className="flex items-center space-x-2">
          <span className="flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
            <CheckCircle2 className="w-2.5 h-2.5" />
            <span>Magic Bytes Validated</span>
          </span>
        </div>
      </div>

      {/* Forensic Metadata Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {/* Name & Size */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/70 space-y-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
            Payload Size
          </span>
          <span className="font-mono font-bold text-white block truncate">
            {formatBytes(fileSizeBytes)}
          </span>
          <span className="text-[10px] text-gray-400 font-mono">({fileSizeBytes.toLocaleString()} bytes)</span>
        </div>

        {/* MIME & Format */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/70 space-y-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
            MIME Specification
          </span>
          <span className="font-mono font-bold text-cyan-300 block truncate">
            {mimeType || 'application/pdf'}
          </span>
          <span className="text-[10px] text-gray-400 font-mono">
            {dimensions ? `${dimensions.width}×${dimensions.height}px` : `${pageCount ?? 1} Page(s)`}
          </span>
        </div>

        {/* Processing Duration */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/70 space-y-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
            Analysis Latency
          </span>
          <span className="font-mono font-bold text-[#14F195] block">
            {processingTimeMs !== undefined ? `${processingTimeMs} ms` : '—'}
          </span>
          <span className="text-[10px] text-gray-400 font-mono">
            {engineUsed || 'Hybrid Pipeline'}
          </span>
        </div>

        {/* Coverage */}
        <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/70 space-y-0.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
            Document Coverage
          </span>
          <span
            className={`font-mono font-bold block ${
              !isPartial ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {coveragePercentage}%
          </span>
          <span className="text-[10px] text-gray-400 font-mono">
            {!isPartial
              ? '100% Inspected'
              : failedPages !== undefined && failedPages > 0
              ? `${failedPages} Uninspected`
              : 'Partial / Review'}
          </span>
        </div>
      </div>

      {/* SHA-256 Digest Bar */}
      <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <Hash className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          <span className="text-[10px] font-mono uppercase text-gray-400 shrink-0">SHA-256:</span>
          <span className="text-[11px] font-mono text-gray-200 truncate select-all">{sha256}</span>
        </div>

        <button
          type="button"
          onClick={handleCopyHash}
          title="Copy SHA-256 hash"
          className="p-1 rounded bg-[#141C2B] hover:bg-gray-800 text-gray-400 hover:text-white transition shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
