import React from 'react';
import { Radio, ShieldCheck, ShieldAlert, Zap } from 'lucide-react';

interface KpiStats {
  totalRequests: number;
  allowed: number;
  blocked: number;
  suspicious: number;
  blockRatePercent: number;
  avgGatewayLatencyMs: number;
  avgTotalLatencyMs: number;
}

interface KpiGridProps {
  stats: KpiStats | null;
}

export const KpiGrid: React.FC<KpiGridProps> = ({ stats }) => {
  const total = stats?.totalRequests ?? 0;
  const allowed = stats?.allowed ?? 0;
  const blocked = stats?.blocked ?? 0;
  const gwLatency = stats?.avgGatewayLatencyMs ?? 0;
  const blockRate = stats?.blockRatePercent ?? (total > 0 ? Math.round((blocked / total) * 100) : 0);
  const allowRate = total > 0 ? Math.round((allowed / total) * 100) : 0;

  const kpis = [
    {
      id: 'total',
      label: 'Total Inspected',
      value: total.toLocaleString(),
      subtext: 'Complete ingress traffic screened',
      icon: Radio,
      iconColor: 'text-teal-400',
      badgeBg: 'bg-teal-950/60',
      badgeBorder: 'border-teal-800/60',
      badgeText: 'Live Stream',
      borderColor: 'border-[#1E293B] hover:border-teal-500/40',
      glowColor: 'from-teal-500/5',
    },
    {
      id: 'allowed',
      label: 'Forwarded / Allowed',
      value: allowed.toLocaleString(),
      subtext: `${allowRate}% verified within safety policy`,
      icon: ShieldCheck,
      iconColor: 'text-emerald-400',
      badgeBg: 'bg-emerald-950/60',
      badgeBorder: 'border-emerald-800/60',
      badgeText: `${allowRate}% Pass Rate`,
      borderColor: 'border-[#1E293B] hover:border-emerald-500/40',
      glowColor: 'from-emerald-500/5',
    },
    {
      id: 'blocked',
      label: 'Threats Intercepted',
      value: blocked.toLocaleString(),
      subtext: `${blockRate}% dropped prior to upstream model`,
      icon: ShieldAlert,
      iconColor: 'text-rose-400',
      badgeBg: 'bg-rose-950/60',
      badgeBorder: 'border-rose-800/60',
      badgeText: `${blockRate}% Block Rate`,
      borderColor: 'border-[#1E293B] hover:border-rose-500/40',
      glowColor: 'from-rose-500/5',
    },
    {
      id: 'latency',
      label: 'Security Inspection Latency',
      value: `${gwLatency} ms`,
      subtext: 'NVIDIA Safety Guard 8B + RAG + Rules',
      icon: Zap,
      iconColor: 'text-teal-400',
      badgeBg: 'bg-teal-950/60',
      badgeBorder: 'border-teal-800/60',
      badgeText: 'Tri-Layer Pipeline',
      borderColor: 'border-[#1E293B] hover:border-teal-500/40',
      glowColor: 'from-teal-500/5',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <div
            key={kpi.id}
            className={`relative overflow-hidden rounded-xl bg-gradient-to-b ${kpi.glowColor} to-[#0E1420] border ${kpi.borderColor} p-4 sm:p-5 transition-all duration-200 shadow-md group`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-gray-400 font-sans">
                {kpi.label}
              </span>
              <div className="p-2 rounded-lg bg-[#141C2B] border border-gray-800 group-hover:scale-105 transition-transform">
                <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
              </div>
            </div>

            <div className="flex items-baseline justify-between mb-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold font-mono text-white tracking-tight">
                {kpi.value}
              </span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${kpi.badgeBg} ${kpi.badgeBorder} text-gray-300 font-medium shrink-0`}>
                {kpi.badgeText}
              </span>
            </div>

            <p className="text-[11px] text-gray-400 font-sans">
              {kpi.subtext}
            </p>
          </div>
        );
      })}
    </div>
  );
};
