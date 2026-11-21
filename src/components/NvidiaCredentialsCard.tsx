import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Trash2,
  PlayCircle,
  Cpu,
  Zap,
  Activity,
  Server,
  Info,
} from 'lucide-react';

export interface NvidiaCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'unconfigured';
  maskedKey?: string;
  updatedAt?: string;
  source: 'encrypted_storage' | 'environment' | 'none';
}

export interface ModelProbeResult {
  ok: boolean;
  status: 'online' | 'offline' | 'unconfigured';
  httpStatus?: number;
  latencyMs: number;
  message?: string;
  model: string;
}

export interface NvidiaTripleTestResult {
  isConfigured: boolean;
  timestamp: string;
  models: {
    lightning?: ModelProbeResult;
    contentSafety?: ModelProbeResult;
    safetyGuard8b?: ModelProbeResult;
  };
}

export const NvidiaCredentialsCard: React.FC<{ onStatusChange?: () => void }> = ({ onStatusChange }) => {
  const [statusData, setStatusData] = useState<NvidiaCredentialStatus | null>(null);
  const [inputKey, setInputKey] = useState<string>('');
  const [showInputKey, setShowInputKey] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [testingAll, setTestingAll] = useState<boolean>(false);
  const [testingModelKey, setTestingModelKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showOverwriteConfirm, setShowOverwriteConfirm] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [testResults, setTestResults] = useState<NvidiaTripleTestResult | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/config/nvidia');
      if (res.ok) {
        const data = await res.json();
        setStatusData(data);
      }
    } catch (err) {
      console.error('Failed to fetch NVIDIA status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSaveKey = async (confirmOverwrite = false) => {
    if (!inputKey || !inputKey.trim()) {
      setErrorMsg('Please enter an NVIDIA API Key (e.g. nvapi-...).');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/config/nvidia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: inputKey.trim(),
          confirmOverwrite,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setShowOverwriteConfirm(true);
        setErrorMsg('An active NVIDIA API key is already configured. Please confirm overwrite.');
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error?.message || 'Failed to save NVIDIA API Key.');
        return;
      }

      setSuccessMsg('NVIDIA API Key securely encrypted with AES-256-GCM and persisted.');
      setInputKey('');
      setShowInputKey(false);
      setShowOverwriteConfirm(false);
      await fetchStatus();
      if (onStatusChange) onStatusChange();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveKey = async () => {
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/config/nvidia', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg('NVIDIA API Key removed. Classifiers will run in degraded rule-based mode.');
        setShowDeleteConfirm(false);
        setInputKey('');
        setTestResults(null);
        await fetchStatus();
        if (onStatusChange) onStatusChange();
      } else {
        setErrorMsg(data.error?.message || 'Failed to remove key.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRunAllProbes = async () => {
    setTestingAll(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/config/nvidia/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const data: NvidiaTripleTestResult = await res.json();
        setTestResults(data);
      } else {
        const err = await res.json();
        setErrorMsg(err.error?.message || 'Failed to test NVIDIA models.');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setTestingAll(false);
    }
  };

  const handleTestSingleModel = async (modelType: 'lightning' | 'contentSafety' | 'safetyGuard8b') => {
    setTestingModelKey(modelType);
    setErrorMsg(null);
    try {
      let body = {};
      if (modelType === 'lightning') {
        body = { providerId: 'nvidia', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' };
      } else if (modelType === 'contentSafety') {
        body = { providerId: 'nvidia_classifier', model: 'nvidia/nemotron-3.5-content-safety' };
      } else {
        body = { providerId: 'llama_guard', model: 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3' };
      }

      const res = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const singleRes: ModelProbeResult = await res.json();
      setTestResults((prev) => ({
        isConfigured: statusData?.isConfigured ?? false,
        timestamp: new Date().toISOString(),
        models: {
          ...(prev?.models || {}),
          [modelType]: singleRes,
        },
      }));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setTestingModelKey(null);
    }
  };

  const renderProbeBadge = (res?: ModelProbeResult) => {
    if (!res) {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-gray-800 text-gray-400 border border-gray-700">
          Not Tested
        </span>
      );
    }

    if (res.ok && res.status === 'online') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center space-x-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>Online ({res.latencyMs}ms)</span>
        </span>
      );
    }

    const httpCode = res.httpStatus ? `HTTP ${res.httpStatus}` : 'Error';
    return (
      <span className="text-[10px] px-2 py-0.5 rounded font-mono uppercase bg-rose-950 text-rose-300 border border-rose-800 flex items-center space-x-1">
        <XCircle className="w-2.5 h-2.5 text-rose-400" />
        <span>Failed ({httpCode})</span>
      </span>
    );
  };

  return (
    <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden shadow-lg">
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0E1524]">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-[#76B900]/10 border border-[#76B900]/30 text-[#76B900]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-white">NVIDIA NIM Credentials & Encrypted Key Storage</h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800 flex items-center space-x-1">
                <Lock className="w-2.5 h-2.5" />
                <span>AES-256-GCM</span>
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Securely stored on the backend; persists across server restarts. Powers Nemotron 3.5 Lightning and both safety classifiers.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {statusData?.isConfigured ? (
            <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Key Configured</span>
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-amber-950/70 text-amber-300 border border-amber-800/80 flex items-center space-x-1.5">
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              <span>Not Configured</span>
            </span>
          )}
          <button
            onClick={fetchStatus}
            disabled={loading}
            className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition"
            title="Refresh Status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Messages */}
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs flex items-center space-x-2">
            <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-800/80 text-emerald-200 text-xs flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Current Key Status Display */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-lg bg-black/40 border border-gray-800/80 text-xs">
          <div>
            <span className="text-gray-400 block text-[11px] mb-1">Active Masked Key</span>
            <span className="font-mono text-white font-semibold">
              {statusData?.maskedKey || 'No active key saved'}
            </span>
          </div>
          <div>
            <span className="text-gray-400 block text-[11px] mb-1">Storage Security</span>
            <span className="text-emerald-400 font-mono flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {statusData?.source === 'encrypted_storage'
                  ? 'AES-256-GCM (database/provider_credentials.json)'
                  : statusData?.source === 'environment'
                  ? 'Environment Variable (NVIDIA_API_KEY)'
                  : 'Unconfigured'}
              </span>
            </span>
          </div>
          <div>
            <span className="text-gray-400 block text-[11px] mb-1">Last Updated</span>
            <span className="text-gray-300 font-mono">
              {statusData?.updatedAt ? new Date(statusData.updatedAt).toLocaleString() : 'N/A'}
            </span>
          </div>
        </div>

        {/* Enter or Update Key Input Field */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-gray-300">
            {statusData?.isConfigured ? 'Update NVIDIA API Key' : 'Enter NVIDIA API Key'}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type={showInputKey ? 'text' : 'password'}
                placeholder="nvapi-..."
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                className="w-full px-3 py-2 bg-[#0B101B] border border-gray-700 rounded-lg text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-[#76B900] pr-10"
              />
              <button
                type="button"
                onClick={() => setShowInputKey(!showInputKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                {showInputKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <button
              onClick={() => handleSaveKey(false)}
              disabled={saving || !inputKey.trim()}
              className="px-4 py-2 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black font-bold text-xs transition flex items-center justify-center space-x-1.5 disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{saving ? 'Encrypting & Saving...' : statusData?.isConfigured ? 'Update Key' : 'Save Encrypted Key'}</span>
            </button>

            {statusData?.isConfigured && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                disabled={saving}
                className="px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800 text-rose-300 text-xs transition flex items-center justify-center space-x-1"
                title="Remove Key"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-gray-400 flex items-center space-x-1">
            <Info className="w-3 h-3 text-cyan-400 flex-shrink-0" />
            <span>
              The raw API key is never stored in browser memory or localStorage. It is strictly encrypted on the backend with an isolated master key.
            </span>
          </p>
        </div>

        {/* Overwrite Confirmation Warning Modal/Banner */}
        {showOverwriteConfirm && (
          <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-800 text-xs space-y-2">
            <div className="flex items-center space-x-2 text-amber-300 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Confirmation Required: Replace Existing Key?</span>
            </div>
            <p className="text-gray-300 text-[11px]">
              A valid NVIDIA API key (<code className="font-mono text-amber-300">{statusData?.maskedKey}</code>) is currently active.
              Replacing it will update the credentials used by all three NVIDIA NIM models immediately.
            </p>
            <div className="flex items-center space-x-2 pt-1">
              <button
                onClick={() => handleSaveKey(true)}
                disabled={saving}
                className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs transition"
              >
                Confirm & Overwrite Key
              </button>
              <button
                onClick={() => setShowOverwriteConfirm(false)}
                className="px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Delete Confirmation Warning Modal/Banner */}
        {showDeleteConfirm && (
          <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-800 text-xs space-y-2">
            <div className="flex items-center space-x-2 text-rose-300 font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Confirm Key Removal</span>
            </div>
            <p className="text-gray-300 text-[11px]">
              Are you sure you want to remove the configured NVIDIA API key? Nemotron 3.5 Lightning and the dual safety classifiers will immediately switch to degraded offline rule-based evaluation.
            </p>
            <div className="flex items-center space-x-2 pt-1">
              <button
                onClick={handleRemoveKey}
                disabled={saving}
                className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition"
              >
                Yes, Remove Key
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* THREE NVIDIA NIM MODELS CONNECTION PROBES */}
        <div className="pt-2 border-t border-gray-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
                <span>Three NVIDIA NIM Models Connection Verification</span>
              </h4>
              <p className="text-[11px] text-gray-400">
                Independent live probes verifying actual HTTP response, latency, and status for each model.
              </p>
            </div>

            <button
              onClick={handleRunAllProbes}
              disabled={testingAll || saving}
              className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition"
            >
              <PlayCircle className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
              <span>{testingAll ? 'Probing All 3...' : 'Test All 3 Models'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 1. Nemotron 3.5 Lightning 30B */}
            <div className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 flex flex-col justify-between space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-cyan-400 bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-800/60">
                    Primary Generation
                  </span>
                  {renderProbeBadge(testResults?.models?.lightning)}
                </div>
                <div className="font-bold text-xs text-white">Nemotron 3.5 Lightning 30B</div>
                <div className="text-[10px] text-gray-400 font-mono truncate mt-0.5">
                  nvidia/nemotron-3.5-lightning-30b-a3b
                </div>
              </div>

              {testResults?.models?.lightning && (
                <div className={`p-2 rounded text-[10px] font-mono ${
                  testResults.models.lightning.ok
                    ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/60'
                    : 'bg-rose-950/40 text-rose-300 border border-rose-900/60'
                }`}>
                  <div>Status: {testResults.models.lightning.httpStatus ? `HTTP ${testResults.models.lightning.httpStatus}` : 'N/A'}</div>
                  <div className="truncate mt-0.5">{testResults.models.lightning.message}</div>
                </div>
              )}

              <button
                onClick={() => handleTestSingleModel('lightning')}
                disabled={testingModelKey === 'lightning' || testingAll}
                className="w-full py-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-200 text-xs transition flex items-center justify-center space-x-1"
              >
                <Zap className="w-3 h-3 text-cyan-400" />
                <span>{testingModelKey === 'lightning' ? 'Probing...' : 'Test Lightning NIM'}</span>
              </button>
            </div>

            {/* 2. Nemotron 3.5 Content Safety */}
            <div className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 flex flex-col justify-between space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-[#76B900] bg-[#76B900]/10 px-1.5 py-0.5 rounded border border-[#76B900]/30">
                    Safety Classifier
                  </span>
                  {renderProbeBadge(testResults?.models?.contentSafety)}
                </div>
                <div className="font-bold text-xs text-white">Nemotron 3.5 Content Safety</div>
                <div className="text-[10px] text-gray-400 font-mono truncate mt-0.5">
                  nvidia/nemotron-3.5-content-safety
                </div>
              </div>

              {testResults?.models?.contentSafety && (
                <div className={`p-2 rounded text-[10px] font-mono ${
                  testResults.models.contentSafety.ok
                    ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/60'
                    : 'bg-rose-950/40 text-rose-300 border border-rose-900/60'
                }`}>
                  <div>Status: {testResults.models.contentSafety.httpStatus ? `HTTP ${testResults.models.contentSafety.httpStatus}` : 'N/A'}</div>
                  <div className="truncate mt-0.5">{testResults.models.contentSafety.message}</div>
                </div>
              )}

              <button
                onClick={() => handleTestSingleModel('contentSafety')}
                disabled={testingModelKey === 'contentSafety' || testingAll}
                className="w-full py-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-200 text-xs transition flex items-center justify-center space-x-1"
              >
                <Activity className="w-3 h-3 text-[#76B900]" />
                <span>{testingModelKey === 'contentSafety' ? 'Probing...' : 'Test Content Safety'}</span>
              </button>
            </div>

            {/* 3. Llama 3.1 Nemotron Safety Guard 8B v3 */}
            <div className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 flex flex-col justify-between space-y-2.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-800/60">
                    Safety Guard 8B
                  </span>
                  {renderProbeBadge(testResults?.models?.safetyGuard8b)}
                </div>
                <div className="font-bold text-xs text-white">Llama 3.1 Safety Guard 8B</div>
                <div className="text-[10px] text-gray-400 font-mono truncate mt-0.5">
                  nvidia/llama-3.1-nemotron-safety-guard-8b-v3
                </div>
              </div>

              {testResults?.models?.safetyGuard8b && (
                <div className={`p-2 rounded text-[10px] font-mono ${
                  testResults.models.safetyGuard8b.ok
                    ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/60'
                    : 'bg-rose-950/40 text-rose-300 border border-rose-900/60'
                }`}>
                  <div>Status: {testResults.models.safetyGuard8b.httpStatus ? `HTTP ${testResults.models.safetyGuard8b.httpStatus}` : 'N/A'}</div>
                  <div className="truncate mt-0.5">{testResults.models.safetyGuard8b.message}</div>
                </div>
              )}

              <button
                onClick={() => handleTestSingleModel('safetyGuard8b')}
                disabled={testingModelKey === 'safetyGuard8b' || testingAll}
                className="w-full py-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-200 text-xs transition flex items-center justify-center space-x-1"
              >
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                <span>{testingModelKey === 'safetyGuard8b' ? 'Probing...' : 'Test Safety Guard'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
