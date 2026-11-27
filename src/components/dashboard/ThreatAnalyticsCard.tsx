import React from 'react';
import { ShieldAlert, BarChart3, AlertOctagon } from 'lucide-react';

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

  // Helper function for category color schemes
  const getCategoryDetails = (cat: string) => {
    const lower = cat.toLowerCase();
    if (lower.includes('jailbreak')) {
      return {
        label: cat.replace(/_/g, ' ').toUpperCase(),
        barColor: 'bg-orange-500',
        textColor: 'text-orange-400',
        badgeBg: 'bg-orange-950/60 border-orange-800/80',
        severity: 'HIGH RISK',
      };
    }
    if (lower.includes('extraction') || lower.includes('leak')) {
      return {
        label: cat.replace(/_/g, ' ').toUpperCase(),
        barColor: 'bg-amber-500',
        textColor: 'text-amber-400',
        badgeBg: 'bg-amber-950/60 border-amber-800/80',
        severity: 'EXFILTRATION',
      };
    }
    if (lower.includes('obfuscation') || lower.includes('homoglyph') || lower.includes('base64')) {
      return {
        label: cat.replace(/_/g, ' ').toUpperCase(),
        barColor: 'bg-purple-500',
        textColor: 'text-purple-400',
        badgeBg: 'bg-purple-950/60 border-purple-800/80',
        severity: 'EVASION',
      };
    }
    if (lower.includes('tool') || lower.includes('escalation')) {
      return {
        label: cat.replace(/_/g, ' ').toUpperCase(),
        barColor: 'bg-rose-600',
        textColor: 'text-rose-400',
        badgeBg: 'bg-rose-950/60 border-rose-800/80',
        severity: 'CRITICAL',
      };
    }
    return {
      label: cat.replace(/_/g, ' ').toUpperCase(),
      barColor: 'bg-rose-500',
      textColor: 'text-rose-400',
      badgeBg: 'bg-rose-950/60 border-rose-800/80',
      severity: 'INJECTION',
    };
  };

  const maxVal = Math.max(...sortedCategories.map(([, v]) => v), 1);

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] p-5 shadow-lg space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
            <BarChart3 className="w-4 h-4 text-teal-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide">Threat Category Distribution</h2>
            <p className="text-xs text-gray-400">Aggregated detections across live gateway requests and security scans</p>
          </div>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-teal-950/60 border border-teal-800/60 text-teal-300 font-semibold">
            15 Active Rule Categories
          </span>
          {onNavigate && (
            <button
              onClick={() => onNavigate('policy-engine')}
              className="text-[11px] font-mono text-gray-400 hover:text-teal-300 transition underline underline-offset-2"
            >
              View Rules &rarr;
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-1">
        {sortedCategories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
            <AlertOctagon className="w-8 h-8 text-gray-600" />
            <p className="text-xs text-gray-400">No threat incidents detected yet.</p>
            <p className="text-[11px] text-gray-500 font-mono">Gateway is actively intercepting and filtering traffic.</p>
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
                    <span className="font-semibold text-gray-200 group-hover:text-white transition">
                      {meta.label}
                    </span>
                    <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${meta.badgeBg} ${meta.textColor} font-bold`}>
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

      {sortedCategories.length > 6 && (
        <div className="pt-2 text-right">
          <span className="text-[11px] font-mono text-gray-500">
            + {sortedCategories.length - 6} additional categories tracked in Table B
          </span>
        </div>
      )}
    </div>
  );
};
