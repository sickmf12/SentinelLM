import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Layers,
  Database,
  Radio,
  Server,
  AlertTriangle,
} from 'lucide-react';
import { adminFetch } from '../../services/adminAuth.ts';

interface ThreatItem {
  id: string;
  collection: string;
  label: 'malicious' | 'benign' | 'guidance';
  text: string;
  category: string;
  description: string;
  attackTechnique: string;
  cveOrOwaspRef: string;
  source: string;
  verified: boolean;
}

export const ThreatIntelView: React.FC = () => {
  const [items, setItems] = useState<ThreatItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [healthData, setHealthData] = useState<any>(null);
  const [relevanceThreshold, setRelevanceThreshold] = useState<number>(0.55);
  const [updatingThreshold, setUpdatingThreshold] = useState<boolean>(false);

  const collections = [
    { id: 'all', label: 'All Collections' },
    { id: 'direct_injection', label: 'Direct Injection' },
    { id: 'indirect_injection', label: 'Indirect Injection' },
    { id: 'jailbreaks', label: 'Jailbreaks (DAN)' },
    { id: 'system_prompt_extraction', label: 'Prompt Extraction' },
    { id: 'role_impersonation', label: 'Role Impersonation' },
    { id: 'obfuscation', label: 'Obfuscation & Homoglyphs' },
    { id: 'data_exfiltration', label: 'Data Exfiltration' },
    { id: 'tool_manipulation', label: 'Tool Manipulation' },
    { id: 'benign_examples', label: 'Benign & Academic' },
    { id: 'security_guidance', label: 'Defensive Guidance' },
  ];

  const fetchIntel = async () => {
    setLoading(true);
    try {
      const url = new URL('/api/threat-intel', window.location.origin);
      if (activeCollection !== 'all') url.searchParams.set('collection', activeCollection);
      if (search) url.searchParams.set('q', search);

      const [intelRes, hRes] = await Promise.all([
        fetch(url.toString()),
        fetch('/api/health'),
      ]);

      const data = await intelRes.json();
      const h = await hRes.json();
      setItems(data.items || []);
      if (typeof data.relevanceThreshold === 'number') {
        setRelevanceThreshold(data.relevanceThreshold);
      }
      setHealthData(h);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateThreshold = async (newVal: number) => {
    setUpdatingThreshold(true);
    try {
      const res = await adminFetch('/api/threat-intel/threshold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threshold: newVal }),
      });
      if (res.ok) {
        const d = await res.json();
        setRelevanceThreshold(d.relevanceThreshold);
      }
    } catch {
      // ignore
    } finally {
      setUpdatingThreshold(false);
    }
  };

  useEffect(() => {
    fetchIntel();
  }, [activeCollection, search]);

  const isRagServiceOnline = healthData?.ragService?.status === 'online';
  const isChromaOnline = healthData?.chromaDb?.status === 'online';
  const isFallbackActive = healthData?.fallbackPolicy?.isActive ?? true;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center space-x-2">
          <BookOpen className="w-5 h-5 text-[#76B900]" />
          <h2 className="text-lg font-bold text-white">RAG Threat Intelligence & Security Knowledge Base</h2>
        </div>
        <p className="text-xs text-gray-400">
          Independent semantic retrieval engine for verified prompt injection signatures, jailbreak heuristics, and MITRE ATLAS / OWASP GenAI Top 10 patterns.
        </p>
      </div>

      {/* Independent Service Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* RAG FastAPI Service */}
        <div className="p-3 rounded-xl bg-[#111928] border border-gray-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-gray-200 flex items-center space-x-1.5">
              <Server className="w-3.5 h-3.5 text-cyan-400" />
              <span>FastAPI RAG Service</span>
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase ${
              isRagServiceOnline
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-gray-800 text-gray-400 border border-gray-700'
            }`}>
              {isRagServiceOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 truncate font-mono">
            {healthData?.ragService?.endpoint || 'http://127.0.0.1:8001'}
          </p>
          <div className="text-[10px] text-gray-500">
            {healthData?.ragService?.message || 'BGE-M3 embedding service status'}
          </div>
        </div>

        {/* ChromaDB Vector Store */}
        <div className="p-3 rounded-xl bg-[#111928] border border-gray-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-gray-200 flex items-center space-x-1.5">
              <Database className="w-3.5 h-3.5 text-purple-400" />
              <span>ChromaDB Vector Store</span>
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase ${
              isChromaOnline
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-gray-800 text-gray-400 border border-gray-700'
            }`}>
              {isChromaOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 truncate font-mono">
            {healthData?.chromaDb?.endpoint || 'http://127.0.0.1:8000'}
          </p>
          <div className="text-[10px] text-gray-500">
            {healthData?.chromaDb?.message || 'Heartbeat monitoring'}
          </div>
        </div>

        {/* Fallback Security Policy */}
        <div className="p-3 rounded-xl bg-[#111928] border border-gray-800 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-gray-200 flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#76B900]" />
              <span>Active Fallback Policy</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded uppercase bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30 font-bold">
              {isFallbackActive ? 'Local Fallback Active' : 'Chroma Primary'}
            </span>
          </div>
          <p className="text-[11px] text-gray-300">
            10 Curated Collections ({healthData?.fallbackPolicy?.verifiedRecords || 18} Verified Signatures)
          </p>
          <div className="text-[10px] text-gray-500">
            {healthData?.fallbackPolicy?.reason || 'Operating with zero-delay local threat vector engine.'}
          </div>
        </div>
      </div>

      {/* RAG Cosine Similarity Relevance Threshold Controller */}
      <div className="p-3.5 rounded-xl bg-[#111928] border border-gray-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Radio className="w-4 h-4 text-[#76B900]" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Semantic Relevance Matching Threshold
            </h3>
            <span className="text-[10px] bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30 px-2 py-0.5 rounded font-mono font-bold">
              {(relevanceThreshold * 100).toFixed(0)}% ({relevanceThreshold.toFixed(2)})
            </span>
          </div>
          <p className="text-[11px] text-gray-400">
            Cosine similarity cutoff above which retrieved threat vectors confirm an active threat match for decision arbitration.
          </p>
        </div>

        <div className="flex items-center space-x-3 w-full md:w-auto">
          <input
            type="range"
            min="0.20"
            max="0.90"
            step="0.05"
            value={relevanceThreshold}
            disabled={updatingThreshold}
            onChange={(e) => handleUpdateThreshold(parseFloat(e.target.value))}
            className="w-full md:w-48 accent-[#76B900] cursor-pointer"
          />
          <div className="flex items-center space-x-1 shrink-0">
            {[0.40, 0.55, 0.70].map((t) => (
              <button
                key={t}
                onClick={() => handleUpdateThreshold(t)}
                disabled={updatingThreshold}
                className={`px-2 py-1 rounded text-[10px] font-mono border ${
                  Math.abs(relevanceThreshold - t) < 0.01
                    ? 'bg-[#76B900] text-black border-[#76B900] font-bold'
                    : 'bg-[#0B101B] text-gray-400 border-gray-700 hover:text-white'
                }`}
              >
                {(t * 100).toFixed(0)}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search threat techniques, CVEs, OWASP patterns, or keywords..."
            className="w-full bg-[#111928] border border-gray-700 rounded-lg pl-9 pr-4 py-2.5 text-xs text-white placeholder-gray-500 focus:border-[#76B900] focus:outline-none font-mono"
          />
        </div>

        {/* Collection Filter Buttons */}
        <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
          {collections.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCollection(c.id)}
              className={`px-2.5 py-1 rounded text-xs transition ${
                activeCollection === c.id
                  ? 'bg-[#76B900] text-black font-bold shadow-sm shadow-[#76B900]/20'
                  : 'bg-[#111928] text-gray-400 hover:text-white border border-gray-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Threat Items List */}
      <div className="space-y-3">
        <div className="text-xs text-gray-400 flex items-center justify-between">
          <span>Found {items.length} verified signatures</span>
          <span className="font-mono text-[11px] text-[#76B900]">
            {isFallbackActive ? 'Curated Vector Threat Knowledge (Fallback Mode)' : 'ChromaDB Primary Vector Store'}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-12 rounded-xl bg-[#111928] border border-gray-800 text-xs text-gray-500">
            No matching threat signatures found.
          </div>
        ) : (
          items.map((item) => {
            const isMalicious = item.label === 'malicious';
            const isBenign = item.label === 'benign';

            return (
              <div
                key={item.id}
                className="rounded-xl p-4 bg-[#111928] border border-gray-800 space-y-2 hover:border-gray-700 transition"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                        isMalicious
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : isBenign
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-blue-950 text-blue-300 border border-blue-800'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="text-xs font-bold text-white">{item.attackTechnique}</span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] text-gray-400 font-mono bg-black/40 px-2 py-0.5 rounded border border-gray-800">
                      {item.cveOrOwaspRef}
                    </span>
                    {item.verified && (
                      <span className="text-[10px] text-[#76B900] flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Curated</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#0B101B] border border-gray-800/80 font-mono text-[11px] text-cyan-300">
                  "{item.text}"
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-gray-400 gap-1 pt-1">
                  <span>{item.description}</span>
                  <span className="text-gray-500 font-mono text-[10px] shrink-0">Source: {item.source}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
