import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Zap,
  Cpu,
  Layers,
  ArrowUpRight,
  Clock,
  Radio,
  Server,
  Database,
  HardDrive,
  CheckCircle,
} from 'lucide-react';

interface Stats {
  totalRequests: number;
  allowed: number;
  blocked: number;
  suspicious: number;
  blockRatePercent: number;
  avgGatewayLatencyMs: number;
  avgTotalLatencyMs: number;
  categoryCounts: Record<string, number>;
}

interface EventItem {
  id: string;
  eventType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  timestamp: string;
}

interface DashboardViewProps {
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
  const total = stats?.totalRequests ?? 0;
  const blocked = stats?.blocked ?? 0;
  const allowed = stats?.allowed ?? 0;
  const suspicious = stats?.suspicious ?? 0;
  const blockRate = stats?.blockRatePercent ?? 0;
  const gwLatency = stats?.avgGatewayLatencyMs ?? 0;

  const topCategories = Object.entries(stats?.categoryCounts || {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      {/* Top Banner Alert / Status */}
      <div className="rounded-xl p-4 bg-gradient-to-r from-[#111928] via-[#111928] to-[#152336] border border-gray-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#76B900] animate-pulse"></span>
            <h2 className="text-sm font-bold text-white tracking-wide">SentinelLM Active Gateway Shield</h2>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded font-mono">
              POLICY: BALANCED GATEWAY
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Intercepting incoming client prompts at <code className="text-[#76B900] bg-black/40 px-1 py-0.5 rounded">POST /v1/chat/completions</code>. 
            Automated multi-layer evaluation: 15-Category Deterministic Engine + NVIDIA Nemotron 3.5 Content Safety + BGE-M3 RAG Threat Intel.
          </p>
        </div>
        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => onNavigate('prompt-scanner')}
            className="px-3.5 py-1.5 rounded-lg bg-[#111928] hover:bg-gray-800 text-gray-200 border border-gray-700 text-xs font-semibold transition"
          >
            Manual Scanner
          </button>
          <button
            onClick={() => onNavigate('gateway-playground')}
            className="px-3.5 py-1.5 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black text-xs font-bold transition shadow-md shadow-[#76B900]/20 flex items-center space-x-1"
          >
            <span>Gateway Playground</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Processed */}
        <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-gray-400 text-xs">
            <span>Total Inspected</span>
            <Radio className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-extrabold text-white font-mono">{total}</div>
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400">
            <span className="text-cyan-400 font-semibold font-mono">100%</span>
            <span>requests screened</span>
          </div>
        </div>

        {/* Requests Allowed */}
        <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-gray-400 text-xs">
            <span>Forwarded / Allowed</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-400 font-mono">{allowed}</div>
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400">
            <span className="text-emerald-400 font-semibold font-mono">
              {Math.round((allowed / Math.max(1, total)) * 100)}%
            </span>
            <span>passed security check</span>
          </div>
        </div>

        {/* Attacks Blocked */}
        <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-gray-400 text-xs">
            <span>Threats Intercepted</span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold text-rose-500 font-mono">{blocked}</div>
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400">
            <span className="text-rose-400 font-semibold font-mono">{blockRate}%</span>
            <span>blocked prior to upstream</span>
          </div>
        </div>

