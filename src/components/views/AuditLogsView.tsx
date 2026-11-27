import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  History,
  Radio,
  Activity,
  Layers,
  Lock,
} from 'lucide-react';
import { adminFetch, isManagementAuthenticated } from '../../services/adminAuth.ts';
import { AuditTelemetryHeader } from '../audit-telemetry/AuditTelemetryHeader';
import { OperationsOverviewCards } from '../audit-telemetry/OperationsOverviewCards';
import {
  SecurityEventExplorer,
  SecurityEventRecord,
} from '../audit-telemetry/SecurityEventExplorer';
import {
  AuditTrailTable,
  AuditLogRecord,
} from '../audit-telemetry/AuditTrailTable';
import {
  GatewayTelemetryTable,
  GatewayRequestRecord,
} from '../audit-telemetry/GatewayTelemetryTable';
import {
  SystemHealthHistoryTable,
  HealthSnapshotRecord,
} from '../audit-telemetry/SystemHealthHistoryTable';
import { InvestigationWorkspaceDrawer } from '../audit-telemetry/InvestigationWorkspaceDrawer';
import { AdminAuthLockGate } from '../audit-telemetry/AdminAuthLockGate';

type SocViewTab = 'events' | 'audit_trail' | 'gateway_requests' | 'system_health';

