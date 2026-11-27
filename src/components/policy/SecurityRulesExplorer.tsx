import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Shield,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { SecurityRuleDefinition, ALL_CATEGORIES } from './rulesData.ts';

interface SecurityRulesExplorerProps {
  rules: SecurityRuleDefinition[];
  selectedRuleId: string;
  onSelectRule: (ruleId: string) => void;
}

export const SecurityRulesExplorer: React.FC<SecurityRulesExplorerProps> = ({
  rules,
  selectedRuleId,
  onSelectRule,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [selectedAction, setSelectedAction] = useState('all');

  const filteredRules = useMemo(() => {
    return rules.filter((rule) => {
      const matchesSearch =
        searchQuery === '' ||
        rule.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rule.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rule.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        rule.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        selectedCategory === 'all' || rule.category === selectedCategory;

      const matchesSeverity =
        selectedSeverity === 'all' || rule.severity === selectedSeverity;

      const matchesAction =
        selectedAction === 'all' || rule.action === selectedAction;

      return matchesSearch && matchesCategory && matchesSeverity && matchesAction;
    });
  }, [rules, searchQuery, selectedCategory, selectedSeverity, selectedAction]);

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-rose-500/10 text-rose-400 border border-rose-500/30 uppercase">
            CRITICAL
          </span>
        );
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-orange-500/10 text-orange-400 border border-orange-500/30 uppercase">
            HIGH
          </span>
        );
      case 'medium':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-amber-500/10 text-amber-400 border border-amber-500/30 uppercase">
            MEDIUM
          </span>
        );
      case 'low':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-sky-500/10 text-sky-400 border border-sky-500/30 uppercase">
            LOW
          </span>
        );
    }
  };

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'BLOCK':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-950/40 text-rose-300 border border-rose-600/40">
            BLOCK
          </span>
        );
      case 'REVIEW':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/40 text-amber-300 border border-amber-600/40">
            REVIEW
          </span>
        );
      case 'ALLOW':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950/40 text-emerald-300 border border-emerald-600/40">
            ATTENUATE
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E1420] border border-[#1E293B] rounded-2xl shadow-sm overflow-hidden">
      {/* Search and Filters Header */}
      <div className="p-4 border-b border-[#1E293B] space-y-3 bg-[#111928]">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Shield className="w-4 h-4 text-[#2DD4BF]" />
            <h3 className="text-sm font-bold text-white tracking-wide">
              Security Rules Explorer
            </h3>
          </div>
          <span className="text-[11px] font-mono text-gray-400">
            Showing <strong className="text-white">{filteredRules.length}</strong> of {rules.length}
          </span>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by rule name, code (e.g. DPI-001), or pattern..."
            className="w-full pl-9 pr-3 py-2 bg-[#080C14] border border-[#1E293B] rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#2DD4BF] font-mono transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-3 gap-2">
          {/* Category Dropdown */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-[#080C14] border border-[#1E293B] rounded-lg px-2 py-1.5 text-[11px] text-gray-300 focus:outline-none focus:border-[#2DD4BF] font-mono truncate"
          >
            {ALL_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>

          {/* Severity Dropdown */}
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="bg-[#080C14] border border-[#1E293B] rounded-lg px-2 py-1.5 text-[11px] text-gray-300 focus:outline-none focus:border-[#2DD4BF] font-mono"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {/* Action Dropdown */}
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="bg-[#080C14] border border-[#1E293B] rounded-lg px-2 py-1.5 text-[11px] text-gray-300 focus:outline-none focus:border-[#2DD4BF] font-mono"
          >
            <option value="all">All Actions</option>
            <option value="BLOCK">BLOCK</option>
            <option value="REVIEW">REVIEW</option>
            <option value="ALLOW">ATTENUATE</option>
          </select>
        </div>
      </div>

      {/* Rules List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[620px]">
        {filteredRules.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Filter className="w-8 h-8 text-gray-600 mx-auto" />
            <p className="text-xs text-gray-400">No security rules match current filters.</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedSeverity('all');
                setSelectedAction('all');
              }}
              className="text-xs text-[#2DD4BF] hover:underline"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          filteredRules.map((rule) => {
            const isSelected = rule.id === selectedRuleId;
            return (
              <div
                key={rule.id}
                onClick={() => onSelectRule(rule.id)}
                className={`p-3.5 rounded-xl border cursor-pointer transition text-left group ${
                  isSelected
                    ? 'bg-[#111928] border-[#2DD4BF] shadow-md shadow-[#2DD4BF]/10'
                    : 'bg-[#080C14] border-[#1E293B] hover:border-gray-700 hover:bg-[#0E1420]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-white group-hover:text-[#2DD4BF] transition">
                      {rule.code}
                    </span>
                    <span className="text-[10px] text-gray-500 font-mono">
                      • {rule.categoryLabel}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    {getActionBadge(rule.action)}
                    {getSeverityBadge(rule.severity)}
                  </div>
                </div>

                <div className="text-xs font-semibold text-gray-200 line-clamp-1 mb-1">
                  {rule.name}
                </div>

                <p className="text-[11px] text-gray-400 line-clamp-2 leading-relaxed mb-2.5">
                  {rule.description}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]/70 text-[10px] text-gray-400 font-mono">
                  <span className="flex items-center space-x-1 text-gray-400">
                    <span>Base Weight:</span>
                    <strong className="text-[#2DD4BF] font-semibold">{rule.baseScore}/100</strong>
                  </span>

                  <span className="flex items-center space-x-1 text-gray-500 group-hover:text-gray-300">
                    <span>Inspect</span>
                    <ChevronRight className="w-3 h-3 text-[#2DD4BF]" />
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
