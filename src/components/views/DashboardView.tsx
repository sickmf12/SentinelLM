import React from 'react';
import { SecurityIdentityHero } from '../dashboard/SecurityIdentityHero.tsx';
import { KpiGrid } from '../dashboard/KpiGrid.tsx';
import { ThreatAnalyticsCard } from '../dashboard/ThreatAnalyticsCard.tsx';
import { ModelRoutingCard } from '../dashboard/ModelRoutingCard.tsx';
import { InfrastructureHealthCard } from '../dashboard/InfrastructureHealthCard.tsx';
import { RecentIncidentsTable, EventItem } from '../dashboard/RecentIncidentsTable.tsx';

export interface Stats {
  totalRequests: number;
  allowed: number;
  blocked: number;
  suspicious: number;
  blockRatePercent: number;
  avgGatewayLatencyMs: number;
  avgTotalLatencyMs: number;
  categoryCounts: Record<string, number>;
}

export interface DashboardViewProps {
  stats: Stats | null;
  events: EventItem[];
  providers?: Array<{ provider: string; status: string; latencyMs: number }>;
  dbStatus?: {
    isConfigured: boolean;
    status: 'connected' | 'not_configured' | 'error';
    message: string;
    urlMasked?: string;
    latencyMs?: number;
    tables?: {
      scansCount?: number;
      auditLogsCount?: number;
      eventsCount?: number;
      apiKeysCount?: number;
      gatewayRequestsCount?: number;
      healthHistoryCount?: number;
    };
  };
  ragHealth?: { status: string; latencyMs?: number };
  chromaDb?: { status: string };
  onNavigate: (tab: any) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  stats,
  events,
  providers = [],
  dbStatus,
  ragHealth,
  chromaDb,
  onNavigate,
}) => {
  const isNvidiaOnline = providers.some(
    (p) => p.provider.toLowerCase().includes('nvidia') && p.status === 'online'
  );
  const isRagOnline = ragHealth?.status === 'online' && chromaDb?.status === 'online';
  const isDbConnected = dbStatus?.status === 'connected';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Main Central Security Identity Panel (3D Shield & Core Mission) */}
      <SecurityIdentityHero
        onNavigate={onNavigate}
        isNvidiaOnline={isNvidiaOnline}
        isRagOnline={isRagOnline}
        isDbConnected={isDbConnected}
        totalInspected={stats?.totalRequests ?? 0}
      />

      {/* 2. Primary KPI Cards Grid */}
      <KpiGrid stats={stats} />

      {/* 3. Mid-Section: Threat Analytics & Production Model Routing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ThreatAnalyticsCard
          categoryCounts={stats?.categoryCounts}
          onNavigate={onNavigate}
        />
        <ModelRoutingCard
          providers={providers}
          nvidiaHealth={{
            status: isNvidiaOnline ? 'online' : 'degraded',
            latencyMs: providers.find((p) => p.provider.toLowerCase().includes('nvidia'))?.latencyMs ?? 0,
          }}
          onNavigate={onNavigate}
        />
      </div>

      {/* 4. Infrastructure Health & Storage Architecture */}
      <InfrastructureHealthCard
        dbStatus={dbStatus}
        ragHealth={ragHealth}
        chromaDb={chromaDb}
        onNavigate={onNavigate}
      />

      {/* 5. Recent Security Incidents Table */}
      <RecentIncidentsTable
        events={events}
        onNavigate={onNavigate}
      />
    </div>
  );
};
