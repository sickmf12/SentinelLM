import React, { useState, useMemo } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  Ban,
  Trash2,
  Shield,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { ClientApiKey } from './types.ts';

interface CredentialRegistryProps {
  keys: ClientApiKey[];
  selectedKeyId: string | null;
  onSelectKey: (id: string) => void;
  onRevokeKey: (id: string) => void;
  onDeleteKey: (id: string) => void;
}

export const CredentialRegistry: React.FC<CredentialRegistryProps> = ({
  keys,
  selectedKeyId,
  onSelectKey,
  onRevokeKey,
  onDeleteKey,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredKeys = useMemo(() => {
    return keys.filter((k) => {
      const matchesSearch =
        search === '' ||
        k.name.toLowerCase().includes(search.toLowerCase()) ||
        (k.maskedKey && k.maskedKey.toLowerCase().includes(search.toLowerCase())) ||
        k.id.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' || k.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [keys, search, statusFilter]);

  const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="rounded-2xl bg-[#0E1420] border border-[#1E293B] shadow-sm overflow-hidden flex flex-col">
      {/* Search & Status Bar */}
      <div className="p-4 border-b border-[#1E293B] bg-[#111928] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <KeyRound className="w-4 h-4 text-[#2DD4BF]" />
            <h3 className="text-sm font-bold text-white tracking-wide">
              Registered Client Credentials
            </h3>
          </div>
          <span className="text-[11px] font-mono text-gray-400">
            <strong className="text-white">{filteredKeys.length}</strong> of {keys.length} Keys
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by app name or key prefix..."
              className="w-full pl-8 pr-3 py-1.5 bg-[#080C14] border border-[#1E293B] rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#2DD4BF] font-mono transition"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center bg-[#080C14] border border-[#1E293B] p-1 rounded-xl text-[11px] font-mono">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg transition ${
                statusFilter === 'all'
                  ? 'bg-[#1E293B] text-white font-semibold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-2.5 py-1 rounded-lg transition ${
                statusFilter === 'active'
                  ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('revoked')}
              className={`px-2.5 py-1 rounded-lg transition ${
                statusFilter === 'revoked'
                  ? 'bg-rose-500/20 text-rose-300 font-semibold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Revoked
            </button>
          </div>
        </div>
      </div>

      {/* Keys List */}
      <div className="p-3 space-y-2 max-h-[460px] overflow-y-auto">
        {filteredKeys.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500 space-y-1">
            <ShieldAlert className="w-6 h-6 text-gray-600 mx-auto" />
            <p>No credentials found matching current filters.</p>
          </div>
        ) : (
          filteredKeys.map((key) => {
            const isSelected = key.id === selectedKeyId;
            const isWildcard = !key.allowedModels || key.allowedModels.includes('*');

            return (
              <div
                key={key.id}
                onClick={() => onSelectKey(key.id)}
                className={`p-3.5 rounded-xl border transition cursor-pointer text-left group ${
                  isSelected
                    ? 'bg-[#111928] border-[#2DD4BF] shadow-md shadow-[#2DD4BF]/10'
                    : 'bg-[#080C14] border-[#1E293B] hover:border-gray-700 hover:bg-[#0E1420]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-white group-hover:text-[#2DD4BF] transition truncate">
                        {key.name}
                      </span>
                      {key.status === 'active' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 inline-flex items-center space-x-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>ACTIVE</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 inline-flex items-center space-x-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          <span>REVOKED</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-gray-500 block truncate">
                      ID: {key.id}
                    </span>
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="flex items-center space-x-1 shrink-0">
                    {key.status === 'active' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRevokeKey(key.id);
                        }}
                        title="Revoke Bearer Access"
                        className="p-1.5 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-950/30 transition text-[11px] flex items-center space-x-1"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Revoke</span>
                      </button>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteKey(key.id);
                      }}
                      title="Permanently Delete Key"
                      className="p-1.5 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 transition text-[11px] flex items-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                  </div>
                </div>

                {/* Fingerprint / Masked Key */}
                <div className="flex items-center justify-between p-2 rounded-lg bg-black/40 border border-[#1E293B] text-xs font-mono mb-2">
                  <span className="text-cyan-300 font-mono tracking-wider truncate">
                    {key.maskedKey || `${key.keyPrefix}••••••••`}
                  </span>
                  <button
                    onClick={(e) => handleCopy(e, key.maskedKey || key.keyPrefix, key.id)}
                    className="ml-2 text-gray-400 hover:text-white p-1 rounded hover:bg-gray-800 transition shrink-0"
                    title="Copy masked fingerprint"
                  >
                    {copiedId === key.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Scopes & Date Footer */}
                <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 pt-1">
                  <div className="flex items-center space-x-1.5 truncate">
                    <Shield className="w-3 h-3 text-[#2DD4BF] shrink-0" />
                    <span className="text-gray-300 truncate">
                      {isWildcard ? (
                        <span className="text-[#2DD4BF] font-semibold">* All Models</span>
                      ) : (
                        <span>{key.allowedModels.length} Scoped Model{key.allowedModels.length > 1 ? 's' : ''}</span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1 text-gray-500">
                    <Clock className="w-3 h-3" />
                    <span>{new Date(key.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
