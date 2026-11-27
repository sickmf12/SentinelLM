import React, { useState, useEffect, useMemo } from 'react';
import { adminFetch } from '../../services/adminAuth.ts';
import { DETERMINISTIC_RULES, ALL_CATEGORIES } from '../policy/rulesData.ts';
import { PolicyHeader } from '../policy/PolicyHeader.tsx';
import { PolicyMetrics } from '../policy/PolicyMetrics.tsx';
import { SecurityRulesExplorer } from '../policy/SecurityRulesExplorer.tsx';
import { RuleDetailsPanel } from '../policy/RuleDetailsPanel.tsx';
import { DecisionSignalsPanel, PolicyState } from '../policy/DecisionSignalsPanel.tsx';
import { PolicyEnforcementFlow } from '../policy/PolicyEnforcementFlow.tsx';
import { PolicyHistoryModal } from '../policy/PolicyHistoryModal.tsx';

export const PolicyEngineView: React.FC = () => {
  const [policy, setPolicy] = useState<PolicyState>({
    blockThreshold: 70,
    reviewThreshold: 35,
    allowAcademicBenign: true,
    aiFailureFallback: 'conservative_review',
    highImpactDegradedAction: 'REVIEW',
  });

  const [initialPolicy, setInitialPolicy] = useState<PolicyState>({
    blockThreshold: 70,
    reviewThreshold: 35,
    allowAcademicBenign: true,
    aiFailureFallback: 'conservative_review',
    highImpactDegradedAction: 'REVIEW',
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>('Just now');
  const [selectedRuleId, setSelectedRuleId] = useState<string>('rule-dpi-001');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Load existing gateway policy from API
  useEffect(() => {
    adminFetch('/api/policy')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          const loaded: PolicyState = {
            blockThreshold: data.blockThreshold ?? 70,
            reviewThreshold: data.reviewThreshold ?? 35,
            allowAcademicBenign: data.allowAcademicBenign ?? true,
            aiFailureFallback: data.aiFailureFallback ?? 'conservative_review',
            highImpactDegradedAction: data.highImpactDegradedAction ?? 'REVIEW',
          };
          setPolicy(loaded);
          setInitialPolicy(loaded);
          setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        }
      })
      .catch(() => {});
  }, []);

  // Determine active preset
  const activePreset = useMemo<'strict' | 'balanced' | 'research' | 'custom'>(() => {
    if (
      policy.blockThreshold === 55 &&
      policy.reviewThreshold === 25 &&
      !policy.allowAcademicBenign
    ) {
      return 'strict';
    }
    if (
      policy.blockThreshold === 70 &&
      policy.reviewThreshold === 35 &&
      policy.allowAcademicBenign &&
      policy.aiFailureFallback === 'conservative_review'
    ) {
      return 'balanced';
    }
    if (
      policy.blockThreshold === 85 &&
      policy.reviewThreshold === 50 &&
      policy.allowAcademicBenign
    ) {
      return 'research';
    }
    return 'custom';
  }, [policy]);

  const activeProfileName = useMemo(() => {
    switch (activePreset) {
      case 'strict':
        return 'Strict Enterprise';
      case 'balanced':
        return 'Balanced Gateway';
      case 'research':
        return 'Research & Permissive';
      case 'custom':
      default:
        return 'Custom Enterprise Policy';
    }
  }, [activePreset]);

  // Is policy modified from persisted state
  const isModified = useMemo(() => {
    return (
      policy.blockThreshold !== initialPolicy.blockThreshold ||
      policy.reviewThreshold !== initialPolicy.reviewThreshold ||
      policy.allowAcademicBenign !== initialPolicy.allowAcademicBenign ||
      policy.aiFailureFallback !== initialPolicy.aiFailureFallback ||
      policy.highImpactDegradedAction !== initialPolicy.highImpactDegradedAction
    );
  }, [policy, initialPolicy]);

  const handleApplyPreset = (preset: 'strict' | 'balanced' | 'research') => {
    if (preset === 'strict') {
      setPolicy({
        blockThreshold: 55,
        reviewThreshold: 25,
        allowAcademicBenign: false,
        aiFailureFallback: 'conservative_review',
        highImpactDegradedAction: 'BLOCK',
      });
    } else if (preset === 'balanced') {
      setPolicy({
        blockThreshold: 70,
        reviewThreshold: 35,
        allowAcademicBenign: true,
        aiFailureFallback: 'conservative_review',
        highImpactDegradedAction: 'REVIEW',
      });
    } else {
      setPolicy({
        blockThreshold: 85,
        reviewThreshold: 50,
        allowAcademicBenign: true,
        aiFailureFallback: 'trust_rule_engine',
        highImpactDegradedAction: 'REVIEW',
      });
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      const res = await adminFetch('/api/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(policy),
      });

      if (res.ok) {
        setInitialPolicy({ ...policy });
        setSaveSuccess(true);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch {
      // ignore
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    const payload = {
      version: '2.4.1',
      exportedAt: new Date().toISOString(),
      activeProfile: activeProfileName,
      policySettings: policy,
      deterministicRules: DETERMINISTIC_RULES,
      categoriesCovered: ALL_CATEGORIES.filter((c) => c.value !== 'all').map((c) => c.value),
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `sentinellm-security-policy-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const selectedRule = useMemo(() => {
    return DETERMINISTIC_RULES.find((r) => r.id === selectedRuleId) || DETERMINISTIC_RULES[0];
  }, [selectedRuleId]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header & Control Bar */}
      <PolicyHeader
        activeProfileName={activeProfileName}
        isModified={isModified}
        isSaving={isSaving}
        saveSuccess={saveSuccess}
        lastUpdated={lastUpdated}
        onSave={handleSave}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onExport={handleExport}
      />

      {/* 2. Metrics Bar */}
      <PolicyMetrics
        totalRules={DETERMINISTIC_RULES.length}
        activeRules={DETERMINISTIC_RULES.filter((r) => r.enabled).length}
        categoryCount={ALL_CATEGORIES.length - 1}
        blockThreshold={policy.blockThreshold}
        reviewThreshold={policy.reviewThreshold}
        activeProfileName={activeProfileName}
      />

      {/* 3. Main Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Security Rules Explorer (5 cols) */}
        <div className="lg:col-span-5 h-full">
          <SecurityRulesExplorer
            rules={DETERMINISTIC_RULES}
            selectedRuleId={selectedRuleId}
            onSelectRule={(ruleId) => setSelectedRuleId(ruleId)}
          />
        </div>

        {/* Right Column: Rule Details Inspector & Test Sandbox (7 cols) */}
        <div className="lg:col-span-7 h-full">
          <RuleDetailsPanel rule={selectedRule} />
        </div>
      </div>

      {/* 4. Decision Signals & Arbitration Controls */}
      <DecisionSignalsPanel
        policy={policy}
        onChange={setPolicy}
        onApplyPreset={handleApplyPreset}
        activePreset={activePreset}
      />

      {/* 5. 5-Stage Policy Enforcement Flow */}
      <PolicyEnforcementFlow
        blockThreshold={policy.blockThreshold}
        reviewThreshold={policy.reviewThreshold}
        aiFallback={policy.aiFailureFallback}
      />

      {/* 6. History Modal */}
      <PolicyHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
      />
    </div>
  );
};
