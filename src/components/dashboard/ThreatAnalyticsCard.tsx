import React from 'react';
import { BarChart3, AlertOctagon } from 'lucide-react';

interface ThreatAnalyticsCardProps {
  categoryCounts?: Record<string, number>;
  onNavigate?: (tab: string) => void;
}

export const ThreatAnalyticsCard: React.FC<ThreatAnalyticsCardProps> = ({
  categoryCounts = {},
  onNavigate,
}) => {
  const sortedCategories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
  const totalCount = sortedCategories.reduce((acc, [, val]) => acc + val, 0);

  // Helper function for human-readable category names and styling
  const getCategoryDetails = (cat: string) => {
    const readable = cat
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace('Dan', 'DAN')
      .replace('Rag', 'RAG');

    const lower = cat.toLowerCase();
    if (lower.includes('jailbreak')) {
      return {
        label: readable,
        barColor: 'bg-orange-500',
        textColor: 'text-orange-400',
        badgeBg: 'bg-orange-950/60 border-orange-800/80',
        severity: 'High Risk',
      };
    }
    if (lower.includes('extraction') || lower.includes('leak')) {
      return {
        label: readable,
        barColor: 'bg-amber-500',
        textColor: 'text-amber-400',
        badgeBg: 'bg-amber-950/60 border-amber-800/80',
        severity: 'Exfiltration',
      };
    }
    if (lower.includes('obfuscation') || lower.includes('homoglyph') || lower.includes('base64')) {
      return {
        label: readable,
        barColor: 'bg-purple-500',
        textColor: 'text-purple-400',
        badgeBg: 'bg-purple-950/60 border-purple-800/80',
        severity: 'Evasion',
      };
    }
    if (lower.includes('tool') || lower.includes('escalation')) {
      return {
        label: readable,
        barColor: 'bg-rose-600',
        textColor: 'text-rose-400',
        badgeBg: 'bg-rose-950/60 border-rose-800/80',
        severity: 'Critical',
      };
    }
    return {
      label: readable,
      barColor: 'bg-rose-500',
      textColor: 'text-rose-400',
      badgeBg: 'bg-rose-950/60 border-rose-800/80',
      severity: 'Injection',
    };
  };

  const maxVal = Math.max(...sortedCategories.map(([, v]) => v), 1);

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] p-4 sm:p-5 shadow-lg space-y-4 flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
              <BarChart3 className="w-4 h-4 text-teal-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide font-sans">Threat Category Distribution</h2>
              <p className="text-xs text-gray-400 font-sans">Aggregated detections across live gateway traffic and security scans</p>
            </div>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-auto">
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-teal-950/60 border border-teal-800/60 text-teal-300">
              15 Rule Categories
            </span>
            {onNavigate && (
              <button
                onClick={() => onNavigate('policy-engine')}
                className="text-xs font-sans text-gray-400 hover:text-teal-300 transition underline underline-offset-2"
              >
                View Rules &rarr;
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3 pt-3">
          {sortedCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
              <AlertOctagon className="w-8 h-8 text-gray-600" />
              <p className="text-xs text-gray-400 font-sans">No threat incidents detected yet.</p>
              <p className="text-xs text-gray-500 font-sans">Gateway is actively intercepting and filtering traffic.</p>
            </div>
          ) : (
            sortedCategories.slice(0, 6).map(([cat, count]) => {
              const meta = getCategoryDetails(cat);
              const relativePercent = Math.round((count / maxVal) * 100);
              const totalPercent = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;

              return (
                <div key={cat} className="space-y-1.5 group">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-gray-200 group-hover:text-white transition font-sans">
                        {meta.label}
                      </span>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${meta.badgeBg} ${meta.textColor}`}>
                        {meta.severity}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 font-mono text-xs">
                      <span className="text-gray-400">{totalPercent}%</span>
                      <span className="text-white font-bold">{count} incident{count === 1 ? '' : 's'}</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2 w-full bg-[#141C2B] rounded-full overflow-hidden border border-gray-800/60">
                    <div
                      className={`h-full ${meta.barColor} rounded-full transition-all duration-500 shadow-sm`}
                      style={{ width: `${Math.max(4, relativePercent)}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {sortedCategories.length > 6 && (
        <div className="pt-2 text-right">
          <span className="text-xs text-gray-500 font-sans">
            + {sortedCategories.length - 6} additional categories recorded in Table B
          </span>
        </div>
      )}
    </div>
  );
};
