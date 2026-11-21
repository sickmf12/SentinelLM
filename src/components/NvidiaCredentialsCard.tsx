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
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

export type NvidiaModelTarget = 'lightning' | 'contentSafety' | 'safetyGuard8b' | 'shared';

export interface NvidiaModelCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'unconfigured';
  maskedKey?: string;
  source: 'encrypted_storage' | 'environment' | 'shared_fallback' | 'none';
  updatedAt?: string;
}

export interface NvidiaCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'partially_configured' | 'unconfigured';
  maskedKey?: string;
  updatedAt?: string;
  source: 'encrypted_storage' | 'environment' | 'none';
  models: {
    lightning: NvidiaModelCredentialStatus;
    contentSafety: NvidiaModelCredentialStatus;
    safetyGuard8b: NvidiaModelCredentialStatus;
  };
  shared?: NvidiaModelCredentialStatus;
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
  const [loading, setLoading] = useState<boolean>(true);
  const [savingTarget, setSavingTarget] = useState<string | null>(null);
  const [testingAll, setTestingAll] = useState<boolean>(false);
  const [testingModelKey, setTestingModelKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showSharedDrawer, setShowSharedDrawer] = useState<boolean>(false);
  const [testResults, setTestResults] = useState<NvidiaTripleTestResult | null>(null);

  // Per-target input state
  const [inputKeys, setInputKeys] = useState<{ [key in NvidiaModelTarget]: string }>({
    lightning: '',
    contentSafety: '',
    safetyGuard8b: '',
    shared: '',
  });

  const [showInputKeys, setShowInputKeys] = useState<{ [key in NvidiaModelTarget]: boolean }>({
    lightning: false,
    contentSafety: false,
    safetyGuard8b: false,
    shared: false,
  });

  const [overwriteConfirmTargets, setOverwriteConfirmTargets] = useState<{ [key in NvidiaModelTarget]: boolean }>({
    lightning: false,
    contentSafety: false,
    safetyGuard8b: false,
    shared: false,
  });

  const [deleteConfirmTargets, setDeleteConfirmTargets] = useState<{ [key in NvidiaModelTarget]: boolean }>({
    lightning: false,
    contentSafety: false,
    safetyGuard8b: false,
    shared: false,
  });

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/config/nvidia');
      if (res.ok) {
        const data: NvidiaCredentialStatus = await res.json();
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

  const handleSaveModelKey = async (target: NvidiaModelTarget, confirmOverwrite = false) => {
    const rawInput = inputKeys[target];
    if (!rawInput || !rawInput.trim()) {
      setErrorMsg(`Please enter an NVIDIA API Key for ${target} (e.g. nvapi-...).`);
      return;
    }

    setSavingTarget(target);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/config/nvidia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelTarget: target,
          apiKey: rawInput.trim(),
          confirmOverwrite,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setOverwriteConfirmTargets((prev) => ({ ...prev, [target]: true }));
        setErrorMsg(`An existing key is already configured for ${target}. Please confirm overwrite.`);
        return;
      }

      if (!res.ok) {
        setErrorMsg(data.error?.message || `Failed to save key for ${target}.`);
        return;
      }

      setSuccessMsg(`NVIDIA API Key for ${target} securely encrypted with AES-256-GCM and persisted.`);
      setInputKeys((prev) => ({ ...prev, [target]: '' }));
      setShowInputKeys((prev) => ({ ...prev, [target]: false }));
      setOverwriteConfirmTargets((prev) => ({ ...prev, [target]: false }));
      await fetchStatus();
      if (onStatusChange) onStatusChange();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingTarget(null);
    }
  };

  const handleRemoveModelKey = async (target: NvidiaModelTarget) => {
    setSavingTarget(target);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/config/nvidia?modelTarget=${target}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(`NVIDIA API Key for ${target} removed successfully.`);
        setDeleteConfirmTargets((prev) => ({ ...prev, [target]: false }));
        setInputKeys((prev) => ({ ...prev, [target]: '' }));
        await fetchStatus();
        if (onStatusChange) onStatusChange();
      } else {
        setErrorMsg(data.error?.message || `Failed to remove key for ${target}.`);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingTarget(null);
    }
  };

  const handleRunAllProbes = async () => {
    setTestingAll(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/config/nvidia/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelTarget: 'all' }),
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

  const handleTestSingleModel = async (target: 'lightning' | 'contentSafety' | 'safetyGuard8b') => {
    setTestingModelKey(target);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/config/nvidia/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelTarget: target }),
      });

      const singleResData = await res.json();
      const probe: ModelProbeResult | undefined = singleResData.models?.[target];

      if (probe) {
        setTestResults((prev) => ({
          isConfigured: statusData?.isConfigured ?? false,
          timestamp: new Date().toISOString(),
          models: {
            ...(prev?.models || {}),
            [target]: probe,
          },
        }));
      }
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

  const renderSourceBadge = (source?: string) => {
    if (source === 'encrypted_storage') {
      return (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/80 flex items-center space-x-1">
          <ShieldCheck className="w-2.5 h-2.5" />
          <span>Dedicated Key (AES-256-GCM)</span>
        </span>
      );
    }
    if (source === 'shared_fallback') {
      return (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800/80 flex items-center space-x-1">
          <Lock className="w-2.5 h-2.5" />
          <span>Shared Key Fallback</span>
        </span>
      );
    }
    if (source === 'environment') {
      return (
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800/80">
          Environment Var
        </span>
      );
    }
    return (
      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700">
        Unconfigured
      </span>
    );
  };

  const modelsList: Array<{
    target: 'lightning' | 'contentSafety' | 'safetyGuard8b';
    title: string;
    modelId: string;
    roleBadge: string;
    badgeColor: string;
    icon: React.ReactNode;
    description: string;
  }> = [
    {
      target: 'lightning',
      title: 'Nemotron 3.5 Lightning 30B',
      modelId: 'nvidia/nemotron-3.5-lightning-30b-a3b',
      roleBadge: 'Primary Generation',
      badgeColor: 'text-cyan-400 bg-cyan-950/60 border-cyan-800/60',
      icon: <Zap className="w-3.5 h-3.5 text-cyan-400" />,
      description: 'Primary generation model for ultra-low latency completions via nvidia-chat.',
    },
    {
      target: 'contentSafety',
      title: 'Nemotron 3.5 Content Safety',
      modelId: 'nvidia/nemotron-3.5-content-safety',
      roleBadge: 'Safety Classifier',
      badgeColor: 'text-[#76B900] bg-[#76B900]/10 border-[#76B900]/30',
      icon: <Activity className="w-3.5 h-3.5 text-[#76B900]" />,
      description: 'Dedicated safety classifier inspecting prompts against jailbreaks and prompt injections.',
    },
    {
      target: 'safetyGuard8b',
      title: 'Llama 3.1 Nemotron Safety Guard 8B',
      modelId: 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3',
      roleBadge: 'Safety Guard 8B',
      badgeColor: 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />,
      description: 'Secondary safety guard providing multi-tiered guardrail checks in parallel.',
    },
  ];

  return (
    <div className="rounded-xl bg-[#111928] border border-gray-800 overflow-hidden shadow-lg">
      {/* Top Header Bar */}
      <div className="px-5 py-4 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0E1524]">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-[#76B900]/10 border border-[#76B900]/30 text-[#76B900]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-white">Three-Key NVIDIA NIM Credential Management</h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800 flex items-center space-x-1">
                <Lock className="w-2.5 h-2.5" />
                <span>AES-256-GCM Encrypted</span>
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Securely configure independent API keys for each model. Modifying one key never mutates the other two.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {statusData?.status === 'configured' ? (
            <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>All 3 Configured</span>
            </span>
          ) : statusData?.status === 'partially_configured' ? (
            <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-blue-950 text-blue-300 border border-blue-800 flex items-center space-x-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-400"></span>
              <span>Partially Configured</span>
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full font-mono bg-amber-950/70 text-amber-300 border border-amber-800/80 flex items-center space-x-1.5">
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              <span>Unconfigured</span>
            </span>
          )}

          <button
            onClick={handleRunAllProbes}
            disabled={testingAll || loading}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black font-bold text-xs transition"
          >
            <PlayCircle className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin' : ''}`} />
            <span>{testingAll ? 'Testing All 3...' : 'Test All 3 Models'}</span>
          </button>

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

        {/* THREE SEPARATE CREDENTIAL SECTIONS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {modelsList.map((m) => {
            const modelStatus = statusData?.models?.[m.target];
            const probeResult = testResults?.models?.[m.target];
            const isSaving = savingTarget === m.target;
            const isTesting = testingModelKey === m.target || testingAll;
            const showOverwrite = overwriteConfirmTargets[m.target];
            const showDelete = deleteConfirmTargets[m.target];
            const inputVal = inputKeys[m.target];
            const showInput = showInputKeys[m.target];

            return (
              <div
                key={m.target}
                className="rounded-xl p-4 bg-[#0B101B] border border-gray-800 flex flex-col justify-between space-y-4"
              >
                {/* Header of Model Card */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${m.badgeColor}`}>
                      {m.roleBadge}
                    </span>
                    {renderProbeBadge(probeResult)}
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center space-x-1.5">
                      {m.icon}
                      <span>{m.title}</span>
                    </h4>
                    <p className="text-[11px] text-gray-400 mt-1">{m.description}</p>
                    <div className="mt-1 text-[10px] font-mono text-gray-400 bg-black/40 p-1.5 rounded border border-gray-800 truncate">
                      {m.modelId}
                    </div>
                  </div>

                  {/* Active Key Status & Source */}
                  <div className="p-2.5 rounded-lg bg-black/30 border border-gray-800 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-400 text-[11px]">Active Key:</span>
                      <span className="font-mono text-white font-semibold">
                        {modelStatus?.maskedKey || 'Not configured'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-[10px]">Credential Source:</span>
                      {renderSourceBadge(modelStatus?.source)}
                    </div>
                  </div>

                  {/* Input field to Enter or Update This Model's Dedicated Key */}
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[11px] font-semibold text-gray-300">
                      {modelStatus?.isConfigured ? `Update ${m.title} Key` : `Enter ${m.title} Key`}
                    </label>
                    <div className="relative">
                      <input
                        type={showInput ? 'text' : 'password'}
                        placeholder="nvapi-..."
                        value={inputVal}
                        onChange={(e) =>
                          setInputKeys((prev) => ({ ...prev, [m.target]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 bg-[#111928] border border-gray-700 rounded-lg text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-[#76B900] pr-8"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowInputKeys((prev) => ({ ...prev, [m.target]: !prev[m.target] }))
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        {showInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="flex items-center space-x-1.5 pt-1">
                      <button
                        onClick={() => handleSaveModelKey(m.target, false)}
                        disabled={isSaving || !inputVal.trim()}
                        className="flex-1 py-1.5 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black font-bold text-xs transition flex items-center justify-center space-x-1 disabled:opacity-50"
                      >
                        <Lock className="w-3 h-3" />
                        <span>{isSaving ? 'Encrypting...' : modelStatus?.isConfigured ? 'Update' : 'Save Key'}</span>
                      </button>

                      {modelStatus?.isConfigured && (
                        <button
                          onClick={() =>
                            setDeleteConfirmTargets((prev) => ({ ...prev, [m.target]: true }))
                          }
                          disabled={isSaving}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs transition"
                          title="Remove this key"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Overwrite Confirmation */}
                  {showOverwrite && (
                    <div className="p-2.5 rounded-lg bg-amber-950/50 border border-amber-800 text-[11px] space-y-1.5">
                      <div className="flex items-center space-x-1.5 text-amber-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                        <span>Confirm Overwrite for {m.title}</span>
                      </div>
                      <p className="text-gray-300">
                        Replace active key (<code className="font-mono text-amber-300">{modelStatus?.maskedKey}</code>)?
                      </p>
                      <div className="flex items-center space-x-2 pt-1">
                        <button
                          onClick={() => handleSaveModelKey(m.target, true)}
                          disabled={isSaving}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-black font-bold text-xs"
                        >
                          Confirm & Overwrite
                        </button>
                        <button
                          onClick={() =>
                            setOverwriteConfirmTargets((prev) => ({ ...prev, [m.target]: false }))
                          }
                          className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Delete Confirmation */}
                  {showDelete && (
                    <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-800 text-[11px] space-y-1.5">
                      <div className="flex items-center space-x-1.5 text-rose-300 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
                        <span>Remove Key for {m.title}?</span>
                      </div>
                      <p className="text-gray-300">
                        This model will revert to shared key fallback or degraded offline mode.
                      </p>
                      <div className="flex items-center space-x-2 pt-1">
                        <button
                          onClick={() => handleRemoveModelKey(m.target)}
                          disabled={isSaving}
                          className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
                        >
                          Yes, Remove Key
                        </button>
                        <button
                          onClick={() =>
                            setDeleteConfirmTargets((prev) => ({ ...prev, [m.target]: false }))
                          }
                          className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Probe / Connection Test for this Model */}
                <div className="pt-2 border-t border-gray-800/80 space-y-2">
                  {probeResult && (
                    <div
                      className={`p-2 rounded text-[10px] font-mono ${
                        probeResult.ok
                          ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800/60'
                          : 'bg-rose-950/40 text-rose-300 border border-rose-900/60'
                      }`}
                    >
                      <div>Status: {probeResult.httpStatus ? `HTTP ${probeResult.httpStatus}` : 'N/A'} ({probeResult.latencyMs}ms)</div>
                      <div className="truncate mt-0.5">{probeResult.message}</div>
                    </div>
                  )}

                  <button
                    onClick={() => handleTestSingleModel(m.target)}
                    disabled={isTesting}
                    className="w-full py-1.5 rounded bg-gray-800/80 hover:bg-gray-700 text-gray-200 text-xs transition flex items-center justify-center space-x-1"
                  >
                    <PlayCircle className="w-3 h-3 text-[#76B900]" />
                    <span>{isTesting ? 'Testing Probe...' : `Test ${m.title}`}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* OPTIONAL SHARED KEY FALLBACK DRAWER */}
        <div className="rounded-lg bg-black/20 border border-gray-800/80 overflow-hidden text-xs">
          <button
            onClick={() => setShowSharedDrawer(!showSharedDrawer)}
            className="w-full px-4 py-2.5 flex items-center justify-between text-gray-400 hover:text-white transition"
          >
            <div className="flex items-center space-x-2">
              <Server className="w-4 h-4 text-blue-400" />
              <span className="font-semibold text-gray-300">Shared Fallback Key (Legacy / Multi-Model Global)</span>
              {statusData?.shared?.isConfigured && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
                  Active ({statusData.shared.maskedKey})
                </span>
              )}
            </div>
            {showSharedDrawer ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {showSharedDrawer && (
            <div className="p-4 border-t border-gray-800/80 bg-black/40 space-y-3">
              <p className="text-[11px] text-gray-400">
                If you configure a shared key, any model without its own dedicated key will automatically fall back to this credential.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type={showInputKeys.shared ? 'text' : 'password'}
                  placeholder="Enter shared nvapi-... key"
                  value={inputKeys.shared}
                  onChange={(e) => setInputKeys((prev) => ({ ...prev, shared: e.target.value }))}
                  className="flex-1 px-3 py-1.5 bg-[#0B101B] border border-gray-700 rounded-lg text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:border-[#76B900]"
                />
                <button
                  onClick={() => handleSaveModelKey('shared', false)}
                  disabled={savingTarget === 'shared' || !inputKeys.shared.trim()}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
                >
                  Save Shared Fallback
                </button>
                {statusData?.shared?.isConfigured && (
                  <button
                    onClick={() => handleRemoveModelKey('shared')}
                    disabled={savingTarget === 'shared'}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs"
                  >
                    Remove Shared
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Security Notice */}
        <p className="text-[11px] text-gray-400 flex items-center space-x-1.5">
          <Info className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
          <span>
            API keys are strictly encrypted on the server with AES-256-GCM. The frontend never stores keys in localStorage or sessionStorage and only displays masked prefixes/suffixes.
          </span>
        </p>
      </div>
    </div>
  );
};
