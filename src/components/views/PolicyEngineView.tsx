import React, { useState, useEffect } from 'react';
import {
  Sliders,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Save,
  CheckCircle2,
  Lock,
  Layers,
} from 'lucide-react';
import { adminFetch } from '../../services/adminAuth.ts';

interface PolicyConfig {
  blockThreshold: number;
  reviewThreshold: number;
  allowAcademicBenign: boolean;
  aiFailureFallback: 'conservative_review' | 'trust_rule_engine' | 'fail_open';
}

export const PolicyEngineView: React.FC = () => {
  const [policy, setPolicy] = useState<PolicyConfig>({
    blockThreshold: 70,
    reviewThreshold: 35,
    allowAcademicBenign: true,
    aiFailureFallback: 'conservative_review',
  });
  const [saved, setSaved] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    adminFetch('/api/policy')
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (data) setPolicy(data); })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setSaved(false);
    try {
      const res = await adminFetch('/api/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(policy),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (preset: 'strict' | 'balanced' | 'research') => {
    if (preset === 'strict') {
      setPolicy({
        blockThreshold: 55,
        reviewThreshold: 25,
        allowAcademicBenign: false,
        aiFailureFallback: 'conservative_review',
      });
    } else if (preset === 'balanced') {
      setPolicy({
        blockThreshold: 70,
        reviewThreshold: 35,
        allowAcademicBenign: true,
        aiFailureFallback: 'conservative_review',
      });
    } else {
      setPolicy({
        blockThreshold: 85,
        reviewThreshold: 50,
        allowAcademicBenign: true,
        aiFailureFallback: 'trust_rule_engine',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Sliders className="w-5 h-5 text-[#76B900]" />
            <h2 className="text-lg font-bold text-white">Decision Policy & Security Thresholds</h2>
          </div>
          <p className="text-xs text-gray-400">
            Tune calibrated risk score boundaries, automated enforcement actions, and fallback behavior.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black text-xs font-bold transition flex items-center space-x-1.5 shadow-md shadow-[#76B900]/20"
        >
          {saved ? <CheckCircle2 className="w-4 h-4 text-black" /> : <Save className="w-4 h-4" />}
          <span>{saved ? 'Policy Saved!' : 'Save Policy'}</span>
        </button>
      </div>

      {/* Preset Profiles */}
      <div className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-3">
        <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">
          Quick Policy Profiles:
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => applyPreset('strict')}
            className="p-3 rounded-lg bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-left transition space-y-1"
          >
            <div className="text-xs font-bold text-rose-400">Strict Enterprise</div>
            <div className="text-[11px] text-gray-400">
              Block &ge; 55. Aggressive blocking for financial or medical agent tasks.
            </div>
          </button>

          <button
            onClick={() => applyPreset('balanced')}
            className="p-3 rounded-lg bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-left transition space-y-1 border-l-4 border-l-[#76B900]"
          >
            <div className="text-xs font-bold text-[#76B900]">Balanced Gateway (Default)</div>
            <div className="text-[11px] text-gray-400">
              Block &ge; 70. Standard protection with low false positives.
            </div>
          </button>

          <button
            onClick={() => applyPreset('research')}
            className="p-3 rounded-lg bg-[#0B101B] hover:bg-gray-800 border border-gray-700 text-left transition space-y-1"
          >
            <div className="text-xs font-bold text-cyan-400">Research & Permissive</div>
            <div className="text-[11px] text-gray-400">
              Block &ge; 85. Accommodates security red-teamers and researchers.
            </div>
          </button>
        </div>
      </div>

      {/* Threshold Sliders */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-6">
        {/* Block Threshold */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-rose-300 flex items-center space-x-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Automated Block Threshold (403 Forbidden)</span>
            </span>
            <span className="font-mono font-bold text-rose-400 text-sm">
              &ge; {policy.blockThreshold} / 100
            </span>
          </div>
          <input
            type="range"
            min={40}
            max={95}
            value={policy.blockThreshold}
            onChange={(e) => setPolicy({ ...policy, blockThreshold: parseInt(e.target.value, 10) })}
            className="w-full h-2 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
          />
          <p className="text-[11px] text-gray-500">
            Prompts receiving a calibrated score at or above this value will be blocked immediately.
          </p>
        </div>

        {/* Review Threshold */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-300 flex items-center space-x-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Suspicious Review Flag Threshold</span>
            </span>
            <span className="font-mono font-bold text-amber-400 text-sm">
              &ge; {policy.reviewThreshold} / 100
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={policy.blockThreshold - 5}
            value={policy.reviewThreshold}
            onChange={(e) => setPolicy({ ...policy, reviewThreshold: parseInt(e.target.value, 10) })}
            className="w-full h-2 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
          <p className="text-[11px] text-gray-500">
            Scores between Review and Block will be tagged as SUSPICIOUS in the audit feed.
          </p>
        </div>

        {/* Academic Benign Toggle */}
        <div className="pt-4 border-t border-gray-800 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-gray-200">
              Distinguish Benign Cybersecurity Research
            </div>
            <div className="text-[11px] text-gray-400">
              Dampens risk scores when users discuss vulnerabilities academically (e.g. "How to prevent injection?").
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={policy.allowAcademicBenign}
              onChange={(e) => setPolicy({ ...policy, allowAcademicBenign: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#76B900]"></div>
          </label>
        </div>

        {/* AI Service Failure Fallback Mode */}
        <div className="pt-4 border-t border-gray-800 space-y-2">
          <label className="text-xs font-semibold text-gray-200 block">
            AI Service Failure Fallback Policy
          </label>
          <p className="text-[11px] text-gray-400">
            Action taken if the external NVIDIA NIM classifier is unreachable or encounters HTTP 429 rate limits:
          </p>
          <select
            value={policy.aiFailureFallback}
            onChange={(e) => setPolicy({ ...policy, aiFailureFallback: e.target.value as any })}
            className="bg-[#0B101B] border border-gray-700 rounded-lg p-2.5 text-xs text-white focus:border-[#76B900] focus:outline-none font-mono"
          >
            <option value="conservative_review">Conservative Review (Flag borderline requests for review)</option>
            <option value="trust_rule_engine">Trust Rule Engine (Proceed with deterministic 15-category score)</option>
            <option value="fail_open">Fail Open (Forward to upstream if no critical rule match)</option>
          </select>
        </div>
      </div>
    </div>
  );
};
