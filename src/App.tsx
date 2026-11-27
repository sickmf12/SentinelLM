import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.tsx';
import { Sidebar, NavTab } from './components/Sidebar.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { PromptScannerView } from './components/views/PromptScannerView.tsx';
import { DocumentScannerView } from './components/views/DocumentScannerView.tsx';
import { GatewayPlaygroundView } from './components/views/GatewayPlaygroundView.tsx';
import { ProvidersView } from './components/views/ProvidersView.tsx';
import { ThreatIntelView } from './components/views/ThreatIntelView.tsx';
import { AuditLogsView } from './components/views/AuditLogsView.tsx';
import { TestLabView } from './components/views/TestLabView.tsx';
import { PolicyEngineView } from './components/views/PolicyEngineView.tsx';
import { ApiKeysView } from './components/views/ApiKeysView.tsx';
import { adminFetch } from './services/adminAuth.ts';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [health, setHealth] = useState<any | null>(null);
  const [stats, setStats] = useState<any | null>(null);
  const [events, setEvents] = useState<any[]>([]);

  const fetchGlobalData = async () => {
    try {
      const [hRes, sRes, eRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/stats'),
        adminFetch('/api/events'),
      ]);

      if (hRes.ok) setHealth(await hRes.json());
      if (sRes.ok) setStats(await sRes.json());
      if (eRes.ok) {
        setEvents(await eRes.json());
      } else {
        setEvents([]);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchGlobalData();
    const interval = setInterval(fetchGlobalData, 10000);
    const onAuthChange = () => fetchGlobalData();
    window.addEventListener('sentinel-admin-authorized', onAuthChange);
    window.addEventListener('sentinel-admin-unauthorized', onAuthChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('sentinel-admin-authorized', onAuthChange);
      window.removeEventListener('sentinel-admin-unauthorized', onAuthChange);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#080C14] text-[#F3F4F6] flex flex-col font-sans">
      {/* Global Header */}
      <Header
        currentTab={currentTab}
        health={health}
        onOpenPlayground={() => setCurrentTab('gateway-playground')}
      />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Navigation Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          activeIncidentsCount={events.length}
        />

        {/* View Content Panel */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {currentTab === 'dashboard' && (
            <DashboardView
              stats={stats}
              events={events}
              providers={health?.providers}
              dbStatus={health?.database}
              ragHealth={health?.ragService}
              chromaDb={health?.chromaDb}
              onNavigate={setCurrentTab}
            />
          )}

          {currentTab === 'prompt-scanner' && <PromptScannerView />}

          {currentTab === 'document-scanner' && <DocumentScannerView />}

          {currentTab === 'gateway-playground' && <GatewayPlaygroundView />}

          {currentTab === 'providers' && <ProvidersView />}

          {currentTab === 'threat-intel' && <ThreatIntelView />}

          {currentTab === 'audit-logs' && <AuditLogsView />}

          {currentTab === 'test-lab' && <TestLabView />}

          {currentTab === 'policy-engine' && <PolicyEngineView />}

          {currentTab === 'api-keys' && <ApiKeysView />}
        </main>
      </div>
    </div>
  );
}
