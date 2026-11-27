import React from 'react';
import {
  Activity,
  Clock,
  CheckCircle2,
  XCircle,
  Zap,
} from 'lucide-react';

export interface ProviderActivityRecord {
  id: string;
  timestamp: string;
  provider: string;
  action: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  latencyMs: number;
  details: string;
}

interface ProviderDiagnosticsHistoryProps {
  records: ProviderActivityRecord[];
}

export const ProviderDiagnosticsHistory: React.FC<ProviderDiagnosticsHistoryProps> = ({
  records,
}) => {
  return (
    <div className="space-y-4 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 sm:p-6 shadow-xl">
      <div className="flex items-center justify-between pb-3 border-b border-gray-800">
        <div className="flex items-center space-x-2">
          <Activity className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono">
            Provider Verification & Probe Activity Log
          </h3>
        </div>
        <span className="text-[10px] text-gray-400 font-mono">
          {records.length} Verification Events Recorded
        </span>
      </div>

      <div className="rounded-xl bg-[#080C14] border border-gray-800/80 overflow-hidden shadow-inner">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-black/40">
                <th className="py-3 px-3.5 font-semibold">Timestamp</th>
                <th className="py-3 px-3.5 font-semibold">Provider / Target</th>
                <th className="py-3 px-3.5 font-semibold font-mono">Action Probe</th>
                <th className="py-3 px-3.5 font-semibold">Status</th>
                <th className="py-3 px-3.5 font-semibold font-mono">Latency</th>
                <th className="py-3 px-3.5 font-semibold text-right">Diagnostic Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500 font-sans">
                    <Activity className="w-6 h-6 text-gray-600 mx-auto mb-2" />
                    <p className="text-xs font-medium text-gray-400">No diagnostic probe history recorded yet.</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Run &quot;Test All Providers&quot; or individual model probes to record live verification history.
                    </p>
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#131B2E]/50 transition">
                    <td className="py-3 px-3.5 text-gray-300 text-[11px] whitespace-nowrap">
                      <div className="flex items-center space-x-1.5">
                        <Clock className="w-3 h-3 text-gray-500" />
                        <span>{new Date(r.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-white font-sans font-medium whitespace-nowrap">
                      {r.provider}
                    </td>

                    <td className="py-3 px-3.5 text-cyan-300 whitespace-nowrap">
                      {r.action}
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      {r.status === 'SUCCESS' ? (
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-emerald-950 text-emerald-300 border border-emerald-800 inline-flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>SUCCESS</span>
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-rose-950 text-rose-300 border border-rose-800 inline-flex items-center space-x-1">
                          <XCircle className="w-3 h-3 text-rose-400" />
                          <span>FAILED</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-[#14F195] whitespace-nowrap">
                      {r.latencyMs > 0 ? `${r.latencyMs} ms` : '-'}
                    </td>

                    <td className="py-3 px-3.5 text-gray-300 text-right max-w-xs truncate font-sans text-xs">
                      {r.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
