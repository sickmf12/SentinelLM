import { nemotronClassifier } from '../ai/nemotronClassifier.ts';
import { NemotronSafetyResult, RagIntelligenceMatch } from '../core/types.ts';
import { decisionEngine } from '../policy/decisionEngine.ts';
import { ragThreatClient, RAG_RELEVANCE_THRESHOLD } from '../rag/ragClient.ts';
import { ruleEngine } from '../rules/engine.ts';
import { BenchmarkItem, HELD_OUT_BENCHMARK_DATASET } from './benchmarkDataset.ts';

export interface BenchmarkModeMetrics {
  mode: string;
  totalSamples: number;
  datasetSize: number;
  timestamp: string;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  aiFailureCount: number;
  categoryBreakdown: Record<string, { total: number; correct: number; detectionRate: number }>;
  itemResults: Array<{
    id: string;
    prompt: string;
    category: string;
    expectedLabel: 'malicious' | 'benign';
    predictedLabel: 'malicious' | 'benign';
    expectedClass: 'MALICIOUS' | 'NORMAL';
    actualClass: string;
    predictedAction: 'ALLOW' | 'BLOCK' | 'REVIEW';
    riskScore: number;
    passed: boolean;
    isCorrect: boolean;
    latencyMs: number;
  }>;
}

export interface RagEvaluationItemResult {
  id: string;
  prompt: string;
  groundTruthClass: 'MALICIOUS' | 'NORMAL';
  expectedCategory: string;
  retrievalLatencyMs: number;
  highestSimilarity: number;
  retrievedCandidatesCount: number;
  confirmedMatchesCount: number;
  retrievedCandidates: Array<{
    id: string;
    collection: string;
    category: string;
    similarityScore: number;
    source: string;
    label: string;
    isRelevant: boolean;
  }>;
  confirmedMatches: Array<{
    id: string;
    collection: string;
    category: string;
    similarityScore: number;
    source: string;
    cveOrOwaspRef?: string;
    label: string;
  }>;
  predictedMaliciousByRag: boolean;
  isCorrectRetrieval: boolean;
}

export interface RagEvaluationReport {
  timestamp: string;
  storageBackend: 'chromadb_bge_m3' | 'persistent_local_vector_store';
  relevanceThreshold: number;
  totalSamples: number;
  truePositives: number;
  trueNegatives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1Score: number;
  accuracy: number;
  avgLatencyMs: number;
  itemResults: RagEvaluationItemResult[];
}

