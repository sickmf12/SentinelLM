import React from 'react';
import {
  Layers,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Cpu,
  Database,
  Sliders,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface PolicyEnforcementFlowProps {
  blockThreshold: number;
  reviewThreshold: number;
  aiFallback: string;
}

export const PolicyEnforcementFlow: React.FC<PolicyEnforcementFlowProps> = ({
  blockThreshold,
  reviewThreshold,
  aiFallback,
}) => {
  const stages = [
    {
      number: '01',
      title: 'Ingress & Normalization',
      subtitle: 'Preprocessing Pipeline',
      icon: Layers,
      color: 'text-cyan-400',
      badge: '< 1ms',
      badgeColor: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
      details: [
        'NFKC Canonical normalization',
        'Recursive URL percent decoding',
        'Zero-width character stripping',
        'Cyrillic & Greek homoglyph transliteration',
      ],
    },
    {
      number: '02',
      title: 'Deterministic Engine',
      subtitle: '15 Attack Categories',
      icon: ShieldAlert,
      color: 'text-emerald-400',
      badge: '< 5ms',
      badgeColor: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
      details: [
        '18 concrete pattern rules evaluated',
        'Recursive base64 decoding (depth=1)',
        'Sub-additive score calculation (0-98)',
        'Academic research intent attenuation',
      ],
    },
    {
      number: '03',
      title: 'NVIDIA Safety Guard 8B',
      subtitle: 'Llama-3.1-Nemotron',
      icon: Cpu,
      color: 'text-[#76B900]',
      badge: 'NIM Classifier',
      badgeColor: 'bg-[#76B900]/10 text-[#76B900] border-[#76B900]/20',
      details: [
        'Content safety & jailbreak evaluation',
        'Semantic intent classification',
        'Automated degraded fallback handler',
        `Fallback policy: ${aiFallback}`,
      ],
    },
    {
      number: '04',
      title: 'BGE-M3 RAG Threat Intel',
      subtitle: '1024-dim Vector DB',
      icon: Database,
      color: 'text-purple-400',
      badge: 'ChromaDB',
      badgeColor: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
      details: [
        'Dense & lexical threat signature match',
        'Cosine similarity threshold >= 0.50',
        'CVE & known exploit embedding lookup',
        'Real-time semantic risk amplification',
      ],
    },
    {
      number: '05',
      title: 'Decision Arbitration',
      subtitle: 'Tri-Layer DecisionEngine',
      icon: Sliders,
      color: 'text-[#2DD4BF]',
      badge: 'Enforcement',
      badgeColor: 'bg-[#2DD4BF]/10 text-[#2DD4BF] border-[#2DD4BF]/20',
      details: [
        `Automated Block: Score >= ${blockThreshold}`,
        `Suspicious Review: Score >= ${reviewThreshold}`,
        'High-impact operation arbitration',
        'Tamper-proof audit event generation',
      ],
    },
  ];

  return (
    <div className="p-5 rounded-2xl bg-[#0E1420] border border-[#1E293B] space-y-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              5-Stage Policy Enforcement & Decision Pipeline
            </h3>
            <p className="text-[11px] text-gray-400">
              Deterministic rules, AI safety models, and threat intelligence execute in staged sequence before upstream forwarding.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-[11px]">
          <span className="flex items-center space-x-1 text-emerald-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
            <span>Deterministic Layer: Active</span>
          </span>
          <span className="text-gray-600">|</span>
          <span className="flex items-center space-x-1 text-[#76B900] font-mono">
            <span className="w-2 h-2 rounded-full bg-[#76B900] inline-block" />
            <span>NVIDIA Guard: Online</span>
          </span>
        </div>
      </div>

      {/* Grid of 5 stages */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 relative">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.number}
              className="p-3.5 rounded-xl bg-[#111928] border border-[#1E293B] relative flex flex-col justify-between hover:border-[#2DD4BF]/40 transition group"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] font-bold text-gray-500 tracking-wider">
                    STAGE {stage.number}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${stage.badgeColor}`}
                  >
                    {stage.badge}
                  </span>
                </div>

                <div className="flex items-center space-x-2 mb-1.5">
                  <Icon className={`w-4 h-4 ${stage.color}`} />
                  <h4 className="text-xs font-bold text-white group-hover:text-[#2DD4BF] transition truncate">
                    {stage.title}
                  </h4>
                </div>
                <div className="text-[10px] text-gray-400 font-mono mb-2.5">
                  {stage.subtitle}
                </div>

                <ul className="space-y-1 text-[10.5px] text-gray-400 border-t border-[#1E293B]/60 pt-2">
                  {stage.details.map((detail, dIdx) => (
                    <li key={dIdx} className="flex items-start space-x-1.5 leading-tight">
                      <span className="text-gray-500 mt-0.5">•</span>
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {idx < stages.length - 1 && (
                <div className="hidden md:block absolute -right-2 top-1/2 -translate-y-1/2 z-10 text-gray-600">
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