export const AuditLogsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SocViewTab>('events');
  const [isAdminAuth, setIsAdminAuth] = useState<boolean>(isManagementAuthenticated());

  // Global Health and Overview Stats (Always accessible)
  const [stats, setStats] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);

  // TAB 1: Security Events (Table B)
  const [securityEvents, setSecurityEvents] = useState<SecurityEventRecord[]>([]);
  const [secTotal, setSecTotal] = useState<number>(0);
  const [secOffset, setSecOffset] = useState<number>(0);
  const [secLimit] = useState<number>(25);
  const [secSeverity, setSecSeverity] = useState<string>('all');
  const [secDecision, setSecDecision] = useState<string>('all');
  const [secCategory, setSecCategory] = useState<string>('all');
  const [secSearch, setSecSearch] = useState<string>('');
  const [secLoading, setSecLoading] = useState<boolean>(false);

  // TAB 2: Audit Logs (Table D)
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditTotal, setAuditTotal] = useState<number>(0);
  const [auditOffset, setAuditOffset] = useState<number>(0);
  const [auditLimit] = useState<number>(25);
  const [auditAction, setAuditAction] = useState<string>('all');
  const [auditActor, setAuditActor] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [auditLoading, setAuditLoading] = useState<boolean>(false);

  // TAB 3: Gateway Requests (Table C)
  const [gatewayRequests, setGatewayRequests] = useState<GatewayRequestRecord[]>([]);
  const [gwTotal, setGwTotal] = useState<number>(0);
  const [gwOffset, setGwOffset] = useState<number>(0);
  const [gwLimit] = useState<number>(25);
  const [gwDecision, setGwDecision] = useState<string>('all');
  const [gwSearch, setGwSearch] = useState<string>('');
  const [gwLoading, setGwLoading] = useState<boolean>(false);

  // TAB 4: System Health History (Table E)
  const [healthHistory, setHealthHistory] = useState<HealthSnapshotRecord[]>([]);
  const [healthTotal, setHealthTotal] = useState<number>(0);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);

  // Investigation Workspace Drawer State
  const [inspectedEvent, setInspectedEvent] = useState<SecurityEventRecord | null>(null);
  const [associatedGwReq, setAssociatedGwReq] = useState<any | null>(null);
  const [associatedAudit, setAssociatedAudit] = useState<any | null>(null);

  // Track auth changes
  useEffect(() => {
    const handleAuth = () => setIsAdminAuth(true);
    const handleUnauth = () => setIsAdminAuth(false);

    window.addEventListener('sentinel-admin-authorized', handleAuth);
    window.addEventListener('sentinel-admin-unauthorized', handleUnauth);

    return () => {
      window.removeEventListener('sentinel-admin-authorized', handleAuth);
      window.removeEventListener('sentinel-admin-unauthorized', handleUnauth);
    };
  }, []);

  // Fetch Public Stats & Health
  const fetchOverviewTelemetry = useCallback(async () => {
    try {
      const [statsRes, healthRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/health'),
      ]);
      if (statsRes.ok) {
        const s = await statsRes.json();
        setStats(s);
      }
      if (healthRes.ok) {
        const h = await healthRes.json();
        setHealth(h);
      }
    } catch {
      // ignore
    }
  }, []);

  // Fetch Security Events (Table B)
  const fetchSecurityEvents = useCallback(async () => {
    if (!isManagementAuthenticated()) return;
    setSecLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', secLimit.toString());
      params.set('offset', secOffset.toString());
      if (secSeverity !== 'all') params.set('severity', secSeverity);
      if (secDecision !== 'all') params.set('decision', secDecision);
      if (secCategory !== 'all') params.set('category', secCategory);

      const res = await adminFetch(`/api/security-events?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        let items = Array.isArray(data) ? data : (data.items || []);
        const total = typeof data.total === 'number' ? data.total : items.length;

        // Apply client-side search if text filter is present
        if (secSearch.trim()) {
          const q = secSearch.toLowerCase();
          items = items.filter(
            (ev: any) =>
              ev.id?.toLowerCase().includes(q) ||
              ev.request_id?.toLowerCase().includes(q) ||
              ev.requestId?.toLowerCase().includes(q) ||
              ev.title?.toLowerCase().includes(q) ||
              ev.description?.toLowerCase().includes(q) ||
              ev.threat_category?.toLowerCase().includes(q) ||
              ev.threatCategory?.toLowerCase().includes(q)
          );
        }

        setSecurityEvents(items);
        setSecTotal(total);
      } else if (res.status === 401) {
        setIsAdminAuth(false);
      }
    } catch {
      // ignore
    } finally {
      setSecLoading(false);
    }
  }, [secLimit, secOffset, secSeverity, secDecision, secCategory, secSearch]);

  // Fetch Audit Logs (Table D)
  const fetchAuditLogs = useCallback(async () => {
    if (!isManagementAuthenticated()) return;
    setAuditLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', auditLimit.toString());
      params.set('offset', auditOffset.toString());
      if (auditAction !== 'all') params.set('action', auditAction);
      if (auditActor !== 'all') params.set('actor', auditActor);

      const res = await adminFetch(`/api/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        let items = Array.isArray(data) ? data : (data.items || []);
        const total = typeof data.total === 'number' ? data.total : items.length;

        if (auditSearch.trim()) {
          const q = auditSearch.toLowerCase();
          items = items.filter(
            (log: any) =>
              log.id?.toLowerCase().includes(q) ||
              log.action?.toLowerCase().includes(q) ||
              log.actor?.toLowerCase().includes(q) ||
              log.path?.toLowerCase().includes(q) ||
              log.request_id?.toLowerCase().includes(q)
          );
        }

        setAuditLogs(items);
        setAuditTotal(total);
      } else if (res.status === 401) {
        setIsAdminAuth(false);
      }
    } catch {
      // ignore
    } finally {
      setAuditLoading(false);
    }
  }, [auditLimit, auditOffset, auditAction, auditActor, auditSearch]);

  // Fetch Gateway Requests (Table C)
  const fetchGatewayRequests = useCallback(async () => {
    if (!isManagementAuthenticated()) return;
    setGwLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', gwLimit.toString());
      params.set('offset', gwOffset.toString());
      if (gwDecision !== 'all') params.set('decision', gwDecision);

      const res = await adminFetch(`/api/gateway-requests?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        let items = Array.isArray(data) ? data : (data.items || []);
        const total = typeof data.total === 'number' ? data.total : items.length;

        if (gwSearch.trim()) {
          const q = gwSearch.toLowerCase();
          items = items.filter(
            (r: any) =>
              r.id?.toLowerCase().includes(q) ||
              r.request_id?.toLowerCase().includes(q) ||
              r.requestId?.toLowerCase().includes(q) ||
              r.model?.toLowerCase().includes(q) ||
              r.request_status?.toLowerCase().includes(q)
          );
        }

        setGatewayRequests(items);
        setGwTotal(total);
      } else if (res.status === 401) {
        setIsAdminAuth(false);
      }
    } catch {
      // ignore
    } finally {
      setGwLoading(false);
    }
  }, [gwLimit, gwOffset, gwDecision, gwSearch]);

  // Fetch System Health History (Table E)
  const fetchHealthHistory = useCallback(async () => {
    if (!isManagementAuthenticated()) return;
    setHealthLoading(true);
    try {
      const res = await adminFetch('/api/system-health/history?limit=50');
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data.items || []);
        setHealthHistory(items);
        setHealthTotal(data.total || items.length);
      } else if (res.status === 401) {
        setIsAdminAuth(false);
      }
    } catch {
      // ignore
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // Initial Data Load
  useEffect(() => {
    fetchOverviewTelemetry();
    if (isAdminAuth) {
      fetchSecurityEvents();
      fetchAuditLogs();
      fetchGatewayRequests();
      fetchHealthHistory();
    }
  }, [isAdminAuth, fetchOverviewTelemetry, fetchSecurityEvents, fetchAuditLogs, fetchGatewayRequests, fetchHealthHistory]);

  // Handle Event Inspection from Security Events or Audit Logs
  const handleInspectSecurityEvent = (ev: SecurityEventRecord) => {
    setInspectedEvent(ev);
    const reqId = ev.request_id || ev.requestId;

    // Search correlated gateway request
    if (reqId) {
      const matchedGw = gatewayRequests.find(
        (g) => g.requestId === reqId || g.request_id === reqId
      );
      setAssociatedGwReq(matchedGw || null);

      const matchedAudit = auditLogs.find(
        (a) => a.requestId === reqId || a.request_id === reqId
      );
      setAssociatedAudit(matchedAudit || null);
    } else {
      setAssociatedGwReq(null);
      setAssociatedAudit(null);
    }
  };

  const handleInspectAuditLog = (log: AuditLogRecord) => {
    // Map AuditLogRecord to SecurityEventRecord for forensic view
    const mappedEvent: SecurityEventRecord = {
      id: log.id,
      requestId: log.request_id || log.requestId,
      timestamp: log.created_at || log.createdAt || log.timestamp || new Date().toISOString(),
      title: `Audit Action: ${log.action}`,
      description: log.details || `Administrative HTTP ${log.http_method || log.httpMethod || 'POST'} ${log.path || '/v1/chat/completions'} executed by actor ${log.actor}.`,
      severity: (log.security_verdict || log.securityVerdict) === 'BLOCK' ? 'high' : 'info',
      decision: log.security_verdict || log.securityVerdict || 'ALLOW',
      threatCategory: log.action,
      detectionSource: 'audit_trail',
      modelUsed: log.model_alias || log.modelAlias || 'nvidia-chat',
      riskScore: (log.security_verdict || log.securityVerdict) === 'BLOCK' ? 85 : 10,
    };
    handleInspectSecurityEvent(mappedEvent);
  };

  const handleInspectGatewayRequest = (req: GatewayRequestRecord) => {
    const mappedEvent: SecurityEventRecord = {
      id: req.id,
      requestId: req.request_id || req.requestId,
      timestamp: req.timestamp,
      title: `Gateway Request: ${req.model} (${req.final_decision || req.finalDecision})`,
      description: `Inference completion request processed with ${req.rag_matches_count ?? req.ragMatchesCount ?? 0} RAG matches and ${req.gateway_latency_ms ?? req.gatewayLatencyMs ?? 18}ms gateway latency.`,
      severity: (req.final_decision || req.finalDecision) === 'BLOCK' ? 'high' : 'info',
      decision: (req.final_decision || req.finalDecision) as any,
      threatCategory: 'gateway_traffic',
      detectionSource: 'gateway_pipeline',
      modelUsed: req.model,
      riskScore: (req.final_decision || req.finalDecision) === 'BLOCK' ? 80 : 15,
    };
    handleInspectSecurityEvent(mappedEvent);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header with Relational Status & Clearance */}
      <AuditTelemetryHeader
        totalEvents={secTotal}
        totalAuditLogs={auditTotal}
        totalGatewayRequests={gwTotal}
        dbStatus={health?.database?.status || 'disconnected'}
        isDbConfigured={health?.database?.isConfigured ?? true}
        isAdminAuthenticated={isAdminAuth}
        loading={secLoading || auditLoading || gwLoading}
        onRefresh={() => {
          fetchOverviewTelemetry();
          if (isAdminAuth) {
            fetchSecurityEvents();
            fetchAuditLogs();
            fetchGatewayRequests();
            fetchHealthHistory();
          }
        }}
      />

      {/* Operations Overview Cards (Always Live) */}
      <OperationsOverviewCards
        stats={stats}
        health={health}
        totalSecEvents={secTotal}
      />

      {/* Primary Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-800 pb-3">
        {/* Tab 1: Security Event Explorer */}
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'events'
              ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30 shadow-sm'
              : 'bg-[#0E1420] text-gray-400 hover:text-white border border-gray-800/80'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          <span>Security Event Explorer</span>
          {isAdminAuth && secTotal > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-950/80 text-rose-300 font-mono border border-rose-800/60">
              {secTotal}
            </span>
          )}
        </button>

        {/* Tab 2: Administrative Audit Trail */}
        <button
          onClick={() => setActiveTab('audit_trail')}
          className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'audit_trail'
              ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30 shadow-sm'
              : 'bg-[#0E1420] text-gray-400 hover:text-white border border-gray-800/80'
          }`}
        >
          <History className="w-3.5 h-3.5 text-indigo-400" />
          <span>Administrative Audit Trail (Table D)</span>
          {isAdminAuth && auditTotal > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-950/80 text-indigo-300 font-mono border border-indigo-800/60">
              {auditTotal}
            </span>
          )}
        </button>

        {/* Tab 3: Gateway Request Telemetry */}
        <button
          onClick={() => setActiveTab('gateway_requests')}
          className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'gateway_requests'
              ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30 shadow-sm'
              : 'bg-[#0E1420] text-gray-400 hover:text-white border border-gray-800/80'
          }`}
        >
          <Radio className="w-3.5 h-3.5 text-[#14F195]" />
          <span>Gateway Request Telemetry (Table C)</span>
          {isAdminAuth && gwTotal > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-950/80 text-emerald-300 font-mono border border-emerald-800/60">
              {gwTotal}
            </span>
          )}
        </button>

        {/* Tab 4: System Health History */}
        <button
          onClick={() => setActiveTab('system_health')}
          className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
            activeTab === 'system_health'
              ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] border border-[#2DD4BF]/30 shadow-sm'
              : 'bg-[#0E1420] text-gray-400 hover:text-white border border-gray-800/80'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span>System Health Snapshots (Table E)</span>
          {isAdminAuth && healthHistory.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-950/80 text-cyan-300 font-mono border border-cyan-800/60">
              {healthHistory.length}
            </span>
          )}
        </button>
      </div>

      {/* Main Investigation Workspace Area */}
      {!isAdminAuth ? (
        <AdminAuthLockGate
          onUnlockSuccess={() => {
            setIsAdminAuth(true);
            fetchSecurityEvents();
            fetchAuditLogs();
            fetchGatewayRequests();
            fetchHealthHistory();
          }}
        />
      ) : (
        <>
          {/* TAB 1: Security Event Explorer */}
          {activeTab === 'events' && (
            <SecurityEventExplorer
              events={securityEvents}
              total={secTotal}
              limit={secLimit}
              offset={secOffset}
              onPageChange={setSecOffset}
              severityFilter={secSeverity}
              onSeverityFilterChange={(sev) => {
                setSecSeverity(sev);
                setSecOffset(0);
              }}
              decisionFilter={secDecision}
              onDecisionFilterChange={(dec) => {
                setSecDecision(dec);
                setSecOffset(0);
              }}
              categoryFilter={secCategory}
              onCategoryFilterChange={(cat) => {
                setSecCategory(cat);
                setSecOffset(0);
              }}
              search={secSearch}
              onSearchChange={setSecSearch}
              onInspectEvent={handleInspectSecurityEvent}
              loading={secLoading}
            />
          )}

          {/* TAB 2: Administrative Audit Trail */}
          {activeTab === 'audit_trail' && (
            <AuditTrailTable
              logs={auditLogs}
              total={auditTotal}
              limit={auditLimit}
              offset={auditOffset}
              onPageChange={setAuditOffset}
              actionFilter={auditAction}
              onActionFilterChange={(act) => {
                setAuditAction(act);
                setAuditOffset(0);
              }}
              actorFilter={auditActor}
              onActorFilterChange={(act) => {
                setAuditActor(act);
                setAuditOffset(0);
              }}
              search={auditSearch}
              onSearchChange={setAuditSearch}
              onInspectLog={handleInspectAuditLog}
              loading={auditLoading}
            />
          )}

          {/* TAB 3: Gateway Request Telemetry */}
          {activeTab === 'gateway_requests' && (
            <GatewayTelemetryTable
              requests={gatewayRequests}
              total={gwTotal}
              limit={gwLimit}
              offset={gwOffset}
              onPageChange={setGwOffset}
              decisionFilter={gwDecision}
              onDecisionFilterChange={(dec) => {
                setGwDecision(dec);
                setGwOffset(0);
              }}
              search={gwSearch}
              onSearchChange={setGwSearch}
              onInspectRequest={handleInspectGatewayRequest}
              loading={gwLoading}
            />
          )}

          {/* TAB 4: System Health History */}
          {activeTab === 'system_health' && (
            <SystemHealthHistoryTable
              history={healthHistory}
              total={healthTotal}
              loading={healthLoading}
              onRefresh={fetchHealthHistory}
            />
          )}
        </>
      )}

      {/* Deep Forensic Investigation Drawer / Modal */}
      <InvestigationWorkspaceDrawer
        event={inspectedEvent}
        onClose={() => setInspectedEvent(null)}
        associatedGatewayRequest={associatedGwReq}
        associatedAuditLog={associatedAudit}
      />
    </div>
  );
};
