import React from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  Activity,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import { ClientApiKey, GATEWAY_MODELS } from './types.ts';

interface CredentialInspectorProps {
  apiKey: ClientApiKey | null;
}

export const CredentialInspector: React.FC<CredentialInspectorProps> = ({ apiKey }) => {
  if (!apiKey) {
    return (
      <div className="p-8 rounded-2xl bg-[#0E1420] border border-[#1E293B] text-center text-gray-500 text-xs">
        Select a registered credential from the registry to inspect its lifecycle and access boundaries.
      </div>
    );
  }

  const isWildcard = !apiKey.allowedModels || apiKey.allowedModels.includes('*');
  const isActive = apiKey.status === 'active';

  // 4 Lifecycle stages
  const lifecycleStages = [
    {
      stage: '01',
      title: 'Provisioned',
      desc: 'Salted SHA-256 hash created',
      status: 'completed',
    },
    {
      stage: '02',
      title: 'Ingress Active',
      desc: 'Bearer token RFC-6750 validated',
      status: isActive ? 'active' : 'completed',
    },
    {
      stage: '03',
      title: 'Policy Boundary',
      desc: isWildcard ? 'Full model scope (*)' : `${apiKey.allowedModels.length} scoped models`,
      status: isActive ? 'active' : 'completed',
    },
    {
      stage: '04',
      title: isActive ? 'Healthy / Enforcing' : 'Revoked / Intercepted',
      desc: isActive ? 'No security violations' : 'Immediate HTTP 401 on ingress',
      status: isActive ? 'healthy' : 'revoked',
    },
  ];

  return (
    <div className="rounded-2xl bg-[#0E1420] border border-[#1E293B] p-5 space-y-5 shadow-sm">
      {/* Inspector Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-white tracking-wide">
                Credential Lifecycle & Boundary Inspector
              </h3>
              <span className="font-mono text-[10px] text-gray-400">
                [{apiKey.id}]
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              Inspecting authorization state, cryptographic integrity, and allowed upstream models.
            </p>
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border inline-flex items-center space-x-1.5 ${
            isActive
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isActive ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
            }`}
          />
          <span>{isActive ? 'INGRESS AUTHORIZED' : 'ACCESS REVOKED'}</span>
        </span>
      </div>

      {/* Credential Lifecycle Visualization (Editorial & Architectural) */}
      <div className="space-y-2">
        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block font-mono">
          Credential Lifecycle Pipeline
        </span>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 relative">
          {lifecycleStages.map((st, idx) => {
            const isLast = idx === lifecycleStages.length - 1;
            return (
              <div
                key={st.stage}
                className={`p-3 rounded-xl border relative transition ${
                  st.status === 'revoked'
                    ? 'bg-rose-950/20 border-rose-500/40 text-rose-300'
                    : st.status === 'healthy'
                    ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                    : st.status === 'active'
                    ? 'bg-[#111928] border-[#2DD4BF]/50 text-white'
                    : 'bg-[#080C14] border-[#1E293B] text-gray-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono text-gray-500 font-bold">
                    STAGE {st.stage}
                  </span>
                  {st.status === 'revoked' ? (
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  )}
                </div>

                <div className="text-xs font-bold text-white mb-0.5 truncate">
                  {st.title}
                </div>
                <div className="text-[10px] text-gray-400 font-sans leading-tight">
                  {st.desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Access Boundary Matrix */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider font-mono">
            Model Scope Boundary Matrix
          </span>
          <span className="text-[11px] font-mono text-gray-400">
            {isWildcard ? 'Unrestricted Gateway Scope (*)' : 'Selective Role-Based Boundary'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {GATEWAY_MODELS.filter((m) => m.id !== '*').map((model) => {
            const isAllowed = isWildcard || (apiKey.allowedModels && apiKey.allowedModels.includes(model.id));

            return (
              <div
                key={model.id}
                className={`p-2.5 rounded-xl border flex items-center justify-between transition ${
                  isAllowed
                    ? 'bg-[#111928] border-emerald-500/30'
                    : 'bg-[#080C14] border-[#1E293B] opacity-60'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xs font-mono font-bold text-white truncate">
                      {model.id}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-400 font-sans truncate">
                    {model.name}
                  </div>
                </div>

                <div className="shrink-0">
                  {isAllowed ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                      GRANTED
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-gray-800 text-gray-500 border border-gray-700">
                      RESTRICTED
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cryptographic & Storage Guarantees */}
      <div className="p-3.5 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-2 text-xs font-mono">
        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider block">
          Cryptographic Integrity & Defense Architecture
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-gray-300">
          <div className="flex items-center space-x-1.5">
            <span className="text-[#2DD4BF] font-bold">✓</span>
            <span>SHA-256 Salted Ingress Hash</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="text-[#2DD4BF] font-bold">✓</span>
            <span>Zero Raw Secret Retention</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="text-[#2DD4BF] font-bold">✓</span>
            <span>60 req/min Sliding Window Limit</span>
          </div>
        </div>
      </div>
    </div>
  );
};
