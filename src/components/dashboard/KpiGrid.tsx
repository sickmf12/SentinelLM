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
      label: 'TOTAL INSPECTED',
      value: total.toLocaleString(),
      subtext: '100% of ingress screened',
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
      label: 'FORWARDED / ALLOWED',
      value: allowed.toLocaleString(),
      subtext: `${allowRate}% passed security check`,
      icon: ShieldCheck,
      iconColor: 'text-emerald-400',
      badgeBg: 'bg-emerald-950/60',
      badgeBorder: 'border-emerald-800/60',
      badgeText: 'Verified Safe',
      borderColor: 'border-[#1E293B] hover:border-emerald-500/40',
      glowColor: 'from-emerald-500/5',
    },
    {
      id: 'blocked',
      label: 'THREATS INTERCEPTED',
      value: blocked.toLocaleString(),
      subtext: `${blockRate}% blocked pre-upstream`,
      icon: ShieldAlert,
      iconColor: 'text-rose-400',
      badgeBg: 'bg-rose-950/60',
      badgeBorder: 'border-rose-800/60',
      badgeText: 'Attacks Dropped',
      borderColor: 'border-[#1E293B] hover:border-rose-500/40',
      glowColor: 'from-rose-500/5',
    },
    {
      id: 'latency',
      label: 'AVG GATEWAY LATENCY',
      value: `${gwLatency} ms`,
      subtext: 'Deterministic rule evaluation',
      icon: Zap,
      iconColor: 'text-[#76B900]',
      badgeBg: 'bg-[#76B900]/10',
      badgeBorder: 'border-[#76B900]/30',
      badgeText: '< 25ms SLA',
      borderColor: 'border-[#1E293B] hover:border-[#76B900]/40',
      glowColor: 'from-[#76B900]/5',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <div
            key={kpi.id}
            className={`relative overflow-hidden rounded-xl bg-gradient-to-b ${kpi.glowColor} to-[#0E1420] border ${kpi.borderColor} p-5 transition-all duration-200 shadow-md group`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-mono font-semibold tracking-wider text-gray-400 uppercase">
                {kpi.label}
              </span>
              <div className={`p-2 rounded-lg bg-[#141C2B] border border-gray-800 group-hover:scale-105 transition-transform`}>
                <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
              </div>
            </div>

            <div className="flex items-baseline justify-between mb-2">
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {kpi.value}
              </span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${kpi.badgeBg} ${kpi.badgeBorder} text-gray-300 font-medium`}>
                {kpi.badgeText}
              </span>
            </div>

            <p className="text-xs text-gray-400 font-sans flex items-center space-x-1.5">
              <span>{kpi.subtext}</span>
            </p>
          </div>
        );
      })}
    </div>
  );
};
