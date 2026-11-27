import React, { useState } from 'react';
import {
  KeyRound,
  Shield,
  Layers,
  Check,
  Plus,
  X,
  AlertCircle,
} from 'lucide-react';
import { GATEWAY_MODELS } from './types.ts';

interface KeyProvisionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string, allowedModels: string[]) => Promise<void>;
  isSubmitting: boolean;
}

export const KeyProvisionDrawer: React.FC<KeyProvisionDrawerProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
}) => {
  const [name, setName] = useState('');
  const [isAllModels, setIsAllModels] = useState(true);
  const [selectedModels, setSelectedModels] = useState<string[]>(['nvidia-chat']);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleToggleModel = (modelId: string) => {
    if (selectedModels.includes(modelId)) {
      if (selectedModels.length === 1) {
        setError('At least one model must be authorized if not using wildcard access.');
        return;
      }
      setSelectedModels(selectedModels.filter((m) => m !== modelId));
      setError(null);
    } else {
      setSelectedModels([...selectedModels, modelId]);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide an application or service identifier.');
      return;
    }

    const finalModels = isAllModels ? ['*'] : selectedModels;
    try {
      await onSubmit(name.trim(), finalModels);
      setName('');
      setIsAllModels(true);
      setSelectedModels(['nvidia-chat']);
      setError(null);
    } catch {
      setError('Failed to provision credential. Verify management authorization.');
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-[#0E1420] border border-[#2DD4BF]/40 shadow-xl shadow-[#2DD4BF]/5 space-y-4 animate-in fade-in slide-in-from-top-3 duration-200">
      <div className="flex items-center justify-between pb-3 border-b border-[#1E293B]">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-wide">
              Provision Downstream Gateway Credential
            </h3>
            <p className="text-[11px] text-gray-400">
              Generate a high-entropy client bearer token bound to discrete model scopes and rate limits.
            </p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Application Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-gray-200 block">
            Client Application / Service Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Production Billing Microservice, Mobile Chat Agent, SOC Triage Bot"
            className="w-full px-3 py-2 bg-[#080C14] border border-[#1E293B] rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#2DD4BF] font-mono transition"
            autoFocus
          />
        </div>

        {/* Model Scopes */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-gray-200 flex items-center space-x-1.5">
              <Shield className="w-3.5 h-3.5 text-[#2DD4BF]" />
              <span>Model Access Boundary & Permissions</span>
            </label>
            <div className="flex items-center space-x-2 text-xs">
              <button
                type="button"
                onClick={() => setIsAllModels(true)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] transition ${
                  isAllModels
                    ? 'bg-[#2DD4BF] text-black font-bold'
                    : 'bg-[#111928] text-gray-400 hover:text-white border border-[#1E293B]'
                }`}
              >
                * All Models (Wildcard)
              </button>
              <button
                type="button"
                onClick={() => setIsAllModels(false)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] transition ${
                  !isAllModels
                    ? 'bg-[#2DD4BF] text-black font-bold'
                    : 'bg-[#111928] text-gray-400 hover:text-white border border-[#1E293B]'
                }`}
              >
                Custom Model Boundary
              </button>
            </div>
          </div>

          {!isAllModels && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[#080C14] border border-[#1E293B]">
              {GATEWAY_MODELS.filter((m) => m.id !== '*').map((model) => {
                const isChecked = selectedModels.includes(model.id);
                return (
                  <label
                    key={model.id}
                    onClick={() => handleToggleModel(model.id)}
                    className={`flex items-start space-x-2.5 p-2 rounded-lg border cursor-pointer transition select-none ${
                      isChecked
                        ? 'bg-[#111928] border-[#2DD4BF]/50 text-white'
                        : 'bg-black/30 border-[#1E293B] text-gray-400 hover:border-gray-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border transition ${
                        isChecked
                          ? 'bg-[#2DD4BF] border-[#2DD4BF] text-black'
                          : 'border-gray-600 bg-transparent'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div className="flex-1 truncate">
                      <div className="text-xs font-mono font-semibold truncate">
                        {model.id}
                      </div>
                      <div className="text-[10px] text-gray-500 font-sans truncate">
                        {model.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300 flex items-center space-x-2 font-mono">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Buttons */}
        <div className="flex items-center justify-end space-x-2.5 pt-2 border-t border-[#1E293B]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl bg-[#2DD4BF] hover:bg-[#14F195] text-black text-xs font-bold transition flex items-center space-x-1.5 shadow-md shadow-[#2DD4BF]/20 disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Generating Secret...' : 'Issue Credential'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
