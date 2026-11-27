import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  RefreshCw,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';

interface ScanHistoryItem {
  scanId: string;
  requestId?: string;
  classification: 'NORMAL' | 'SUSPICIOUS' | 'MALICIOUS';
  primaryCategory: string;
  severity: string;
  riskScore: number;
  recommendedAction: 'ALLOW' | 'BLOCK' | 'REVIEW';
  decisionExplanation: string;
  timestamp: string;
  processingTimeMs: number;
}

interface DocumentScanHistoryProps {
  onSelectScan?: (scan: ScanHistoryItem) => void;
  activeScanId?: string;
}

export const DocumentScanHistory: React.FC<DocumentScanHistoryProps> = ({
  onSelectScan,
  activeScanId,
}) => {
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/scans');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          // Filter to doc/image scans or recent records
          setHistory(data);
        }
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  if (history.length === 0) return null;

  return (
    <div className="rounded-xl bg-[#0E1420] border border-gray-800 shadow-lg overflow-hidden">
      <div className="p-3 sm:p-4 flex items-center justify-between border-b border-gray-800/80">
        <div className="flex items-center space-x-2.5">
          <History className="w-4 h-4 text-[#2DD4BF]" />
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white">Forensic Audit Log & Historical Scans</h3>
            <p className="text-[11px] text-gray-400">
              {history.length} security inspections logged in gateway audit database
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={fetchHistory}
            disabled={loading}
            title="Refresh history"
            className="p-1 rounded text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs font-mono text-[#2DD4BF] hover:text-teal-300 transition"
          >
            {isExpanded ? 'Collapse' : `View (${history.length})`}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="max-h-60 overflow-y-auto divide-y divide-gray-800/60 p-1">
          {history.slice(0, 15).map((scan) => {
            const isMalicious = scan.classification === 'MALICIOUS';
            const isSuspicious = scan.classification === 'SUSPICIOUS';
            const isSelected = activeScanId === scan.scanId;

            return (
              <div
                key={scan.scanId}
                onClick={() => onSelectScan?.(scan)}
                className={`p-2.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer group ${
                  isSelected
                    ? 'bg-teal-950/40 border border-teal-500/40'
                    : 'hover:bg-[#131B2A]/70'
                }`}
              >
                <div className="flex items-center space-x-3 overflow-hidden pr-2">
                  {isMalicious ? (
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                  ) : isSuspicious ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-[11px] font-semibold text-gray-200 truncate">
                        {scan.primaryCategory || 'Document Scan'}
                      </span>
                      <span className="text-[10px] font-mono text-gray-500 shrink-0">
                        {scan.scanId}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 truncate max-w-sm">
                      {scan.decisionExplanation || 'Security verification completed.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold border ${
                      isMalicious
                        ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                        : isSuspicious
                        ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                        : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    Risk: {scan.riskScore}
                  </span>
                  <div className="text-right text-[10px] font-mono text-gray-500 hidden sm:block">
                    <div className="flex items-center space-x-1">
                      <Clock className="w-2.5 h-2.5" />
                      <span>{scan.processingTimeMs}ms</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
