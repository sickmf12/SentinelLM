import React, { useState, useEffect } from 'react';
import {
  FileText,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  FileSearch,
  Hash,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';

interface PageReport {
  pageNumber: number;
  extractedLength?: number;
  charCount?: number;
  preview: string;
  riskScore: number;
  status?: string;
  findings: Array<{ title: string; severity: string; description: string }>;
}

interface DocumentPreviewPanelProps {
  selectedFile: File | null;
  fileBase64: string | null;
  pages?: PageReport[];
  imageDimensions?: { width: number; height: number };
  detectedFormat?: string;
  extractedImageText?: string;
  className?: string;
}

export const DocumentPreviewPanel: React.FC<DocumentPreviewPanelProps> = ({
  selectedFile,
  fileBase64,
  pages = [],
  imageDimensions,
  detectedFormat,
  extractedImageText,
  className = '',
}) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'preview' | 'extracted'>('preview');

  const isImage =
    selectedFile?.type.startsWith('image/') ||
    Boolean(selectedFile?.name.match(/\.(png|jpg|jpeg|gif|webp)$/i));

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    setCurrentPageIndex(0);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  const currentPage = pages[currentPageIndex];

  return (
    <div
      className={`rounded-xl bg-[#0E1420] border border-gray-800 flex flex-col overflow-hidden ${className}`}
      style={{ minHeight: '340px' }}
    >
      {/* Panel Header */}
      <div className="px-4 py-2.5 border-b border-gray-800 flex items-center justify-between bg-[#0B101B]/70">
        <div className="flex items-center space-x-2">
          {isImage ? (
            <ImageIcon className="w-4 h-4 text-[#14F195]" />
          ) : (
            <FileText className="w-4 h-4 text-[#2DD4BF]" />
          )}
          <span className="text-xs font-bold text-gray-200">
            {isImage ? 'Forensic Image Inspection' : 'Document Layout & Text View'}
          </span>
        </div>

        {/* Tab or Page switcher */}
        <div className="flex items-center space-x-2">
          {isImage && extractedImageText && (
            <div className="flex items-center space-x-1 bg-[#141C2B] p-0.5 rounded-lg border border-gray-800 text-[10px]">
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-2 py-0.5 rounded ${
                  activeTab === 'preview'
                    ? 'bg-[#2DD4BF] text-black font-bold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Visual View
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('extracted')}
                className={`px-2 py-0.5 rounded ${
                  activeTab === 'extracted'
                    ? 'bg-[#2DD4BF] text-black font-bold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Embedded Strings
              </button>
            </div>
          )}

          {!isImage && pages.length > 0 && (
            <div className="flex items-center space-x-1.5 text-[11px] font-mono text-gray-400">
              <button
                type="button"
                onClick={() => setCurrentPageIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentPageIndex === 0}
                className="p-1 rounded bg-[#141C2B] hover:bg-gray-800 disabled:opacity-40 text-gray-300 transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                Page <strong className="text-white">{currentPageIndex + 1}</strong> of {pages.length}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPageIndex((prev) => Math.min(pages.length - 1, prev + 1))}
                disabled={currentPageIndex === pages.length - 1}
                className="p-1 rounded bg-[#141C2B] hover:bg-gray-800 disabled:opacity-40 text-gray-300 transition"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 flex flex-col justify-center items-center bg-[#080C14]/40 relative">
        {!selectedFile ? (
          <div className="flex flex-col items-center justify-center text-center space-y-2 py-8 text-gray-500">
            <div className="w-12 h-12 rounded-full bg-[#111928] border border-gray-800 flex items-center justify-center">
              <FileSearch className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-xs font-medium text-gray-400">Awaiting Forensic File Payload</p>
            <p className="text-[11px] text-gray-400 max-w-xs">
              Upload a PDF document or image file to inspect structural layout, text streams, and forensic metadata.
            </p>
          </div>
        ) : isImage ? (
          <div className="w-full h-full flex flex-col items-center justify-center space-y-3">
            {activeTab === 'preview' ? (
              <div className="relative max-w-full flex flex-col items-center">
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="max-h-[260px] max-w-full object-contain rounded-lg border border-gray-800 shadow-md bg-black/40"
                  />
                )}
                {imageDimensions && imageDimensions.width > 0 && (
                  <div className="mt-2 flex items-center space-x-2 text-[10px] font-mono text-gray-400">
                    <span className="px-2 py-0.5 rounded bg-[#141C2B] border border-gray-800 text-cyan-300">
                      {imageDimensions.width} × {imageDimensions.height} px
                    </span>
                    {detectedFormat && (
                      <span className="px-2 py-0.5 rounded bg-[#141C2B] border border-gray-800 uppercase text-gray-300">
                        {detectedFormat}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full text-left p-3 rounded-lg bg-[#0B101B] border border-gray-800/80 font-mono text-xs text-gray-300 max-h-[260px] overflow-y-auto">
                <span className="text-[10px] uppercase text-gray-500 font-bold block mb-1">
                  Extracted tEXt / EXIF / COM Chunks:
                </span>
                <p className="whitespace-pre-wrap leading-relaxed">{extractedImageText || 'No text chunks detected.'}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col">
            {pages.length > 0 && currentPage ? (
              <div className="w-full space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-gray-800">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-white">Page {currentPage.pageNumber} Stream</span>
                    <span className="text-[10px] font-mono text-gray-500">
                      ({currentPage.charCount ?? currentPage.extractedLength ?? 0} characters)
                    </span>
                    {currentPage.status === 'ocr_unavailable_scanned_page' && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                        OCR Unavailable (Scanned Page)
                      </span>
                    )}
                    {currentPage.status === 'failed' && (
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                        Extraction Failed
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                        currentPage.riskScore >= 70
                          ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                          : currentPage.riskScore >= 35
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                          : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                      }`}
                    >
                      Risk: {currentPage.riskScore}/100
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 font-mono text-xs text-gray-200 leading-relaxed max-h-[230px] overflow-y-auto whitespace-pre-wrap">
                  {currentPage.preview || '[No printable text stream on this page]'}
                </div>

                {currentPage.findings && currentPage.findings.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[10px] uppercase font-bold text-gray-400">Page Violations:</span>
                    {currentPage.findings.map((f, i) => (
                      <div
                        key={i}
                        className="px-2.5 py-1.5 rounded bg-rose-950/30 border border-rose-900/60 text-[11px] text-rose-300 flex items-center justify-between"
                      >
                        <span className="font-semibold">{f.title}</span>
                        <span className="text-[9px] uppercase px-1 rounded bg-rose-900/60 font-mono">
                          {f.severity}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center space-y-2 py-10 text-gray-500">
                <FileText className="w-8 h-8 text-[#2DD4BF]/60" />
                <p className="text-xs font-semibold text-gray-300">Document Loaded: {selectedFile.name}</p>
                <p className="text-[11px] text-gray-500 max-w-sm">
                  Click <strong>Run Deep Security Scan</strong> to extract page streams, verify magic bytes, and inspect adversarial directives.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