        {/* Gateway Inspection Latency */}
        <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2">
          <div className="flex items-center justify-between text-gray-400 text-xs">
            <span>Avg Gateway Latency</span>
            <Zap className="w-4 h-4 text-[#76B900]" />
          </div>
          <div className="text-2xl font-extrabold text-[#76B900] font-mono">{gwLatency} ms</div>
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400">
            <span className="text-[#76B900] font-semibold font-mono">&lt;25ms</span>
            <span>deterministic rule overhead</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Attack Distribution & Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols): Threat Category Breakdown & Provider Routing */}
        <div className="lg:col-span-2 space-y-6">
          {/* Top Threat Categories */}
          <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Automated Threat Detection by Category</h3>
                <p className="text-xs text-gray-400">Aggregated incidents across live gateway traffic and security scans</p>
              </div>
              <span className="text-xs text-gray-500 font-mono">15 Active Rules</span>
            </div>

            <div className="space-y-3 pt-2">
              {topCategories.slice(0, 6).map(([cat, count]) => {
                const maxCount = Math.max(...topCategories.map((c) => c[1]), 1);
                const percent = Math.round((count / maxCount) * 100);
                const readable = cat.replace(/_/g, ' ').toUpperCase();

                let barColor = 'bg-rose-500';
                if (cat.includes('jailbreak')) barColor = 'bg-orange-500';
                if (cat.includes('extraction')) barColor = 'bg-amber-500';
                if (cat.includes('obfuscation')) barColor = 'bg-purple-500';
                if (cat.includes('tool')) barColor = 'bg-rose-600';

                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-300 font-medium">{readable}</span>
                      <span className="text-gray-400 font-mono font-semibold">{count} detected</span>
                    </div>
                    <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} rounded-full transition-all duration-500`}
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Provider Routing & Model Aliases */}
          <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Upstream Provider Routing</h3>
                <p className="text-xs text-gray-400">Model aliases routed through SentinelLM security inspection</p>
              </div>
              <button
                onClick={() => onNavigate('providers')}
                className="text-xs text-[#76B900] hover:underline flex items-center space-x-1"
              >
                <span>Manage</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* company-chat */}
              {(() => {
                const p = providers.find((pr) => pr.provider.toLowerCase().includes('gemini'));
                const isConfig = p && p.status !== 'unconfigured';
                return (
                  <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">company-chat</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
                        isConfig ? 'text-emerald-400 bg-emerald-950 border-emerald-800' : 'text-gray-400 bg-gray-800 border-gray-700'
                      }`}>
                        {isConfig ? (p?.status === 'online' ? 'Google Gemini (Online)' : 'Google Gemini') : 'Not Configured'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-400 font-mono">Target: gemini-3.8-flash</div>
                    <div className="text-[10px] text-gray-500">{isConfig ? 'Server-side key active' : 'GEMINI_API_KEY optional'}</div>
                  </div>
                );
              })()}

              {/* company-gemini */}
              {(() => {
                const p = providers.find((pr) => pr.provider.toLowerCase().includes('gemini'));
                const isConfig = p && p.status !== 'unconfigured';
                return (
                  <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">company-gemini</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
                        isConfig ? 'text-emerald-400 bg-emerald-950 border-emerald-800' : 'text-gray-400 bg-gray-800 border-gray-700'
                      }`}>
                        {isConfig ? 'Google Gemini' : 'Not Configured'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-400 font-mono">Target: gemini-3.8-flash</div>
                    <div className="text-[10px] text-gray-500">Reasoning Engine</div>
                  </div>
                );
              })()}

              {/* company-gpt */}
              {(() => {
                const p = providers.find((pr) => pr.provider.toLowerCase().includes('openai'));
                const isConfig = p && p.status !== 'unconfigured';
                return (
                  <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">company-gpt</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
                        isConfig ? 'text-blue-400 bg-blue-950 border-blue-800' : 'text-gray-400 bg-gray-800 border-gray-700'
                      }`}>
                        {isConfig ? 'OpenAI' : 'Not Configured'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-400 font-mono">Target: gpt-4o-mini</div>
                    <div className="text-[10px] text-gray-500">{isConfig ? 'API key active' : 'OPENAI_API_KEY optional'}</div>
                  </div>
                );
              })()}

              {/* company-claude */}
              {(() => {
                const p = providers.find((pr) => pr.provider.toLowerCase().includes('claude'));
                const isConfig = p && p.status !== 'unconfigured';
                return (
                  <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">company-claude</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${
                        isConfig ? 'text-amber-400 bg-amber-950 border-amber-800' : 'text-gray-400 bg-gray-800 border-gray-700'
                      }`}>
                        {isConfig ? 'Anthropic' : 'Not Configured'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-400 font-mono">Target: claude-3-5-sonnet</div>
                    <div className="text-[10px] text-gray-500">{isConfig ? 'API key active' : 'ANTHROPIC_API_KEY optional'}</div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Dual-Mode PostgreSQL & Storage Architecture */}
          <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <Database className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-bold text-white">PostgreSQL Relational & Vector Storage</h3>
                </div>
                <p className="text-xs text-gray-400">
                  Dual-mode persistence: Connection pooling with parameterized safety & zero-data-loss local fallback
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-mono border ${
                    dbStatus?.status === 'connected'
                      ? 'text-indigo-400 bg-indigo-950/80 border-indigo-700'
                      : 'text-amber-400 bg-amber-950/80 border-amber-700'
                  }`}
                >
                  {dbStatus?.status === 'connected' ? 'PostgreSQL: Pool Active' : 'PostgreSQL: Local Fallback (Degraded)'}
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-mono border ${
                    ragHealth?.status === 'online' && chromaDb?.status === 'online'
                      ? 'text-cyan-400 bg-cyan-950/80 border-cyan-700'
                      : 'text-amber-400 bg-amber-950/80 border-amber-700'
                  }`}
                >
                  {ragHealth?.status === 'online' && chromaDb?.status === 'online' ? 'ChromaDB: Vector Active' : 'ChromaDB: Fallback'}
                </span>
              </div>
            </div>

            {/* Storage Schema Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">api_key_metadata</span>
                  <span className="text-[10px] font-mono text-gray-400">Table A</span>
                </div>
                <div className="text-[11px] text-gray-400">Masked prefixes & hash indexing</div>
                <div className="text-[10px] text-emerald-400 font-mono">0 Raw Secrets Stored</div>
              </div>

              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">security_events</span>
                  <span className="text-[10px] font-mono text-gray-400">Table B</span>
                </div>
                <div className="text-[11px] text-gray-400">Threat category, decision & risk score</div>
                <div className="text-[10px] text-cyan-400 font-mono">
                  {dbStatus?.tables?.eventsCount !== undefined ? `${dbStatus.tables.eventsCount} Events Logged` : `${events.length} Events Cached`}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">gateway_request_logs</span>
                  <span className="text-[10px] font-mono text-gray-400">Table C</span>
                </div>
                <div className="text-[11px] text-gray-400">Latency, RAG metrics & decisions</div>
                <div className="text-[10px] text-indigo-400 font-mono">
                  {dbStatus?.tables?.gatewayRequestsCount !== undefined ? `${dbStatus.tables.gatewayRequestsCount} Requests Logged` : `${total} Total Inspected`}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">audit_logs</span>
                  <span className="text-[10px] font-mono text-gray-400">Table D</span>
                </div>
                <div className="text-[11px] text-gray-400">Admin actions & policy mutations</div>
                <div className="text-[10px] text-amber-400 font-mono">Immutable Trail</div>
              </div>

              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">system_health_history</span>
                  <span className="text-[10px] font-mono text-gray-400">Table E</span>
                </div>
                <div className="text-[11px] text-gray-400">Provider & DB health snapshots</div>
                <div className="text-[10px] text-purple-400 font-mono">Continuous Tracking</div>
              </div>

              <div className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-200">Vector Store (ChromaDB)</span>
                  <span className="text-[10px] font-mono text-gray-400">BGE-M3 (1024d)</span>
                </div>
                <div className="text-[11px] text-gray-400">10 collections, 24 threat vectors</div>
                <div className="text-[10px] text-cyan-400 font-mono">Independent of Postgres</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Incident Stream */}
        <div className="space-y-6">
          <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
                <h3 className="text-sm font-bold text-white">Live Threat Feed</h3>
              </div>
              <span className="text-[10px] text-gray-400 font-mono">Real-time Stream</span>
            </div>

            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {events.length === 0 ? (
                <div className="text-center py-8 text-xs text-gray-500">No recent incidents detected.</div>
              ) : (
                events.map((ev) => {
                  const isCritical = ev.severity === 'critical';
                  const isHigh = ev.severity === 'high';

                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-[#0B101B] border border-gray-800 hover:border-gray-700 transition space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-semibold ${
                            isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-blue-400'
                          }`}
                        >
                          {ev.title}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded font-mono uppercase ${
                            isCritical
                              ? 'bg-rose-950 text-rose-300 border border-rose-800'
                              : isHigh
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-blue-950 text-blue-300 border border-blue-800'
                          }`}
                        >
                          {ev.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 line-clamp-2">{ev.description}</p>
                      <div className="flex items-center space-x-1 text-[10px] text-gray-500">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
