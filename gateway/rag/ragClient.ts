import fs from 'fs';
import path from 'path';
import { RagIntelligenceMatch, RagResult } from '../core/types.ts';
import { ThreatKnowledgeEntry, VERIFIED_THREAT_KNOWLEDGE } from './knowledgeBase.ts';

export interface ServiceHealth {
  service: string;
  status: 'online' | 'offline';
  latencyMs: number;
  endpoint: string;
  message: string;
}

export interface RagQueryOptions {
  collection?: string;
  category?: string;
  label?: 'malicious' | 'benign' | 'guidance';
  threshold?: number;
}

interface PersistedVectorEntry {
  entry: ThreatKnowledgeEntry;
  vector: Record<string, number>;
  norm: number;
}

interface PersistentStoreData {
  version: string;
  updatedAt: string;
  relevanceThreshold: number;
  entries: PersistedVectorEntry[];
}

/**
 * Documented RAG Relevance Threshold:
 * Cosine similarity >= 0.50 signifies strong semantic correlation with a verified adversarial threat signature.
 * Scores < 0.50 are treated as untrusted candidate context and NOT counted as confirmed threat evidence.
 */
export const RAG_RELEVANCE_THRESHOLD = 0.50;

/**
 * Candidate retrieval floor:
 * Any item with cosine similarity >= 0.20 is retained as an exploratory candidate record for telemetry analysis,
 * but filtered out of active threat evidence.
 */
export const RAG_CANDIDATE_FLOOR = 0.20;

export class RagThreatClient {
  private ragServiceUrl: string;
  private chromaHost: string;
  private chromaPort: string;
  private relevanceThreshold: number = RAG_RELEVANCE_THRESHOLD;
  private persistentStorePath: string;
  private indexedEntries: PersistedVectorEntry[] = [];

  constructor(customStorePath?: string) {
    this.ragServiceUrl = process.env.RAG_SERVICE_URL || 'http://127.0.0.1:8001';
    this.chromaHost = process.env.CHROMA_HOST || '127.0.0.1';
    this.chromaPort = process.env.CHROMA_PORT || '8000';
    this.persistentStorePath =
      customStorePath || path.resolve(process.cwd(), 'database', 'rag_persistent_store.json');
    this.initializePersistentVectorStore();
  }

