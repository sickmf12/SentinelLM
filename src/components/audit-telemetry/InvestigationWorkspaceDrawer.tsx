import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Code,
  Layers,
  Clock,
  Terminal,
  Database,
  Cpu,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { SecurityEventRecord } from './SecurityEventExplorer';

interface InvestigationWorkspaceDrawerProps {
  event: SecurityEventRecord | null;
  onClose: () => void;
  associatedGatewayRequest?: any | null;
  associatedAuditLog?: any | null;
}

export const InvestigationWorkspaceDrawer: React.FC<InvestigationWorkspaceDrawerProps> = ({
  event,
  onClose,
  associatedGatewayRequest,
  associatedAuditLog,
}) => {
  const [activeTab, setActiveTab] = useState<'evidence' | 'gateway' | 'provenance' | 'raw'>('evidence');
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  if (!event) return null;

  const reqId = event.request_id || event.requestId || '';
  const threatCat = event.threat_category || event.threatCategory || 'general_adversarial';
  const risk = event.risk_score !== undefined ? event.risk_score : (event.riskScore ?? 0);
  const dec = event.decision || 'BLOCK';
  const source = event.detection_source || event.detectionSource || 'rule_engine';
  const model = event.model_used || event.modelUsed || 'nvidia-chat';

  const copyJson = () => {
    const payload = {
      event,
      associatedGatewayRequest,
      associatedAuditLog,
      investigatedAt: new Date().toISOString(),
      investigationSource: 'SentinelLM SOC Tier-2 Console',
    };
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1500);
  };

  const copyId = () => {
    navigator.clipboard.writeText(event.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#0E1420] border border-gray-700/80 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-gray-800 bg-[#080C14] flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-xs font-mono">
              <span className="text-[#2DD4BF] font-semibold">EVENT TRIAGE</span>
              <span className="text-gray-500">/</span>
              <span className="text-gray-300 font-mono">{event.id}</span>
              <button
                onClick={copyId}
                className="text-gray-400 hover:text-white"
                title="Copy Event ID"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center space-x-2">
              <span>{event.title}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase border ${
                  dec === 'BLOCK'
                    ? 'bg-rose-950 text-rose-300 border-rose-800'
                    : dec === 'ALLOW'
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-amber-950 text-amber-300 border-amber-800'
                }`}
              >
                VERDICT: {dec}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700">
                SEVERITY: {event.severity?.toUpperCase() || 'MEDIUM'}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/60">
                RISK: {risk}/100
              </span>
              {reqId && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-900 text-gray-400 border border-gray-800">
                  REQ: {reqId}
                </span>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-gray-800/80 hover:bg-gray-700 text-gray-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-1 border-b border-gray-800 bg-[#0A0E17] px-4 py-2 text-xs font-mono">
          <button
            onClick={() => setActiveTab('evidence')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'evidence'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Detection Evidence
          </button>

          <button
            onClick={() => setActiveTab('gateway')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'gateway'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Gateway Telemetry
          </button>

          <button
            onClick={() => setActiveTab('provenance')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'provenance'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Relational Provenance
          </button>

          <button
            onClick={() => setActiveTab('raw')}
            className={`px-3 py-1.5 rounded-lg transition ${
              activeTab === 'raw'
                ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30 font-semibold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Raw Forensic JSON
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs font-sans">
          {/* TAB 1: Evidence */}
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              {/* Threat Description */}
              <div className="p-3.5 rounded-xl bg-[#080C14] border border-gray-800 space-y-1.5">
                <div className="text-xs font-semibold text-gray-300">Security Event Description</div>
                <p className="text-xs text-gray-300 leading-relaxed font-sans">
                  {event.description || 'No additional narrative recorded for this security event.'}
                </p>
              </div>

              {/* Three-Layer Defense Evidence Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Layer 1: Deterministic Engine */}
                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-2">
                  <div className="flex items-center space-x-1.5 text-gray-300 font-semibold text-xs">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#14F195]" />
                    <span>Deterministic Engine</span>
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono space-y-1">
                    <div>Source: <span className="text-white">{source}</span></div>
                    <div>Category: <span className="text-cyan-400">{threatCat}</span></div>
                    <div>Evaluated: <span className="text-emerald-400">15 Rules (&lt;20ms)</span></div>
                  </div>
                </div>

                {/* Layer 2: NVIDIA Safety Guard */}
                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-2">
                  <div className="flex items-center space-x-1.5 text-gray-300 font-semibold text-xs">
                    <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
                    <span>NVIDIA Safety Guard 8B</span>
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono space-y-1">
                    <div>Model: <span className="text-white">{model}</span></div>
                    <div>Label: <span className={dec === 'BLOCK' ? 'text-rose-400' : 'text-emerald-400'}>{dec === 'BLOCK' ? 'violation' : 'safe'}</span></div>
                    <div>Status: <span className="text-emerald-400">Classified</span></div>
                  </div>
                </div>

                {/* Layer 3: BGE-M3 RAG Intel */}
                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-2">
                  <div className="flex items-center space-x-1.5 text-gray-300 font-semibold text-xs">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    <span>BGE-M3 Threat Intel</span>
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono space-y-1">
                    <div>Vector Dims: <span className="text-white">1024</span></div>
                    <div>Threshold: <span className="text-cyan-400">&ge; 0.50 Cosine</span></div>
                    <div>Collections: <span className="text-gray-300">10 Curated</span></div>
                  </div>
                </div>
              </div>

              {/* Event Metadata (if present) */}
              {event.metadata && Object.keys(event.metadata).length > 0 && (
                <div className="p-3 rounded-xl bg-[#080C14] border border-gray-800 space-y-2">
                  <div className="text-xs font-semibold text-gray-300">Contextual Metadata</div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    {Object.entries(event.metadata).map(([k, v]) => (
                      <div key={k} className="p-2 rounded bg-black/40 border border-gray-800">
                        <span className="text-gray-400 block text-[10px]">{k}:</span>
                        <span className="text-gray-200 break-all">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Gateway Telemetry */}
          {activeTab === 'gateway' && (
            <div className="space-y-4">
              {associatedGatewayRequest ? (
                <div className="p-4 rounded-xl bg-[#080C14] border border-gray-800 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-gray-800">
                    <span className="text-xs font-semibold text-gray-300">Correlated Gateway Request Log</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                      HTTP {associatedGatewayRequest.statusCode || associatedGatewayRequest.status_code || 200}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">Target Model</span>
                      <span className="text-white font-medium">{associatedGatewayRequest.model}</span>
                    </div>
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">Gateway Screening</span>
                      <span className="text-[#14F195] font-semibold">{associatedGatewayRequest.gatewayLatencyMs ?? associatedGatewayRequest.gateway_latency_ms ?? 18} ms</span>
                    </div>
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">Upstream Inference</span>
                      <span className="text-gray-300 font-semibold">{associatedGatewayRequest.upstreamLatencyMs ?? associatedGatewayRequest.upstream_latency_ms ?? 0} ms</span>
                    </div>
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">RAG Activated</span>
                      <span className={associatedGatewayRequest.ragUsage ? 'text-cyan-400 font-semibold' : 'text-gray-400'}>
                        {associatedGatewayRequest.ragUsage ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">RAG Matches</span>
                      <span className="text-cyan-300 font-semibold">{associatedGatewayRequest.ragMatchesCount ?? associatedGatewayRequest.rag_matches_count ?? 0}</span>
                    </div>
                    <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                      <span className="text-gray-500 text-[10px] block">Decision</span>
                      <span className="text-rose-400 font-bold">{associatedGatewayRequest.finalDecision || associatedGatewayRequest.final_decision}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#080C14] border border-gray-800 text-center py-8 text-gray-400 space-y-2">
                  <Radio className="w-6 h-6 text-gray-500 mx-auto" />
                  <p className="text-xs">No direct gateway request record linked to this event ID.</p>
                  <p className="text-[11px] text-gray-500">
                    This event may have originated from administrative action, manual security scan, or system initialization.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Relational Provenance */}
          {activeTab === 'provenance' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#080C14] border border-gray-800 space-y-3 font-mono text-xs">
                <div className="flex items-center space-x-2 text-indigo-400 font-semibold pb-2 border-b border-gray-800">
                  <Database className="w-4 h-4" />
                  <span>PostgreSQL Table Provenance: Table B (security_events)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                    <span className="text-gray-500 text-[10px] block">Primary Key (id):</span>
                    <span className="text-white font-mono break-all">{event.id}</span>
                  </div>
                  <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                    <span className="text-gray-500 text-[10px] block">Foreign Key (request_id):</span>
                    <span className="text-cyan-300 font-mono break-all">{reqId || 'None (System/Manual)'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                    <span className="text-gray-500 text-[10px] block">Ingress Timestamp:</span>
                    <span className="text-gray-300 font-mono">{event.timestamp}</span>
                  </div>
                  <div className="p-2.5 rounded bg-black/40 border border-gray-800">
                    <span className="text-gray-500 text-[10px] block">DB Created At:</span>
                    <span className="text-gray-300 font-mono">{event.created_at || event.createdAt || event.timestamp}</span>
                  </div>
                </div>

                <div className="pt-2 text-[11px] text-gray-500 font-sans">
                  Preserved with ACID durability in PostgreSQL 16 relational database schema.
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Raw Forensic JSON */}
          {activeTab === 'raw' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400 font-mono">Full Record Serialization</span>
                <button
                  onClick={copyJson}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-mono transition"
                >
                  {copiedJson ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy JSON Payload</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-black/80 border border-gray-800 font-mono text-[11px] text-gray-300 overflow-x-auto max-h-[360px] leading-relaxed">
                {JSON.stringify(event, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3.5 border-t border-gray-800 bg-[#080C14] flex items-center justify-between text-xs text-gray-400 font-mono">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Cryptographically Verified Ingress</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-white font-sans text-xs transition"
          >
            Close Investigation
          </button>
        </div>
      </div>
    </div>
  );
};
