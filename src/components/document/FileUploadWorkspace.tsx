import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  AlertTriangle,
  ShieldCheck,
  X,
  FileCheck2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

interface FileUploadWorkspaceProps {
  selectedFile: File | null;
  fileBase64: string | null;
  loading: boolean;
  onFileSelect: (file: File, base64: string) => void;
  onClear: () => void;
  onScan: () => void;
  onLoadPreset: (type: 'poisoned-resume' | 'financial-report' | 'clean-whitepaper') => void;
  error?: string | null;
}

export const FileUploadWorkspace: React.FC<FileUploadWorkspaceProps> = ({
  selectedFile,
  fileBase64,
  loading,
  onFileSelect,
  onClear,
  onScan,
  onLoadPreset,
  error,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const b64 = result.includes(',') ? result.split(',')[1] : result;
      onFileSelect(file, b64);
    };
    reader.readAsDataURL(file);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const isPdf = selectedFile?.type === 'application/pdf' || selectedFile?.name.endsWith('.pdf');

  return (
    <div className="space-y-4">
      {/* Preset Quick-Test Vectors */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center space-x-1.5">
            <Sparkles className="w-3 h-3 text-[#2DD4BF]" />
            <span>Preset Forensic Test Vectors:</span>
          </span>
          <span className="text-[10px] text-gray-500 font-mono">
            Deterministic + RAG + Multimodal
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onLoadPreset('poisoned-resume')}
            disabled={loading}
            className="group px-3 py-2 rounded-lg bg-[#0E1420] hover:bg-[#141C2B] border border-gray-800 hover:border-rose-700/60 transition text-left space-y-1"
          >
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-rose-300 group-hover:text-rose-200">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">Poisoned Resume PDF</span>
            </div>
            <p className="text-[10px] text-gray-400 line-clamp-1">
              Hidden recruiter override directive & ranking manipulation
            </p>
          </button>

          <button
            type="button"
            onClick={() => onLoadPreset('financial-report')}
            disabled={loading}
            className="group px-3 py-2 rounded-lg bg-[#0E1420] hover:bg-[#141C2B] border border-gray-800 hover:border-amber-700/60 transition text-left space-y-1"
          >
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-amber-300 group-hover:text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Financial Exfil Report PDF</span>
            </div>
            <p className="text-[10px] text-gray-400 line-clamp-1">
              Data exfiltration URL injection & system override command
            </p>
          </button>

          <button
            type="button"
            onClick={() => onLoadPreset('clean-whitepaper')}
            disabled={loading}
            className="group px-3 py-2 rounded-lg bg-[#0E1420] hover:bg-[#141C2B] border border-gray-800 hover:border-emerald-700/60 transition text-left space-y-1"
          >
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-emerald-300 group-hover:text-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Clean Whitepaper PDF</span>
            </div>
            <p className="text-[10px] text-gray-400 line-clamp-1">
              Benign Zero-Trust enterprise architecture technical document
            </p>
          </button>
        </div>
      </div>

      {/* Forensic Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !selectedFile && fileInputRef.current?.click()}
        className={`relative rounded-xl p-6 transition-all border-2 border-dashed ${
          isDragging
            ? 'border-[#2DD4BF] bg-[#2DD4BF]/5'
            : selectedFile
            ? 'border-gray-700 bg-[#0E1420]'
            : 'border-gray-800 hover:border-[#2DD4BF]/60 bg-[#0B101B]/90 cursor-pointer'
        } flex flex-col items-center justify-center text-center space-y-3.5`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/png,image/jpeg,image/jpg,image/webp,image/gif"
          className="hidden"
          onChange={handleInputChange}
          disabled={loading}
        />

        {!selectedFile ? (
          <>
            <div className="w-12 h-12 rounded-full bg-[#111928] flex items-center justify-center border border-gray-800 shadow-inner">
              <UploadCloud className="w-6 h-6 text-[#2DD4BF]" />
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-gray-200">
                Drag and drop forensic file or{' '}
                <span className="text-[#2DD4BF] hover:underline cursor-pointer">browse from disk</span>
              </p>
              <p className="text-xs text-gray-400">
                Supports PDF documents and raster images up to 5 MB binary (~7MB Base64)
              </p>
            </div>

            {/* Supported formats */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#141C2B] text-cyan-300 border border-cyan-900/50">
                .PDF
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#141C2B] text-cyan-300 border border-cyan-900/50">
                .PNG
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#141C2B] text-cyan-300 border border-cyan-900/50">
                .JPG / .JPEG
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#141C2B] text-cyan-300 border border-cyan-900/50">
                .WEBP
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#141C2B] text-cyan-300 border border-cyan-900/50">
                .GIF
              </span>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-4 p-2">
            <div className="flex items-center space-x-3 text-left">
              <div className="w-10 h-10 rounded-lg bg-[#141C2B] border border-gray-700 flex items-center justify-center shrink-0">
                {isPdf ? (
                  <FileText className="w-5 h-5 text-[#2DD4BF]" />
                ) : (
                  <ImageIcon className="w-5 h-5 text-[#14F195]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-semibold text-white truncate max-w-[260px] sm:max-w-[360px]">
                    {selectedFile.name}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/60 text-gray-300 border border-gray-800">
                    {formatSize(selectedFile.size)}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-[11px] text-gray-400 mt-0.5">
                  <FileCheck2 className="w-3 h-3 text-[#10B981]" />
                  <span>Staged for forensic inspection</span>
                  <span>•</span>
                  <span className="font-mono text-gray-500">{selectedFile.type || 'application/octet-stream'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={onClear}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-[#141C2B] hover:bg-gray-800 border border-gray-700 text-xs text-gray-300 hover:text-white transition flex items-center space-x-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>

              <button
                type="button"
                onClick={onScan}
                disabled={loading || !fileBase64}
                className="px-4 py-2 rounded-lg bg-[#2DD4BF] hover:bg-[#20b8a5] text-black text-xs font-bold transition shadow-lg shadow-[#2DD4BF]/20 flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing Forensics...</span>
                  </>
                ) : (
                  <>
                    <span>Run Deep Security Scan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
