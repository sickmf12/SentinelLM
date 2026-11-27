import React, { useState, useEffect } from 'react';
import { adminFetch } from '../../services/adminAuth.ts';
import { ThreatIntelHeader } from '../threat-intel/ThreatIntelHeader';
import { IntelligenceOverviewCards } from '../threat-intel/IntelligenceOverviewCards';
import { SemanticRetrievalConsole } from '../threat-intel/SemanticRetrievalConsole';
import {
  KnowledgeRepositoryExplorer,
  ThreatItem,
} from '../threat-intel/KnowledgeRepositoryExplorer';
import { SignatureInspectionDrawer } from '../threat-intel/SignatureInspectionDrawer';

export const ThreatIntelView: React.FC = () => {
  const [items, setItems] = useState<ThreatItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [healthData, setHealthData] = useState<any>(null);
  const [relevanceThreshold, setRelevanceThreshold] = useState<number>(0.50);
  const [updatingThreshold, setUpdatingThreshold] = useState<boolean>(false);
  const [inspectedItem, setInspectedItem] = useState<ThreatItem | null>(null);
  const [storeStats, setStoreStats] = useState<any>(null);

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
      if (data.storeStats) {
        setStoreStats(data.storeStats);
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

  const totalSignatures = storeStats?.totalVerifiedEntries ?? items.length;
  const collectionsCount = storeStats?.collectionsCount ?? 10;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Console Header */}
      <ThreatIntelHeader
        totalSignatures={totalSignatures}
        collectionsCount={collectionsCount}
        isChromaOnline={isChromaOnline}
        isRagOnline={isRagServiceOnline}
      />

      {/* Intelligence Overview & Threshold Cards */}
      <IntelligenceOverviewCards
        healthData={healthData}
        relevanceThreshold={relevanceThreshold}
        updatingThreshold={updatingThreshold}
        onUpdateThreshold={handleUpdateThreshold}
        totalVerifiedRecords={totalSignatures}
        collectionsCount={collectionsCount}
      />

      {/* Interactive Semantic Retrieval Console */}
      <SemanticRetrievalConsole
        onInspectSignature={(match) =>
          setInspectedItem({
            id: match.id,
            collection: match.collection,
            label: match.label || 'malicious',
            text: match.referenceSnippet,
            category: match.category,
            description: match.description,
            attackTechnique: match.attackTechnique || match.category,
            cveOrOwaspRef: match.cveOrOwaspRef || 'MITRE ATLAS',
            source: match.source || match.collection,
            verified: match.verified ?? true,
            similarityScore: match.similarityScore,
          })
        }
      />

      {/* Verified Threat Knowledge Repository Explorer */}
      <KnowledgeRepositoryExplorer
        items={items}
        search={search}
        onSearchChange={setSearch}
        activeCollection={activeCollection}
        onCollectionChange={setActiveCollection}
        onInspectItem={(item) => setInspectedItem(item)}
        loading={loading}
      />

      {/* Signature Deep Inspection Drawer / Modal */}
      <SignatureInspectionDrawer
        item={inspectedItem}
        onClose={() => setInspectedItem(null)}
      />
    </div>
  );
};
