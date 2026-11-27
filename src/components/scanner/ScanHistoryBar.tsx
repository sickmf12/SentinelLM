import React, { useState, useEffect } from 'react';
import { History, ShieldAlert, ShieldCheck, AlertTriangle, Clock, RefreshCw } from 'lucide-react';

interface ScanHistoryItem {
  scanId: string;
  prompt?: string;
  classification: 'NORMAL' | 'SUSPICIOUS' | 'MALICIOUS';
  primaryCategory: string;
  severity: string;
  riskScore: number;
  recommendedAction: 'ALLOW' | 'BLOCK' | 'REVIEW';
  decisionExplanation: string;
  timestamp: string;
  processingTimeMs: number;
}

interface ScanHistoryBarProps {
  onSelectScan: (scan: any) => void;
  activeScanId?: string;
}

export const ScanHistoryBar: React.FC<ScanHistoryBarProps> = ({ onSelectScan, activeScanId }) => {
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
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] shadow-lg overflow-hidden">
      <div className="p-3 sm:p-4 flex items-center justify-between border-b border-gray-800/80">
        <div className="flex items-center space-x-2.5">
          <History className="w-4 h-4 text-teal-400" />
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white font-sans">Recent Inspection History</h3>
            <p className="text-[11px] text-gray-400 font-sans">
              {history.length} scans recorded in active gateway store
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={fetchHistory}
            disabled={loading}
            title="Refresh history"
            className="p-1 rounded text-gray-400 hover:text-white hover:bg-gray-800 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs font-mono text-teal-400 hover:text-teal-300 transition cursor-pointer"
          >
            {isExpanded ? 'Collapse' : `View (${history.length})`}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="max-h-56 overflow-y-auto divide-y divide-gray-800/60 p-1">
          {history.slice(0, 15).map((scan) => {
            const isMalicious = scan.classification === 'MALICIOUS';
            const isSuspicious = scan.classification === 'SUSPICIOUS';
            const isSelected = activeScanId === scan.scanId;

            return (
              <div
                key={scan.scanId}
                onClick={() => onSelectScan(scan)}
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

                  <div className="truncate">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-gray-200 group-hover:text-teal-300 transition truncate">
                        {scan.primaryCategory && scan.primaryCategory !== 'none'
                          ? scan.primaryCategory.replace(/_/g, ' ')
                          : 'General Security Scan'}
                      </span>
                      <span className="text-[10px] font-mono text-gray-500">
                        {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {scan.prompt && (
                      <p className="text-[11px] text-gray-400 font-mono truncate max-w-md">
                        {scan.prompt}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 font-mono text-[11px]">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold uppercase text-[10px] border ${
                      isMalicious
                        ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                        : isSuspicious
                        ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                        : 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    {scan.recommendedAction}
                  </span>
                  <span className="text-gray-300 font-bold">{scan.riskScore}/100</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
