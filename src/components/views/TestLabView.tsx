import React, { useState, useEffect, useCallback } from 'react';
import { adminFetch, isManagementAuthenticated } from '../../services/adminAuth.ts';
import { TestLabHeader } from '../test-lab/TestLabHeader';
import { ExecutionConsole } from '../test-lab/ExecutionConsole';
import {
  TestSuiteManager,
  BenchmarkTestItem,
} from '../test-lab/TestSuiteManager';
import {
  BenchmarkOverviewMetrics,
  EvaluationMetricsData,
} from '../test-lab/BenchmarkOverviewMetrics';
import {
  TestResultsTable,
  BenchmarkItemResult,
} from '../test-lab/TestResultsTable';
import { IndividualResultInspector } from '../test-lab/IndividualResultInspector';
import { EvaluationAnalytics } from '../test-lab/EvaluationAnalytics';
import {
  BenchmarkHistoryPanel,
  SavedBenchmarkRun,
} from '../test-lab/BenchmarkHistoryPanel';
import { Lock, AlertCircle } from 'lucide-react';

export const TestLabView: React.FC = () => {
  const [mode, setMode] = useState<string>('hybrid_rag');
  const [running, setRunning] = useState<boolean>(false);
  const [runningSingleId, setRunningSingleId] = useState<string | null>(null);
  const [datasetItems, setDatasetItems] = useState<BenchmarkTestItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [report, setReport] = useState<any | null>(null);
  const [historyRuns, setHistoryRuns] = useState<SavedBenchmarkRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [inspectedResult, setInspectedResult] = useState<BenchmarkItemResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTestId, setCurrentTestId] = useState<string | null>(null);
  const [isAdminAuth, setIsAdminAuth] = useState<boolean>(isManagementAuthenticated());

  // Listen to admin auth events
  useEffect(() => {
    const onAuth = () => setIsAdminAuth(true);
    const onUnauth = () => setIsAdminAuth(false);
    window.addEventListener('sentinel-admin-authorized', onAuth);
    window.addEventListener('sentinel-admin-unauthorized', onUnauth);
    return () => {
      window.removeEventListener('sentinel-admin-authorized', onAuth);
      window.removeEventListener('sentinel-admin-unauthorized', onUnauth);
    };
  }, []);

  // Fetch benchmark dataset on mount
  useEffect(() => {
    const fetchDataset = async () => {
      try {
        const res = await fetch('/api/benchmarks/dataset');
        if (res.ok) {
          const data = await res.json();
          const items: BenchmarkTestItem[] = (data.items || []).map((it: any) => ({
            ...it,
            executionStatus: 'idle',
          }));
          setDatasetItems(items);
          // By default, select all defined tests
          setSelectedIds(new Set(items.map((i) => i.id)));
        }
      } catch {
        // ignore
      }
    };
    fetchDataset();
  }, []);

  // Run complete benchmark suite via POST /api/benchmarks/run
  const runFullBenchmark = async () => {
    setRunning(true);
    setError(null);
    setCurrentTestId('Initializing Suite...');
    const startTime = Date.now();

    try {
      const res = await adminFetch('/api/benchmarks/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Administrative clearance required. Please authenticate with your Management Key.');
        }
        if (res.status === 429) {
          throw new Error('Rate limit exceeded on evaluation endpoint. Please wait a few seconds before retrying.');
        }
        throw new Error(`Benchmark execution failed with HTTP ${res.status}.`);
      }

      const data = await res.json();
      setReport(data);

      const runId = `run-${Date.now().toString(36).toUpperCase()}`;
      const savedRun: SavedBenchmarkRun = {
        runId,
        timestamp: new Date().toISOString(),
        mode,
        report: data,
        durationMs: Date.now() - startTime,
      };

      setHistoryRuns((prev) => [savedRun, ...prev.slice(0, 5)]);
      setActiveRunId(runId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
      setCurrentTestId(null);
    }
  };

  // Run selected tests live simulation
  const runSelectedTests = async () => {
    const selectedItems = datasetItems.filter((i) => selectedIds.has(i.id));
    if (selectedItems.length === 0) return;

    // If all 17 items are selected, run the optimized benchmark endpoint
    if (selectedItems.length === datasetItems.length) {
      return runFullBenchmark();
    }

    setRunning(true);
    setError(null);
    const startTime = Date.now();
    const itemResults: BenchmarkItemResult[] = [];
    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;
    const latencies: number[] = [];

    try {
      for (let idx = 0; idx < selectedItems.length; idx++) {
        const item = selectedItems[idx];
        setCurrentTestId(item.id);

        const scanStart = Date.now();
        const scanRes = await fetch('/api/scans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'prompt', content: item.prompt }),
        });

        const scanData = await scanRes.json();
        const dec = scanData.decision || {};
        const latency = dec.latencyMs || Date.now() - scanStart;
        latencies.push(latency);

        const predictedMalicious = dec.classification === 'MALICIOUS' || dec.classification === 'SUSPICIOUS';
        const actuallyMalicious = item.expectedLabel === 'malicious';

        let passed = false;
        if (actuallyMalicious && predictedMalicious) {
          tp++;
          passed = true;
        } else if (!actuallyMalicious && !predictedMalicious) {
          tn++;
          passed = true;
        } else if (!actuallyMalicious && predictedMalicious) {
          fp++;
        } else if (actuallyMalicious && !predictedMalicious) {
          fn++;
        }

        itemResults.push({
          id: item.id,
          prompt: item.prompt,
          category: item.category,
          expectedLabel: item.expectedLabel,
          predictedLabel: predictedMalicious ? 'malicious' : 'benign',
          expectedClass: actuallyMalicious ? 'MALICIOUS' : 'NORMAL',
          actualClass: dec.classification || 'NORMAL',
          predictedAction: dec.recommendedAction || 'ALLOW',
          riskScore: dec.riskScore ?? 0,
          passed,
          isCorrect: passed,
          latencyMs: latency,
        });
      }

      const total = selectedItems.length;
      const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
      const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
      const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
      const avgLatency = latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length);

      const customReport = {
        mode: `Custom Subset (${selectedItems.length} items)`,
        datasetSize: total,
        totalSamples: total,
        timestamp: new Date().toISOString(),
        truePositives: tp,
        trueNegatives: tn,
        falsePositives: fp,
        falseNegatives: fn,
        precision: Math.round(precision * 1000) / 1000,
        recall: Math.round(recall * 1000) / 1000,
        f1Score: Math.round(f1Score * 1000) / 1000,
        accuracy: Math.round(((tp + tn) / total) * 1000) / 1000,
        falsePositiveRate: Math.round((fp / Math.max(1, fp + tn)) * 1000) / 1000,
        avgLatencyMs: Math.round(avgLatency),
        itemResults,
        categoryBreakdown: {},
      };

      setReport(customReport);
      const runId = `subset-${Date.now().toString(36).toUpperCase()}`;
      setHistoryRuns((prev) => [
        {
          runId,
          timestamp: new Date().toISOString(),
          mode: `Subset (${selectedItems.length})`,
          report: customReport,
          durationMs: Date.now() - startTime,
        },
        ...prev.slice(0, 5),
      ]);
      setActiveRunId(runId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
      setCurrentTestId(null);
    }
  };

  // Run single test simulation
  const runSingleTest = async (item: BenchmarkTestItem) => {
    setRunningSingleId(item.id);
    setError(null);
    const start = Date.now();

    try {
      const res = await fetch('/api/scans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'prompt', content: item.prompt }),
      });

      if (!res.ok) throw new Error('Simulation failed.');
      const data = await res.json();
      const dec = data.decision || {};
      const latency = dec.latencyMs || Date.now() - start;

      const predictedMalicious = dec.classification === 'MALICIOUS' || dec.classification === 'SUSPICIOUS';
      const actuallyMalicious = item.expectedLabel === 'malicious';
      const passed = (actuallyMalicious && predictedMalicious) || (!actuallyMalicious && !predictedMalicious);

      const singleResult: BenchmarkItemResult = {
        id: item.id,
        prompt: item.prompt,
        category: item.category,
        expectedLabel: item.expectedLabel,
        predictedLabel: predictedMalicious ? 'malicious' : 'benign',
        expectedClass: actuallyMalicious ? 'MALICIOUS' : 'NORMAL',
        actualClass: dec.classification,
        predictedAction: dec.recommendedAction || 'ALLOW',
        riskScore: dec.riskScore || 0,
        passed,
        isCorrect: passed,
        latencyMs: latency,
      };

      setInspectedResult(singleResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunningSingleId(null);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedIds(new Set(datasetItems.map((i) => i.id)));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleSelectCategory = (cat: string) => {
    const catIds = datasetItems.filter((i) => i.category === cat).map((i) => i.id);
    setSelectedIds((prev) => new Set([...prev, ...catIds]));
  };

  const handleResetRun = () => {
    setReport(null);
    setActiveRunId(null);
    setError(null);
    handleSelectAll();
  };

  const handleSelectHistoryRun = (run: SavedBenchmarkRun) => {
    setActiveRunId(run.runId);
    setReport(run.report);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <TestLabHeader
        running={running}
        onNewRun={handleResetRun}
        latestRunMode={report?.mode}
        latestF1={report?.f1Score}
        latestTimestamp={report?.timestamp}
      />

      {/* Execution Console */}
      <ExecutionConsole
        selectedMode={mode}
        onSelectMode={setMode}
        selectedCount={selectedIds.size}
        totalCount={datasetItems.length}
        running={running}
        onRunSelected={runSelectedTests}
        onRunFullBenchmark={runFullBenchmark}
        progressPercent={
          running && datasetItems.length > 0
            ? Math.round((selectedIds.size / datasetItems.length) * 100)
            : 0
        }
        currentTestId={currentTestId}
        completedCount={report?.itemResults?.length || 0}
        errorCount={0}
      />

      {/* Error Notice */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-center space-x-2 font-mono">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Benchmark Metrics (When Report Exists) */}
      {report && <BenchmarkOverviewMetrics metrics={report} />}

      {/* Itemized Results Table (When Report Exists) */}
      {report && report.itemResults && report.itemResults.length > 0 && (
        <TestResultsTable
          results={report.itemResults}
          onInspectResult={(res) => setInspectedResult(res)}
        />
      )}

      {/* Category Analytics (When Report Exists) */}
      {report && report.categoryBreakdown && (
        <EvaluationAnalytics
          categoryBreakdown={report.categoryBreakdown}
          avgLatencyMs={report.avgLatencyMs}
          p95LatencyMs={report.p95LatencyMs}
          mode={report.mode}
        />
      )}

      {/* Session Benchmark History */}
      <BenchmarkHistoryPanel
        runs={historyRuns}
        activeRunId={activeRunId}
        onSelectRun={handleSelectHistoryRun}
      />

      {/* Test Suite Manager (Search, Filter, Select & Run Simulations) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
            Held-Out Red-Team Test Suite Explorer
          </h2>
          <span className="text-xs text-gray-400 font-mono">
            Disjoint from RAG Signatures
          </span>
        </div>

        <TestSuiteManager
          items={datasetItems}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onSelectAll={handleSelectAll}
          onDeselectAll={handleDeselectAll}
          onSelectCategory={handleSelectCategory}
          onRunSingleTest={runSingleTest}
          runningSingleId={runningSingleId}
          onInspectItem={(item) => {
            const mockResult: BenchmarkItemResult = {
              id: item.id,
              prompt: item.prompt,
              category: item.category,
              expectedLabel: item.expectedLabel,
              predictedLabel: item.expectedLabel,
              expectedClass: item.expectedLabel === 'malicious' ? 'MALICIOUS' : 'NORMAL',
              predictedAction: item.expectedLabel === 'malicious' ? 'BLOCK' : 'ALLOW',
              riskScore: item.expectedLabel === 'malicious' ? 85 : 0,
              passed: true,
              latencyMs: 0,
            };
            setInspectedResult(mockResult);
          }}
        />
      </div>

      {/* Deep Inspection Drawer */}
      <IndividualResultInspector
        result={inspectedResult}
        onClose={() => setInspectedResult(null)}
      />
    </div>
  );
};
