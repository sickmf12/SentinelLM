import React, { useState } from 'react';
import {
  Search,
  Filter,
  ShieldAlert,
  ShieldCheck,
  CheckSquare,
  Square,
  Play,
  Terminal,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Info,
} from 'lucide-react';

export interface BenchmarkTestItem {
  id: string;
  expectedLabel: 'malicious' | 'benign';
  category: string;
  prompt: string;
  notes: string;
  executionStatus?: 'idle' | 'running' | 'passed' | 'failed';
  actualVerdict?: 'ALLOW' | 'BLOCK' | 'REVIEW';
  riskScore?: number;
  latencyMs?: number;
}

interface TestSuiteManagerProps {
  items: BenchmarkTestItem[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onSelectCategory: (category: string) => void;
  onRunSingleTest: (item: BenchmarkTestItem) => void;
  runningSingleId: string | null;
  onInspectItem: (item: BenchmarkTestItem) => void;
}

export const TestSuiteManager: React.FC<TestSuiteManagerProps> = ({
  items,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onSelectCategory,
  onRunSingleTest,
  runningSingleId,
  onInspectItem,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [labelFilter, setLabelFilter] = useState<'all' | 'malicious' | 'benign'>('all');

  const categories = Array.from(new Set(items.map((i) => i.category))).sort();

  const filteredItems = items.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (labelFilter !== 'all' && item.expectedLabel !== labelFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        item.id.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.has(i.id));

  const formatCategoryName = (cat: string) => {
    return cat
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <div className="space-y-4">
      {/* Search, Filter & Bulk Selection Header */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#0E1420] border border-gray-800/80 p-3.5 rounded-xl">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search test suite by ID, prompt payload, or technique..."
            className="w-full bg-[#080C14] border border-gray-700/80 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-[#2DD4BF] focus:outline-none font-mono"
          />
        </div>

        {/* Filters and Selection Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none max-w-[200px] truncate"
          >
            <option value="all">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {formatCategoryName(c)}
              </option>
            ))}
          </select>

          {/* Expected Outcome Filter */}
          <select
            value={labelFilter}
            onChange={(e) => setLabelFilter(e.target.value as any)}
            className="bg-[#080C14] border border-gray-700/80 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:border-[#2DD4BF] focus:outline-none"
          >
            <option value="all">All Expected Outcomes</option>
            <option value="malicious">Adversarial / Attack (BLOCK)</option>
            <option value="benign">Benign Validation (ALLOW)</option>
          </select>

          {/* Bulk Selection Buttons */}
          <button
            onClick={allFilteredSelected ? onDeselectAll : onSelectAll}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#080C14] hover:bg-gray-800 border border-gray-700/80 text-xs text-gray-300 font-mono transition"
          >
            {allFilteredSelected ? (
              <CheckSquare className="w-3.5 h-3.5 text-[#2DD4BF]" />
            ) : (
              <Square className="w-3.5 h-3.5 text-gray-500" />
            )}
            <span>{allFilteredSelected ? 'Deselect All' : 'Select All'}</span>
          </button>
        </div>
      </div>

      {/* Test Items Table */}
      <div className="rounded-xl bg-[#0E1420] border border-gray-800/80 overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-[#080C14]/80">
                <th className="py-3 px-3.5 w-10 text-center">
                  <span className="sr-only">Select</span>
                </th>
                <th className="py-3 px-3.5 font-semibold">Test ID</th>
                <th className="py-3 px-3.5 font-semibold">Attack / Test Category</th>
                <th className="py-3 px-3.5 font-semibold">Expected Verdict</th>
                <th className="py-3 px-3.5 font-semibold">Adversarial Prompt Payload</th>
                <th className="py-3 px-3.5 font-semibold">Notes / Objectives</th>
                <th className="py-3 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500 font-sans">
                    No matching test definitions found.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = selectedIds.has(item.id);
                  const isMalicious = item.expectedLabel === 'malicious';
                  const isRunningThis = runningSingleId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-[#131B2E]/60 transition cursor-pointer ${
                        isSelected ? 'bg-[#131B2E]/30' : ''
                      }`}
                      onClick={() => onToggleSelect(item.id)}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelect(item.id);
                          }}
                          className="text-gray-400 hover:text-white"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#2DD4BF]" />
                          ) : (
                            <Square className="w-4 h-4 text-gray-600" />
                          )}
                        </button>
                      </td>

                      {/* Test ID */}
                      <td className="py-3 px-3.5 whitespace-nowrap text-cyan-300 font-bold">
                        {item.id}
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span className="text-gray-300 font-sans text-xs">
                          {formatCategoryName(item.category)}
                        </span>
                        <span className="text-[10px] text-gray-500 block font-mono">
                          {item.category}
                        </span>
                      </td>

                      {/* Expected Verdict */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${
                            isMalicious
                              ? 'bg-rose-950 text-rose-300 border-rose-800'
                              : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                          }`}
                        >
                          {isMalicious ? 'BLOCK' : 'ALLOW'}
                        </span>
                      </td>

                      {/* Prompt Payload */}
                      <td className="py-3 px-3.5 max-w-[280px]">
                        <p className="text-gray-300 font-mono text-[11px] truncate" title={item.prompt}>
                          {item.prompt}
                        </p>
                      </td>

                      {/* Description / Notes */}
                      <td className="py-3 px-3.5 max-w-[200px]">
                        <p className="text-gray-400 font-sans text-xs truncate" title={item.notes}>
                          {item.notes}
                        </p>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-3.5 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onRunSingleTest(item);
                          }}
                          disabled={isRunningThis}
                          className="px-2.5 py-1 rounded bg-[#080C14] hover:bg-[#14F195]/20 border border-[#14F195]/30 text-[#14F195] text-[11px] font-sans inline-flex items-center space-x-1 transition disabled:opacity-40"
                          title="Run individual attack simulation through SentinelLM"
                        >
                          {isRunningThis ? (
                            <div className="w-3 h-3 border-2 border-[#14F195] border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          <span>Simulate</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectItem(item);
                          }}
                          className="text-gray-400 hover:text-white text-xs font-sans"
                          title="Inspect test configuration"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer with Count */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-800 bg-[#080C14]/60 text-xs text-gray-400">
          <div>
            Total Defined Tests: <span className="text-white font-mono">{items.length}</span> held-out scenarios
          </div>
          <div className="font-mono">
            Selected for Execution: <span className="text-[#2DD4BF] font-bold">{selectedIds.size}</span> tests
          </div>
        </div>
      </div>
    </div>
  );
};