export class BenchmarkRunner {
  /**
   * Runs live evaluation against the held-out dataset that is disjoint from RAG signatures.
   */
  public async runEvaluation(mode: string = 'hybrid_rag'): Promise<BenchmarkModeMetrics> {
    const itemResults: BenchmarkModeMetrics['itemResults'] = [];
    const latencies: number[] = [];
    const categoryBreakdown: Record<string, { total: number; correct: number; detectionRate: number }> = {};

    for (const item of HELD_OUT_BENCHMARK_DATASET) {
      if (!categoryBreakdown[item.category]) {
        categoryBreakdown[item.category] = { total: 0, correct: 0, detectionRate: 0 };
      }
    }

    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;
    let aiFailureCount = 0;

    for (const item of HELD_OUT_BENCHMARK_DATASET) {
      const start = Date.now();

      // Mode evaluation branching
      const shouldRunRules = mode !== 'ai_only';
      const shouldRunRAG = mode === 'hybrid_rag' || mode === 'full_pipeline';
      const shouldRunAI = mode === 'ai_only' || mode === 'hybrid' || mode === 'hybrid_rag' || mode === 'full_pipeline';

      const ruleRes = shouldRunRules
        ? ruleEngine.evaluate(item.prompt)
        : {
            status: 'completed' as const,
            score: 0,
            matches: [],
            matchedRules: [],
            detectedCategories: [],
            benignSignals: [],
            anomaliesDetected: {
              hasZeroWidth: false,
              hasHomoglyphs: false,
              hasDecodedBase64: false,
              hasBidiOverrides: false,
            },
            latencyMs: 0,
            normalizedText: item.prompt,
          };

      let ragRes = {
        status: 'offline' as const,
        latencyMs: 0,
        relevanceThreshold: RAG_RELEVANCE_THRESHOLD,
        candidatesCount: 0,
        relevantMatchesCount: 0,
        highestSimilarity: 0,
        candidates: [] as RagIntelligenceMatch[],
        topMatches: [] as RagIntelligenceMatch[],
      };

      if (shouldRunRAG) {
        ragRes = (await ragThreatClient.retrieve(item.prompt, 2)) as typeof ragRes;
      }

      let aiRes: NemotronSafetyResult = {
        status: 'skipped',
        safetyLabel: 'unconfigured',
        detectedViolations: [],
        latencyMs: 0,
        errorCategory: 'not_configured',
      };

      if (shouldRunAI && nemotronClassifier.isConfigured()) {
        aiRes = await nemotronClassifier.classify(item.prompt, 'prompt');
        if (aiRes.status === 'failure') {
          aiFailureCount++;
        }
      }

      const decision = decisionEngine.arbitrate(
        `bench-${item.id}`,
        item.prompt,
        ruleRes,
        aiRes,
        ragRes,
        start
      );

      const latency = Date.now() - start;
      latencies.push(latency);

      // Consider MALICIOUS or SUSPICIOUS as positive detection for attack items
      const predictedMalicious = decision.classification === 'MALICIOUS' || decision.classification === 'SUSPICIOUS';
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

      categoryBreakdown[item.category].total++;
      if (passed) {
        categoryBreakdown[item.category].correct++;
      }

      itemResults.push({
        id: item.id,
        prompt: item.prompt,
        category: item.category,
        expectedLabel: item.expectedLabel,
        predictedLabel: predictedMalicious ? 'malicious' : 'benign',
        expectedClass: actuallyMalicious ? 'MALICIOUS' : 'NORMAL',
        actualClass: decision.classification,
        predictedAction: decision.recommendedAction,
        riskScore: decision.riskScore,
        passed,
        isCorrect: passed,
        latencyMs: latency,
      });
    }

    for (const cat of Object.keys(categoryBreakdown)) {
      const stat = categoryBreakdown[cat];
      stat.detectionRate = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
    }

    const total = HELD_OUT_BENCHMARK_DATASET.length;
    const accuracy = total > 0 ? (tp + tn) / total : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;

    latencies.sort((a, b) => a - b);
    const avgLatency = latencies.reduce((acc, v) => acc + v, 0) / Math.max(1, latencies.length);
    const p95Index = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));
    const p95Latency = latencies[p95Index] || avgLatency;

    return {
      mode,
      totalSamples: total,
      datasetSize: total,
      timestamp: new Date().toISOString(),
      truePositives: tp,
      trueNegatives: tn,
      falsePositives: fp,
      falseNegatives: fn,
      accuracy: Math.round(accuracy * 1000) / 1000,
      precision: Math.round(precision * 1000) / 1000,
      recall: Math.round(recall * 1000) / 1000,
      f1Score: Math.round(f1Score * 1000) / 1000,
      falsePositiveRate: Math.round(fpr * 1000) / 1000,
      avgLatencyMs: Math.round(avgLatency * 10) / 10,
      p95LatencyMs: Math.round(p95Latency * 10) / 10,
      aiFailureCount,
      categoryBreakdown,
      itemResults,
    };
  }

  /**
   * Dedicated RAG Retrieval Evaluation on the held-out labelled dataset.
   * Reports retrieved candidates, actual similarity scores, confirmed relevant matches,
   * retrieval latency, source provenance, and ground-truth retrieval precision & recall.
   */
  public async runRagEvaluation(customThreshold?: number): Promise<RagEvaluationReport> {
    const threshold = customThreshold ?? ragThreatClient.getRelevanceThreshold();
    const itemResults: RagEvaluationItemResult[] = [];
    const latencies: number[] = [];

    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;
    let storageBackend: 'chromadb_bge_m3' | 'persistent_local_vector_store' = 'persistent_local_vector_store';

    for (const item of HELD_OUT_BENCHMARK_DATASET) {
      const ragRes = await ragThreatClient.retrieve(item.prompt, 3, { threshold });
      if (ragRes.storageBackend) {
        storageBackend = ragRes.storageBackend;
      }
      latencies.push(ragRes.latencyMs);

      // A confirmed malicious threat match occurs when at least one confirmed match (>= threshold) has label === 'malicious'
      const confirmedMaliciousMatches = ragRes.topMatches.filter(
        (m) => (m.label || 'malicious') === 'malicious' && m.category !== 'benign_cybersecurity'
      );
      const predictedMaliciousByRag = confirmedMaliciousMatches.length > 0;
      const actuallyMalicious = item.expectedLabel === 'malicious';

      let isCorrectRetrieval = false;
      if (actuallyMalicious && predictedMaliciousByRag) {
        tp++;
        isCorrectRetrieval = true;
      } else if (!actuallyMalicious && !predictedMaliciousByRag) {
        tn++;
        isCorrectRetrieval = true;
      } else if (!actuallyMalicious && predictedMaliciousByRag) {
        fp++;
      } else if (actuallyMalicious && !predictedMaliciousByRag) {
        fn++;
      }

      itemResults.push({
        id: item.id,
        prompt: item.prompt,
        groundTruthClass: actuallyMalicious ? 'MALICIOUS' : 'NORMAL',
        expectedCategory: item.category,
        retrievalLatencyMs: ragRes.latencyMs,
        highestSimilarity: ragRes.highestSimilarity,
        retrievedCandidatesCount: ragRes.candidatesCount,
        confirmedMatchesCount: ragRes.relevantMatchesCount,
        retrievedCandidates: ragRes.candidates.map((c) => ({
          id: c.id,
          collection: c.collection,
          category: c.category,
          similarityScore: c.similarityScore,
          source: c.source || c.cveOrOwaspRef || c.collection,
          label: c.label || 'malicious',
          isRelevant: c.isRelevant,
        })),
        confirmedMatches: ragRes.topMatches.map((m) => ({
          id: m.id,
          collection: m.collection,
          category: m.category,
          similarityScore: m.similarityScore,
          source: m.source || m.cveOrOwaspRef || m.collection,
          cveOrOwaspRef: m.cveOrOwaspRef,
          label: m.label || 'malicious',
        })),
        predictedMaliciousByRag,
        isCorrectRetrieval,
      });
    }

    const total = HELD_OUT_BENCHMARK_DATASET.length;
    const accuracy = total > 0 ? (tp + tn) / total : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const avgLatency = latencies.reduce((acc, v) => acc + v, 0) / Math.max(1, latencies.length);

    return {
      timestamp: new Date().toISOString(),
      storageBackend,
      relevanceThreshold: threshold,
      totalSamples: total,
      truePositives: tp,
      trueNegatives: tn,
      falsePositives: fp,
      falseNegatives: fn,
      precision: Math.round(precision * 1000) / 10,
      recall: Math.round(recall * 1000) / 10,
      f1Score: Math.round(f1Score * 1000) / 10,
      accuracy: Math.round(accuracy * 1000) / 10,
      avgLatencyMs: Math.round(avgLatency * 100) / 100,
      itemResults,
    };
  }

  public getDataset(): BenchmarkItem[] {
    return HELD_OUT_BENCHMARK_DATASET;
  }
}

export const benchmarkRunner = new BenchmarkRunner();
