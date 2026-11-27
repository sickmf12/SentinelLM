import React from 'react';
import {
  Shield,
  Save,
  CheckCircle2,
  History,
  Download,
  Sliders,
  Check,
} from 'lucide-react';

interface PolicyHeaderProps {
  activeProfileName: string;
  isModified: boolean;
  isSaving: boolean;
  saveSuccess: boolean;
  lastUpdated: string;
  onSave: () => void;
  onOpenHistory: () => void;
  onExport: () => void;
}

export const PolicyHeader: React.FC<PolicyHeaderProps> = ({
  activeProfileName,
  isModified,
  isSaving,
  saveSuccess,
  lastUpdated,
  onSave,
  onOpenHistory,
  onExport,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#1E293B]">
      {/* Title & Breadcrumb */}
      <div className="space-y-1.5">
        <div className="flex items-center space-x-2 text-[11px] text-gray-400 font-mono tracking-wider uppercase">
          <span>Security Governance</span>
          <span>/</span>
          <span className="text-[#2DD4BF] font-semibold">Policy & Decision Rules</span>
          <span>/</span>
          <span className="text-gray-500">v2.4 Production Engine</span>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF]">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-xl font-bold text-white tracking-tight">
                Security Policy Control Center
              </h1>
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{activeProfileName}</span>
              </span>
              {isModified && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30 uppercase tracking-wide">
                  Unsaved Changes
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Configure detection sensitivity, automated enforcement boundaries, and deterministic pattern rules across the 5-stage inspection pipeline.
            </p>
          </div>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex items-center flex-wrap gap-2.5">
        <div className="hidden lg:flex flex-col text-right mr-2 text-[11px]">
          <span className="text-gray-500">Last Synced to Gateway</span>
          <span className="text-gray-300 font-mono text-[10px]">{lastUpdated}</span>
        </div>

        <button
          onClick={onOpenHistory}
          className="px-3 py-2 rounded-lg bg-[#111928] hover:bg-[#1E293B] border border-[#1E293B] text-gray-300 hover:text-white text-xs font-medium transition flex items-center space-x-1.5 shadow-sm"
          title="View recent policy revisions and audit history"
        >
          <History className="w-3.5 h-3.5 text-gray-400" />
          <span>Audit History</span>
        </button>

        <button
          onClick={onExport}
          className="px-3 py-2 rounded-lg bg-[#111928] hover:bg-[#1E293B] border border-[#1E293B] text-gray-300 hover:text-white text-xs font-medium transition flex items-center space-x-1.5 shadow-sm"
          title="Export active policy configuration to JSON"
        >
          <Download className="w-3.5 h-3.5 text-gray-400" />
          <span>Export JSON</span>
        </button>

        <button
          onClick={onSave}
          disabled={isSaving}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-2 shadow-lg ${
            saveSuccess
              ? 'bg-emerald-500 text-black shadow-emerald-500/20'
              : isModified
              ? 'bg-[#2DD4BF] hover:bg-[#14F195] text-black shadow-[#2DD4BF]/20'
              : 'bg-[#1E293B] hover:bg-[#28384d] text-white border border-gray-700'
          }`}
        >
          {saveSuccess ? (
            <>
              <Check className="w-4 h-4 text-black" />
              <span>Policy Synchronized!</span>
            </>
          ) : isSaving ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
              <span>Deploying...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{isModified ? 'Deploy Policy Updates' : 'Save Policy'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
