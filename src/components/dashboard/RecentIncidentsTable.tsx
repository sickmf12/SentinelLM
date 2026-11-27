import React from 'react';
import { ShieldAlert, Clock, ArrowUpRight, ShieldCheck } from 'lucide-react';

export interface EventItem {
  id: string;
  eventType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  timestamp: string;
}

interface RecentIncidentsTableProps {
  events: EventItem[];
  onNavigate: (tab: string) => void;
}

export const RecentIncidentsTable: React.FC<RecentIncidentsTableProps> = ({
  events = [],
  onNavigate,
}) => {
  const getSeverityBadge = (severity: EventItem['severity']) => {
    switch (severity) {
      case 'critical':
        return {
          bg: 'bg-rose-950/80 border-rose-700/80 text-rose-300',
          dot: 'bg-rose-500',
          label: 'Critical',
        };
      case 'high':
        return {
          bg: 'bg-orange-950/80 border-orange-700/80 text-orange-300',
          dot: 'bg-orange-500',
          label: 'High',
        };
      case 'medium':
        return {
          bg: 'bg-amber-950/80 border-amber-700/80 text-amber-300',
          dot: 'bg-amber-400',
          label: 'Medium',
        };
      case 'low':
      default:
        return {
          bg: 'bg-teal-950/80 border-teal-700/80 text-teal-300',
          dot: 'bg-teal-400',
          label: 'Low',
        };
    }
  };

  return (
    <div className="rounded-xl bg-[#0E1420] border border-[#1E293B] p-4 sm:p-5 shadow-lg space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide font-sans">Recent Security Incidents & Threat Events</h2>
            <p className="text-xs text-gray-400 font-sans">Live security event log streamed from PostgreSQL Table B (security_events)</p>
          </div>
        </div>

        <button
          onClick={() => onNavigate('audit-logs')}
          className="text-xs text-teal-400 hover:text-teal-300 transition flex items-center space-x-1 font-sans font-medium self-start sm:self-auto"
        >
          <span>Full Audit Log &rarr;</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {events.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-500" />
          <p className="text-xs font-semibold text-gray-300 font-sans">No Recent Incidents Detected</p>
          <p className="text-xs text-gray-500 font-sans">
            Gateway is operating normally. All screened prompts are within safety policy.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-800/80 text-xs font-semibold text-gray-400 font-sans">
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Threat Category</th>
                <th className="py-2.5 px-3">Detection Summary</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50 font-sans">
              {events.slice(0, 8).map((ev) => {
                const badge = getSeverityBadge(ev.severity);
                const formattedTime = new Date(ev.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });

                return (
                  <tr
                    key={ev.id}
                    onClick={() => onNavigate('audit-logs')}
                    className="hover:bg-[#131B2A]/70 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-3 font-mono text-xs text-gray-400 whitespace-nowrap">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="w-3 h-3 text-gray-500" />
                        <span>{formattedTime}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${badge.bg}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                        <span>{badge.label}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-gray-200 group-hover:text-teal-300 transition-colors font-sans">
                      {ev.title}
                    </td>

                    <td className="py-3 px-3 text-gray-300 max-w-md truncate text-xs font-sans">
                      {ev.description}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <span className="text-xs font-medium text-gray-400 group-hover:text-teal-300 transition-colors font-sans">
                        Inspect &rarr;
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
