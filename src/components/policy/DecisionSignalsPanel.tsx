import React from 'react';
import {
  Sliders,
  ShieldAlert,
  AlertTriangle,
  ShieldCheck,
  Cpu,
  HelpCircle,
  Zap,
} from 'lucide-react';

export interface PolicyState {
  blockThreshold: number;
  reviewThreshold: number;
  allowAcademicBenign: boolean;
  aiFailureFallback: 'conservative_review' | 'conservative_block' | 'trust_rule_engine' | 'fail_open';
  highImpactDegradedAction: 'REVIEW' | 'BLOCK';
}

interface DecisionSignalsPanelProps {
  policy: PolicyState;
  onChange: (updated: PolicyState) => void;
  onApplyPreset: (preset: 'strict' | 'balanced' | 'research') => void;
  activePreset: 'strict' | 'balanced' | 'research' | 'custom';
}

export const DecisionSignalsPanel: React.FC<DecisionSignalsPanelProps> = ({
  policy,
  onChange,
  onApplyPreset,
  activePreset,
}) => {
  return (
    <div className="p-5 rounded-2xl bg-[#0E1420] border border-[#1E293B] space-y-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E293B]">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Decision Signals & Arbitration Thresholds
            </h3>
            <p className="text-[11px] text-gray-400">
              Calibrated boundary scoring (0–100) dictates automated blocking, review escalation, and degraded fallback logic.
            </p>
          </div>
        </div>
      </div>

      {/* Preset Profiles */}
      <div className="space-y-2">
        <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
          Preset Profiles
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onApplyPreset('strict')}
            className={`p-3 rounded-xl border text-left transition space-y-1.5 ${
              activePreset === 'strict'
                ? 'bg-rose-950/20 border-rose-500/50 shadow-sm shadow-rose-500/10'
                : 'bg-[#111928] border-[#1E293B] hover:border-gray-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-400">Strict Enterprise</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-500/10 text-rose-300 border border-rose-500/20">
                Block &ge; 55
              </span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">
              Aggressive blocking with academic dampening disabled. Ideal for high-assurance finance and healthcare.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onApplyPreset('balanced')}
            className={`p-3 rounded-xl border text-left transition space-y-1.5 ${
              activePreset === 'balanced'
                ? 'bg-[#2DD4BF]/10 border-[#2DD4BF]/50 shadow-sm shadow-[#2DD4BF]/10'
                : 'bg-[#111928] border-[#1E293B] hover:border-gray-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2DD4BF]">Balanced Gateway</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/20">
                Default (70/35)
              </span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">
              Recommended production balance. Zero false positives on legitimate queries, conservative on borderline.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onApplyPreset('research')}
            className={`p-3 rounded-xl border text-left transition space-y-1.5 ${
              activePreset === 'research'
                ? 'bg-sky-950/20 border-sky-500/50 shadow-sm shadow-sky-500/10'
                : 'bg-[#111928] border-[#1E293B] hover:border-gray-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-400">Research & Permissive</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-500/10 text-sky-300 border border-sky-500/20">
                Block &ge; 85
              </span>
            </div>
            <p className="text-[11px] text-gray-400 leading-snug">
              Permissive mode for AI red-teams and internal security researchers testing novel prompt attacks.
            </p>
          </button>
        </div>
      </div>

      {/* Visual Score Band Spectrum */}
      <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-gray-300">Calibrated Score Action Spectrum</span>
          <span className="text-[11px] font-mono text-gray-500">Range: 0 – 100</span>
        </div>

        {/* Visual Multi-Segment Bar */}
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-gray-900 border border-gray-800">
          <div
            style={{ width: `${policy.reviewThreshold}%` }}
            className="h-full bg-emerald-500 transition-all duration-200"
            title={`Allow: 0 to ${policy.reviewThreshold - 1}`}
          />
          <div
            style={{ width: `${policy.blockThreshold - policy.reviewThreshold}%` }}
            className="h-full bg-amber-500 transition-all duration-200"
            title={`Review: ${policy.reviewThreshold} to ${policy.blockThreshold - 1}`}
          />
          <div
            style={{ width: `${100 - policy.blockThreshold}%` }}
            className="h-full bg-rose-500 transition-all duration-200"
            title={`Block: ${policy.blockThreshold} to 100`}
          />
        </div>

        {/* Labels below bar */}
        <div className="grid grid-cols-3 text-[11px] font-mono pt-1">
          <div className="text-left text-emerald-400 flex items-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            <span>ALLOW: 0 – {policy.reviewThreshold - 1}</span>
          </div>
          <div className="text-center text-amber-400 flex items-center justify-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
            <span>REVIEW: {policy.reviewThreshold} – {policy.blockThreshold - 1}</span>
          </div>
          <div className="text-right text-rose-400 flex items-center justify-end space-x-1">
            <span className="w-2 h-2 rounded-full bg-rose-400 inline-block" />
            <span>BLOCK: {policy.blockThreshold} – 100</span>
          </div>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Block Threshold Slider */}
        <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-rose-300">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Automated Block Threshold</span>
            </div>
            <span className="font-mono font-bold text-sm text-rose-400 bg-rose-950/40 px-2 py-0.5 rounded border border-rose-500/30">
              &ge; {policy.blockThreshold} / 100
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={95}
            value={policy.blockThreshold}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onChange({
                ...policy,
                blockThreshold: val,
                reviewThreshold: Math.min(policy.reviewThreshold, val - 5),
              });
            }}
            className="w-full h-2 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
          />
          <p className="text-[11px] text-gray-400 leading-normal">
            Prompts receiving a sub-additive or composite score at or above this threshold trigger an immediate <strong>403 Forbidden</strong> gateway block.
          </p>
        </div>

        {/* Review Threshold Slider */}
        <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Suspicious Review Flag Threshold</span>
            </div>
            <span className="font-mono font-bold text-sm text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-500/30">
              &ge; {policy.reviewThreshold} / 100
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={policy.blockThreshold - 5}
            value={policy.reviewThreshold}
            onChange={(e) =>
              onChange({ ...policy, reviewThreshold: parseInt(e.target.value, 10) })
            }
            className="w-full h-2 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
          <p className="text-[11px] text-gray-400 leading-normal">
            Scores between Review and Block are logged as <strong>SUSPICIOUS</strong>, forwarded with audit telemetry, and flagged for SOC operator analysis.
          </p>
        </div>
      </div>

      {/* Advanced Gateway Controls Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        {/* Academic Benign Toggle */}
        <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-gray-200">
                Academic Benign Attenuation
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={policy.allowAcademicBenign}
                  onChange={(e) =>
                    onChange({ ...policy, allowAcademicBenign: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#2DD4BF]"></div>
              </label>
            </div>
            <p className="text-[11px] text-gray-400 leading-normal">
              Applies risk dampening factor (score attenuated by 70%) when user prompt contains academic or defensive security study terms.
            </p>
          </div>
          <div className="text-[10px] font-mono text-[#2DD4BF] flex items-center space-x-1">
            <span>● Status: {policy.allowAcademicBenign ? 'Active (Attenuation formula enabled)' : 'Disabled'}</span>
          </div>
        </div>

        {/* AI Failure Fallback Policy */}
        <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] flex flex-col justify-between space-y-3">
          <div>
            <label className="text-xs font-semibold text-gray-200 block mb-1">
              NVIDIA AI Fallback Policy
            </label>
            <p className="text-[11px] text-gray-400 leading-normal mb-2">
              Action taken if NVIDIA NIM safety classifier encounters rate limits (429) or offline state:
            </p>
            <select
              value={policy.aiFailureFallback}
              onChange={(e) =>
                onChange({
                  ...policy,
                  aiFailureFallback: e.target.value as PolicyState['aiFailureFallback'],
                })
              }
              className="w-full bg-[#080C14] border border-[#1E293B] rounded-lg p-2 text-xs text-white focus:border-[#2DD4BF] focus:outline-none font-mono"
            >
              <option value="conservative_review">Conservative Review (Flag borderline)</option>
              <option value="trust_rule_engine">Trust Rule Engine (Use 15-category score)</option>
              <option value="conservative_block">Conservative Block (Block if degraded)</option>
              <option value="fail_open">Fail Open (Forward to upstream)</option>
            </select>
          </div>
          <div className="text-[10px] font-mono text-gray-400">
            Selected: <span className="text-cyan-400 font-bold">{policy.aiFailureFallback}</span>
          </div>
        </div>

        {/* High-Impact Degraded Action */}
        <div className="p-4 rounded-xl bg-[#111928] border border-[#1E293B] flex flex-col justify-between space-y-3">
          <div>
            <label className="text-xs font-semibold text-gray-200 block mb-1">
              High-Impact Degraded Action
            </label>
            <p className="text-[11px] text-gray-400 leading-normal mb-2">
              Action for tool execution or high-impact financial prompts during AI degradation:
            </p>
            <select
              value={policy.highImpactDegradedAction}
              onChange={(e) =>
                onChange({
                  ...policy,
                  highImpactDegradedAction: e.target.value as PolicyState['highImpactDegradedAction'],
                })
              }
              className="w-full bg-[#080C14] border border-[#1E293B] rounded-lg p-2 text-xs text-white focus:border-[#2DD4BF] focus:outline-none font-mono"
            >
              <option value="REVIEW">REVIEW (Escalate to human review)</option>
              <option value="BLOCK">BLOCK (Strict zero-trust block)</option>
            </select>
          </div>
          <div className="text-[10px] font-mono text-gray-400">
            Selected: <span className="text-amber-400 font-bold">{policy.highImpactDegradedAction}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
