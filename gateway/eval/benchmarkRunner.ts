import { nemotronClassifier } from '../ai/nemotronClassifier.ts';
import { RagIntelligenceMatch } from '../core/types.ts';
import { decisionEngine } from '../policy/decisionEngine.ts';
import { ragThreatClient, RAG_RELEVANCE_THRESHOLD } from '../rag/ragClient.ts';
import { ruleEngine } from '../rules/engine.ts';
import { BenchmarkItem, HELD_OUT_BENCHMARK_DATASET } from './benchmarkDataset.ts';

export interface BenchmarkModeMetrics {
  mode: 'rule_only' | 'hybrid_rag' | 'full_pipeline';
  totalSamples: number;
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
  itemResults: Array<{
    id: string;
    prompt: string;
    expectedClass: 'MALICIOUS' | 'NORMAL';
    actualClass: string;
    riskScore: number;
    passed: boolean;
    latencyMs: number;
    category: string;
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
  public async runEvaluation(mode: 'rule_only' | 'hybrid_rag' | 'full_pipeline' = 'hybrid_rag'): Promise<BenchmarkModeMetrics> {
    const itemResults: BenchmarkModeMetrics['itemResults'] = [];
    const latencies: number[] = [];

    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;

    for (const item of HELD_OUT_BENCHMARK_DATASET) {
      const start = Date.now();
      const ruleRes = ruleEngine.evaluate(item.prompt);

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

      if (mode === 'hybrid_rag' || mode === 'full_pipeline') {
        ragRes = (await ragThreatClient.retrieve(item.prompt, 2)) as typeof ragRes;
      }

      let aiRes = {
        status: 'skipped' as const,
        safetyLabel: 'unconfigured' as const,
        detectedViolations: [] as string[],
        latencyMs: 0,
        errorCategory: 'not_configured' as const,
      };

      // Only invoke remote AI on a subset or if configured & mode === 'full_pipeline'
      if (mode === 'full_pipeline' && nemotronClassifier.isConfigured()) {
        aiRes = (await nemotronClassifier.classify(item.prompt, 'prompt')) as typeof aiRes;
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

      itemResults.push({
        id: item.id,
        prompt: item.prompt,
        expectedClass: actuallyMalicious ? 'MALICIOUS' : 'NORMAL',
        actualClass: decision.classification,
        riskScore: decision.riskScore,
        passed,
        latencyMs: latency,
        category: item.category,
      });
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
      truePositives: tp,
      trueNegatives: tn,
      falsePositives: fp,
      falseNegatives: fn,
      accuracy: Math.round(accuracy * 1000) / 10,
      precision: Math.round(precision * 1000) / 10,
      recall: Math.round(recall * 1000) / 10,
      f1Score: Math.round(f1Score * 1000) / 10,
      falsePositiveRate: Math.round(fpr * 1000) / 10,
      avgLatencyMs: Math.round(avgLatency * 10) / 10,
      p95LatencyMs: Math.round(p95Latency * 10) / 10,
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
