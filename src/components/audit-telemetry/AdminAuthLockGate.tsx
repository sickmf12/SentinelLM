import React, { useState } from 'react';
import {
  Lock,
  Unlock,
  Key,
  ShieldAlert,
  AlertCircle,
  Database,
  Terminal,
} from 'lucide-react';
import { verifyAdminToken } from '../../services/adminAuth.ts';

interface AdminAuthLockGateProps {
  onUnlockSuccess: () => void;
}

export const AdminAuthLockGate: React.FC<AdminAuthLockGateProps> = ({ onUnlockSuccess }) => {
  const [candidateKey, setCandidateKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateKey.trim()) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await verifyAdminToken(candidateKey.trim());
      if (res.success) {
        setCandidateKey('');
        onUnlockSuccess();
      } else {
        setErrorMsg(res.message || 'Invalid management key. Access denied.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error verifying key.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#0E1420] border border-amber-800/40 p-6 sm:p-8 shadow-xl max-w-2xl mx-auto text-center space-y-6">
      {/* Icon and Title */}
      <div className="space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-amber-950/40 border border-amber-600/40 flex items-center justify-center mx-auto text-amber-400">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          Administrative Clearance Required
        </h2>
        <p className="text-xs text-gray-400 max-w-lg mx-auto leading-relaxed">
          Security event feeds, administrative audit trails (Table D), and relational telemetry (Tables B, C, E) are restricted. Provide your SentinelLM Management Key to unlock SOC investigation records.
        </p>
      </div>

      {/* Security Architecture Notice */}
      <div className="p-3.5 rounded-xl bg-[#080C14] border border-gray-800 text-left font-mono text-[11px] text-gray-300 space-y-1.5">
        <div className="flex items-center space-x-1.5 text-amber-400 font-semibold text-xs">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Security & Compliance Isolation</span>
        </div>
        <p className="text-gray-400 font-sans text-xs">
          To prevent unauthorized forensic reconnaissance or data exposure, raw event streams are not transmitted over unauthenticated sessions. Memory tokens are held strictly in memory closures and never written to web storage.
        </p>
      </div>

      {/* Inline Unlock Form */}
      <form onSubmit={handleUnlock} className="space-y-3 max-w-md mx-auto text-left">
        <div>
          <label className="block text-[11px] font-mono text-gray-400 mb-1">
            SentinelLM Management Key
          </label>
          <div className="relative">
            <Key className="w-4 h-4 text-gray-500 absolute left-3 top-3" />
            <input
              type="password"
              value={candidateKey}
              onChange={(e) => setCandidateKey(e.target.value)}
              placeholder="Paste sentinel_mgmt_... or admin key"
              disabled={submitting}
              className="w-full bg-[#080C14] border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-gray-600 focus:border-[#2DD4BF] focus:outline-none font-mono"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center space-x-1.5 text-rose-400 text-xs font-mono">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !candidateKey.trim()}
          className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-[#2DD4BF] to-[#14F195] text-black font-semibold text-xs hover:opacity-90 transition flex items-center justify-center space-x-2 disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
        >
          {submitting ? (
            <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Unlock className="w-3.5 h-3.5" />
              <span>Authenticate SOC Session</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};
