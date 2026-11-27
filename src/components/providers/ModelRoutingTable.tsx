import React, { useState } from 'react';
import {
  Network,
  Plus,
  Radio,
  ExternalLink,
  Cpu,
  Layers,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export interface ModelAliasItem {
  alias: string;
  provider: string;
  targetModel: string;
  description: string;
  isActive: boolean;
}

interface ModelRoutingTableProps {
  aliases: ModelAliasItem[];
  onAddAlias: (alias: ModelAliasItem) => Promise<void>;
  loading: boolean;
}

export const ModelRoutingTable: React.FC<ModelRoutingTableProps> = ({
  aliases,
  onAddAlias,
  loading,
}) => {
  const [newAlias, setNewAlias] = useState({
    alias: '',
    provider: 'nvidia',
    targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlias.alias || !newAlias.targetModel) return;

    setSubmitting(true);
    try {
      await onAddAlias({
        ...newAlias,
        isActive: true,
      });
      setNewAlias({
        alias: '',
        provider: 'nvidia',
        targetModel: 'nvidia/nemotron-3.5-lightning-30b-a3b',
        description: '',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl bg-[#0E1420] border border-gray-800/80 p-5 sm:p-6 shadow-xl">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-gray-800">
        <div>
          <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center space-x-2">
            <Radio className="w-4 h-4 text-[#2DD4BF]" />
            <span>Virtual Model Aliases & Gateway Routes</span>
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Client applications request virtual aliases. SentinelLM screens every request before forwarding to the underlying upstream model.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-800 text-gray-300">
          {aliases.length} Active Routes
        </span>
      </div>

      {/* Aliases Table */}
      <div className="rounded-xl bg-[#080C14] border border-gray-800/80 overflow-hidden shadow-inner">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-black/40">
                <th className="py-3 px-3.5 font-semibold font-mono">Virtual Alias</th>
                <th className="py-3 px-3.5 font-semibold">Target Provider</th>
                <th className="py-3 px-3.5 font-semibold font-mono">Underlying Model ID</th>
                <th className="py-3 px-3.5 font-semibold">Route Description</th>
                <th className="py-3 px-3.5 font-semibold text-right">Route Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {aliases.map((a) => (
                <tr key={a.alias} className="hover:bg-[#131B2E]/50 transition">
                  <td className="py-3 px-3.5 text-cyan-300 font-bold whitespace-nowrap">
                    {a.alias}
                  </td>
                  <td className="py-3 px-3.5 text-gray-200 capitalize font-sans whitespace-nowrap">
                    {a.provider}
                  </td>
                  <td className="py-3 px-3.5 text-gray-300 whitespace-nowrap">
                    {a.targetModel}
                  </td>
                  <td className="py-3 px-3.5 text-gray-400 font-sans max-w-xs truncate">
                    {a.description}
                  </td>
                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                    <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase bg-emerald-950 text-emerald-400 border border-emerald-800">
                      ACTIVE
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add New Route Form */}
      <form onSubmit={handleSubmit} className="pt-2 border-t border-gray-800/60 space-y-3">
        <div className="text-xs font-semibold text-gray-300 font-sans">
          Register New Virtual Gateway Route
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 font-mono text-xs">
          <input
            type="text"
            placeholder="Alias (e.g. prod-agent)"
            value={newAlias.alias}
            onChange={(e) => setNewAlias({ ...newAlias, alias: e.target.value })}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg p-2 text-white placeholder-gray-500 focus:border-[#2DD4BF] focus:outline-none"
            required
            disabled={submitting}
          />

          <select
            value={newAlias.provider}
            onChange={(e) => setNewAlias({ ...newAlias, provider: e.target.value })}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg p-2 text-gray-200 focus:border-[#2DD4BF] focus:outline-none font-sans"
            disabled={submitting}
          >
            <option value="nvidia">NVIDIA NIM</option>
            <option value="gemini">Google Gemini</option>
            <option value="compatible">OpenAI-Compatible</option>
          </select>

          <input
            type="text"
            placeholder="Target Model ID"
            value={newAlias.targetModel}
            onChange={(e) => setNewAlias({ ...newAlias, targetModel: e.target.value })}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg p-2 text-white placeholder-gray-500 focus:border-[#2DD4BF] focus:outline-none"
            required
            disabled={submitting}
          />

          <button
            type="submit"
            disabled={submitting || !newAlias.alias || !newAlias.targetModel}
            className="px-3 py-2 rounded-lg bg-gradient-to-r from-[#2DD4BF] to-[#14F195] text-black font-semibold text-xs hover:opacity-90 transition flex items-center justify-center space-x-1 font-sans disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{submitting ? 'Registering...' : 'Register Route'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
