import React, { useState, useEffect, useMemo } from 'react';
import { adminFetch } from '../../services/adminAuth.ts';
import { setStoredClientApiKey } from '../../services/clientToken.ts';
import { ClientApiKey } from '../keys/types.ts';
import { KeysHeader } from '../keys/KeysHeader.tsx';
import { SecretRevealBanner } from '../keys/SecretRevealBanner.tsx';
import { KeyProvisionDrawer } from '../keys/KeyProvisionDrawer.tsx';
import { CredentialRegistry } from '../keys/CredentialRegistry.tsx';
import { CredentialInspector } from '../keys/CredentialInspector.tsx';
import { IntegrationWorkbench } from '../keys/IntegrationWorkbench.tsx';
import { UpstreamCredentialsDock } from '../keys/UpstreamCredentialsDock.tsx';

export const ApiKeysView: React.FC = () => {
  const [keys, setKeys] = useState<ClientApiKey[]>([]);
  const [selectedKeyId, setSelectedKeyId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<{
    name: string;
    secret: string;
  } | null>(null);
  const [activeGatewayKeySecret, setActiveGatewayKeySecret] = useState<string>('');

  const fetchKeys = async () => {
    setIsRefreshing(true);
    try {
      const res = await adminFetch('/api/keys');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setKeys(list);
        if (list.length > 0 && !selectedKeyId) {
          setSelectedKeyId(list[0].id);
        }
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false);
    }
  };

  const fetchActiveKey = async () => {
    try {
      const res = await adminFetch('/api/keys/active');
      if (res.ok) {
        const data = await res.json();
        if (data.apiKey) {
          setActiveGatewayKeySecret(data.apiKey);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchKeys();
    fetchActiveKey();
  }, []);

  const handleCreateKey = async (name: string, allowedModels: string[]) => {
    setIsSubmitting(true);
    try {
      const res = await adminFetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, allowedModels }),
      });

      if (res.ok) {
        const created: ClientApiKey = await res.json();
        setIsDrawerOpen(false);
        if (created.rawKeySecret) {
          setNewlyCreatedSecret({ name: created.name, secret: created.rawKeySecret });
          setStoredClientApiKey(created.rawKeySecret);
          setActiveGatewayKeySecret(created.rawKeySecret);
        }
        await fetchKeys();
        setSelectedKeyId(created.id);
      }
    } catch {
      // ignore
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await adminFetch(`/api/keys/${id}/revoke`, { method: 'PATCH' });
      if (res.ok) {
        await fetchKeys();
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteKey = async (id: string) => {
    try {
      const res = await adminFetch(`/api/keys/${id}`, { method: 'DELETE' });
      if (res.ok) {
        if (selectedKeyId === id) {
          const remaining = keys.filter((k) => k.id !== id);
          setSelectedKeyId(remaining.length > 0 ? remaining[0].id : null);
        }
        await fetchKeys();
      }
    } catch {
      // ignore
    }
  };

  const selectedKey = useMemo(() => {
    return keys.find((k) => k.id === selectedKeyId) || (keys.length > 0 ? keys[0] : null);
  }, [keys, selectedKeyId]);

  const activeCount = useMemo(() => {
    return keys.filter((k) => k.status === 'active').length;
  }, [keys]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header & Architecture Telemetry */}
      <KeysHeader
        activeCount={activeCount}
        totalCount={keys.length}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={() => setIsDrawerOpen(!isDrawerOpen)}
        onRefresh={fetchKeys}
        isRefreshing={isRefreshing}
      />

      {/* 2. One-Time Raw Secret Revelation Banner */}
      {newlyCreatedSecret && (
        <SecretRevealBanner
          name={newlyCreatedSecret.name}
          secret={newlyCreatedSecret.secret}
          onDismiss={() => setNewlyCreatedSecret(null)}
        />
      )}

      {/* 3. Provisioning Drawer */}
      <KeyProvisionDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSubmit={handleCreateKey}
        isSubmitting={isSubmitting}
      />

      {/* 4. Asymmetric Grid Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Credential Registry & Deep Inspector (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <CredentialRegistry
            keys={keys}
            selectedKeyId={selectedKey?.id || null}
            onSelectKey={(id) => setSelectedKeyId(id)}
            onRevokeKey={handleRevokeKey}
            onDeleteKey={handleDeleteKey}
          />

          <CredentialInspector apiKey={selectedKey} />
        </div>

        {/* Right Column: Drop-in Integration & Upstream Provider Dock (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <IntegrationWorkbench
            selectedKey={selectedKey}
            activeGatewayKeySecret={activeGatewayKeySecret}
          />

          <UpstreamCredentialsDock />
        </div>
      </div>
    </div>
  );
};