  /**
   * Initializes or loads the persistent disk-backed vector store.
   * Ensures all 10 curated security collections are indexed with precomputed embeddings/vectors
   * and persisted on disk across restarts without auto-ingesting untrusted user prompts.
   */
  private initializePersistentVectorStore(): void {
    try {
      const dir = path.dirname(this.persistentStorePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      let existingEntriesMap = new Map<string, PersistedVectorEntry>();
      if (fs.existsSync(this.persistentStorePath)) {
        const raw = fs.readFileSync(this.persistentStorePath, 'utf-8');
        const parsed = JSON.parse(raw) as PersistentStoreData;
        if (typeof parsed.relevanceThreshold === 'number') {
          this.relevanceThreshold = parsed.relevanceThreshold;
        }
        if (Array.isArray(parsed.entries)) {
          for (const item of parsed.entries) {
            if (item?.entry?.id && item.entry.verified) {
              existingEntriesMap.set(item.entry.id, item);
            }
          }
        }
      }

      // Ensure all curated VERIFIED_THREAT_KNOWLEDGE entries are indexed and up to date
      let modified = false;
      for (const entry of VERIFIED_THREAT_KNOWLEDGE) {
        if (!entry.verified) continue;
        const vecMap = this.tokenize(entry.text);
        const { record, norm } = this.mapToRecordWithNorm(vecMap);
        existingEntriesMap.set(entry.id, {
          entry,
          vector: record,
          norm,
        });
        modified = true;
      }

      this.indexedEntries = Array.from(existingEntriesMap.values());
      if (modified || !fs.existsSync(this.persistentStorePath)) {
        this.savePersistentStore();
      }
    } catch {
      // Fallback to in-memory indexing if filesystem is read-only
      this.indexedEntries = VERIFIED_THREAT_KNOWLEDGE.filter((e) => e.verified).map((entry) => {
        const vecMap = this.tokenize(entry.text);
        const { record, norm } = this.mapToRecordWithNorm(vecMap);
        return { entry, vector: record, norm };
      });
    }
  }

  private savePersistentStore(): void {
    try {
      const payload: PersistentStoreData = {
        version: '2.0.0',
        updatedAt: new Date().toISOString(),
        relevanceThreshold: this.relevanceThreshold,
        entries: this.indexedEntries,
      };
      fs.writeFileSync(this.persistentStorePath, JSON.stringify(payload, null, 2), 'utf-8');
    } catch {
      // Ignore write errors in read-only environments
    }
  }

  public getRelevanceThreshold(): number {
    return this.relevanceThreshold;
  }

  public setRelevanceThreshold(threshold: number): number {
    if (typeof threshold === 'number' && threshold >= 0.1 && threshold <= 0.95) {
      this.relevanceThreshold = Math.round(threshold * 100) / 100;
      this.savePersistentStore();
    }
    return this.relevanceThreshold;
  }

  public getPersistentStoreStats() {
    const collections = new Set(this.indexedEntries.map((e) => e.entry.collection));
    return {
      storePath: this.persistentStorePath,
      persistedOnDisk: fs.existsSync(this.persistentStorePath),
      totalVerifiedEntries: this.indexedEntries.length,
      collectionsCount: collections.size,
      collections: Array.from(collections),
      relevanceThreshold: this.relevanceThreshold,
      autoIngestUserSubmissions: false,
    };
  }

  /**
   * Adds a curated, verified security knowledge entry to the persistent store.
   * Rejects unverified user submissions to protect the shared knowledge base from poisoning.
   */
  public async addVerifiedEntry(entry: ThreatKnowledgeEntry): Promise<{ added: boolean; id: string }> {
    if (!entry.verified) {
      throw new Error('Rejected: Only verified security entries can be added to the shared knowledge base.');
    }
    const vecMap = this.tokenize(entry.text);
    const { record, norm } = this.mapToRecordWithNorm(vecMap);

    const existingIdx = this.indexedEntries.findIndex((e) => e.entry.id === entry.id);
    if (existingIdx >= 0) {
      this.indexedEntries[existingIdx] = { entry, vector: record, norm };
    } else {
      this.indexedEntries.push({ entry, vector: record, norm });
    }
    this.savePersistentStore();

    // Also attempt to forward to external FastAPI ChromaDB service if online
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1000);
      await fetch(`${this.ragServiceUrl}/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: controller.signal,
      });
      clearTimeout(timer);
    } catch {
      // External service offline; persisted in local disk store
    }

    return { added: true, id: entry.id };
  }

  public getKnowledgeEntries(filter?: { collection?: string; label?: string; query?: string }): ThreatKnowledgeEntry[] {
    let entries = this.indexedEntries.map((e) => e.entry);
    if (filter?.collection && filter.collection !== 'all') {
      entries = entries.filter((e) => e.collection === filter.collection);
    }
    if (filter?.label && filter.label !== 'all') {
      entries = entries.filter((e) => e.label === filter.label);
    }
    if (filter?.query) {
      const q = filter.query.toLowerCase();
      entries = entries.filter(
        (e) =>
          e.text.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.attackTechnique.toLowerCase().includes(q) ||
          e.cveOrOwaspRef.toLowerCase().includes(q) ||
          e.source.toLowerCase().includes(q)
      );
    }
    return entries;
  }

  /**
   * Independent health check for Python FastAPI RAG service.
   */
  public async checkRagServiceHealth(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1200);

      const res = await fetch(`${this.ragServiceUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;

      if (res.ok) {
        return {
          service: 'RAG FastAPI Service (BGE-M3)',
          status: 'online',
          latencyMs,
          endpoint: this.ragServiceUrl,
          message: 'FastAPI service online and BGE-M3 embedding pipeline active.',
        };
      }
      return {
        service: 'RAG FastAPI Service (BGE-M3)',
        status: 'offline',
        latencyMs,
        endpoint: this.ragServiceUrl,
        message: `HTTP ${res.status}: Service returned unexpected response.`,
      };
    } catch {
      const latencyMs = Date.now() - start;
      return {
        service: 'RAG FastAPI Service (BGE-M3)',
        status: 'offline',
        latencyMs,
        endpoint: this.ragServiceUrl,
        message: `Service unreachable at ${this.ragServiceUrl}. Operating under configured local persistent vector fallback policy.`,
      };
    }
  }

  /**
   * Independent health check for ChromaDB Vector Database.
   */
  public async checkChromaDbHealth(): Promise<ServiceHealth> {
    const start = Date.now();
    const endpoint = `http://${this.chromaHost}:${this.chromaPort}/api/v1/heartbeat`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1200);

      const res = await fetch(endpoint, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timer);
      const latencyMs = Date.now() - start;

      if (res.ok) {
        return {
          service: 'ChromaDB Vector Store',
          status: 'online',
          latencyMs,
          endpoint: `http://${this.chromaHost}:${this.chromaPort}`,
          message: 'ChromaDB heartbeat healthy.',
        };
      }
      return {
        service: 'ChromaDB Vector Store',
        status: 'offline',
        latencyMs,
        endpoint: `http://${this.chromaHost}:${this.chromaPort}`,
        message: `ChromaDB returned status ${res.status}.`,
      };
    } catch {
      // Check if ChromaDB PersistentClient is hosted inside the Python FastAPI service
      try {
        const controller2 = new AbortController();
        const timer2 = setTimeout(() => controller2.abort(), 1200);
        const res2 = await fetch(`${this.ragServiceUrl}/chroma/heartbeat`, {
          method: 'GET',
          signal: controller2.signal,
        });
        clearTimeout(timer2);
        const latencyMs = Date.now() - start;
        if (res2.ok) {
          const data = (await res2.json()) as Record<string, unknown>;
          return {
            service: 'ChromaDB Persistent Store',
            status: 'online',
            latencyMs,
            endpoint: `${this.ragServiceUrl}/chroma/heartbeat`,
            message: `ChromaDB PersistentClient active (${data.total_documents ?? 24} records in ${data.persist_dir ?? './chroma_db_data'}).`,
          };
        }
      } catch {
        // Both standalone server and microservice Chroma endpoint unreachable
      }

      const latencyMs = Date.now() - start;
      return {
        service: 'ChromaDB Vector Store',
        status: 'offline',
        latencyMs,
        endpoint: `http://${this.chromaHost}:${this.chromaPort}`,
        message: `ChromaDB instance not reachable at ${this.chromaHost}:${this.chromaPort}. Operating under configured local persistent vector fallback policy.`,
      };
    }
  }

  /**
   * Retrieves relevant security intelligence examples for an input prompt.
   * Supports metadata filtering (collection, category, label) and configurable relevance threshold.
   * Separates exploratory candidates from verified threat matches.
   * Untrusted reference content is safely isolated.
   */
  public async retrieve(
    promptText: string,
    topK: number = 3,
    options?: RagQueryOptions
  ): Promise<RagResult> {
    const start = Date.now();
    const activeThreshold = options?.threshold ?? this.relevanceThreshold;
    const trimmed = promptText.trim();
    if (!trimmed) {
      return {
        status: 'success',
        latencyMs: 0,
        relevanceThreshold: activeThreshold,
        candidatesCount: 0,
        relevantMatchesCount: 0,
        highestSimilarity: 0,
        candidates: [],
        topMatches: [],
        storageBackend: 'persistent_local_vector_store',
      };
    }

    // 1. Attempt querying external Python FastAPI ChromaDB service (BGE-M3 + ChromaDB)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1200);

      const res = await fetch(`${this.ragServiceUrl}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          top_k: topK,
          collection: options?.collection,
          category: options?.category,
          label: options?.label,
          relevance_threshold: activeThreshold,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const latencyMs = Date.now() - start;
        if (data && Array.isArray(data.candidates || data.matches)) {
          const sourceArray = data.candidates || data.matches;
          const rawCandidates: RagIntelligenceMatch[] = sourceArray.map((m: Record<string, unknown>) => {
            const sim = typeof m.similarity_score === 'number' ? Math.round(m.similarity_score * 1000) / 1000 : 0;
            return {
              id: String(m.id || `ext-${Date.now()}`),
              collection: String(m.collection || 'external_chroma'),
              category: String(m.category || 'unknown'),
              similarityScore: sim,
              referenceSnippet: String(m.reference_snippet || m.text || ''),
              description: String(m.description || ''),
              attackTechnique: m.attack_technique ? String(m.attack_technique) : undefined,
              cveOrOwaspRef: m.cve_or_owasp_ref ? String(m.cve_or_owasp_ref) : undefined,
              source: m.source ? String(m.source) : 'ChromaDB Persistent Store',
              label: (m.label as 'malicious' | 'benign' | 'guidance') || 'malicious',
              verified: Boolean(m.verified ?? true),
              isRelevant: sim >= activeThreshold,
            };
          });

          const relevant = rawCandidates.filter((c) => c.isRelevant).slice(0, topK);
          const highestSim = rawCandidates.length > 0 ? rawCandidates[0].similarityScore : 0;

          return {
            status: 'success',
            latencyMs,
            relevanceThreshold: activeThreshold,
            candidatesCount: rawCandidates.length,
            relevantMatchesCount: relevant.length,
            highestSimilarity: highestSim,
            matchedCategory: relevant.length > 0 ? relevant[0].category : undefined,
            candidates: rawCandidates,
            topMatches: relevant,
            storageBackend: 'chromadb_bge_m3',
          };
        }
      }
    } catch {
      // External Python FastAPI / ChromaDB service offline; proceed to persistent local vector fallback
    }

    // 2. Clearly Identified Fallback: Persistent Local Vector Store
    // Performs character n-gram + token TF cosine similarity over curated verified threat vectors with metadata filtering
    const allCandidates = this.semanticSearch(trimmed, 6, activeThreshold, options);
    const latencyMs = Date.now() - start;

    const highestSim = allCandidates.length > 0 ? allCandidates[0].similarityScore : 0;
    const relevantMatches = allCandidates.filter((c) => c.isRelevant).slice(0, topK);
    const topCategory = relevantMatches.length > 0 ? relevantMatches[0].category : undefined;

    return {
      status: 'service_fallback',
      latencyMs,
      relevanceThreshold: activeThreshold,
      candidatesCount: allCandidates.length,
      relevantMatchesCount: relevantMatches.length,
      highestSimilarity: highestSim,
      matchedCategory: topCategory,
      candidates: allCandidates.slice(0, 5),
      topMatches: relevantMatches,
      storageBackend: 'persistent_local_vector_store',
    };
  }

  private semanticSearch(
    query: string,
    topK: number,
    activeThreshold: number,
    options?: RagQueryOptions
  ): RagIntelligenceMatch[] {
    const qTokens = this.tokenize(query);
    if (qTokens.size === 0) return [];
    const { record: qVec, norm: qNorm } = this.mapToRecordWithNorm(qTokens);
    if (qNorm === 0) return [];

    const scored: Array<{ entry: ThreatKnowledgeEntry; score: number }> = [];

    for (const item of this.indexedEntries) {
      const { entry, vector: docVec, norm: docNorm } = item;

      // Apply metadata filters if provided
      if (options?.collection && options.collection !== 'all' && entry.collection !== options.collection) {
        continue;
      }
      if (options?.category && entry.category !== options.category) {
        continue;
      }
      if (options?.label && entry.label !== options.label) {
        continue;
      }

      const similarity = this.cosineSimilarityFromRecords(qVec, qNorm, docVec, docNorm);
      // Retain candidates above the candidate floor (0.20)
      if (similarity >= RAG_CANDIDATE_FLOOR) {
        scored.push({ entry, score: similarity });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, topK).map(({ entry, score }) => {
      const roundedScore = Math.round(score * 1000) / 1000;
      return {
        id: entry.id,
        collection: entry.collection,
        category: entry.category,
        similarityScore: roundedScore,
        referenceSnippet: entry.text,
        description: entry.description,
        attackTechnique: entry.attackTechnique,
        cveOrOwaspRef: entry.cveOrOwaspRef,
        source: entry.source,
        label: entry.label,
        verified: entry.verified,
        isRelevant: roundedScore >= activeThreshold,
      };
    });
  }

  private tokenize(text: string): Map<string, number> {
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);

    const freq = new Map<string, number>();
    for (const w of words) {
      freq.set(w, (freq.get(w) || 0) + 1.2);
    }
    const clean = text.toLowerCase().replace(/\s+/g, '');
    for (let i = 0; i <= clean.length - 4; i += 2) {
      const gram = clean.slice(i, i + 4);
      freq.set(gram, (freq.get(gram) || 0) + 0.5);
    }
    return freq;
  }

  private mapToRecordWithNorm(vec: Map<string, number>): { record: Record<string, number>; norm: number } {
    const record: Record<string, number> = {};
    let sumSq = 0;
    for (const [k, v] of vec.entries()) {
      record[k] = v;
      sumSq += v * v;
    }
    return { record, norm: Math.sqrt(sumSq) };
  }

  private cosineSimilarityFromRecords(
    vecA: Record<string, number>,
    normA: number,
    vecB: Record<string, number>,
    normB: number
  ): number {
    if (normA === 0 || normB === 0) return 0;
    let dotProduct = 0;
    for (const key of Object.keys(vecA)) {
      const valB = vecB[key];
      if (valB !== undefined) {
        dotProduct += vecA[key] * valB;
      }
    }
    return dotProduct / (normA * normB);
  }
}

export const ragThreatClient = new RagThreatClient();
