import React from 'react';
import {
  LayoutDashboard,
  ShieldAlert,
  FileSearch,
  Terminal,
  Network,
  BookOpen,
  History,
  FlaskConical,
  Sliders,
  KeyRound,
} from 'lucide-react';

export type NavTab = 
  | 'dashboard'
  | 'prompt-scanner'
  | 'document-scanner'
  | 'gateway-playground'
  | 'providers'
  | 'threat-intel'
  | 'audit-logs'
  | 'test-lab'
  | 'policy-engine'
  | 'api-keys';

interface SidebarProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  activeIncidentsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onTabChange, activeIncidentsCount = 0 }) => {
  const navSections = [
    {
      heading: 'ANALYSIS & GATEWAY',
      items: [
        { id: 'dashboard' as NavTab, label: 'Overview Dashboard', icon: LayoutDashboard },
        { id: 'prompt-scanner' as NavTab, label: 'Prompt Scanner', icon: ShieldAlert, badge: 'Auto' },
        { id: 'document-scanner' as NavTab, label: 'Document & Images', icon: FileSearch, badge: 'PDF' },
        { id: 'gateway-playground' as NavTab, label: 'LLM Gateway', icon: Terminal, highlight: true },
      ],
    },
    {
      heading: 'SECURITY & INTELLIGENCE',
      items: [
        { id: 'threat-intel' as NavTab, label: 'Knowledge Base (RAG)', icon: BookOpen },
        { id: 'audit-logs' as NavTab, label: 'Audit & Telemetry', icon: History },
        { id: 'test-lab' as NavTab, label: 'Test Lab & Evaluation', icon: FlaskConical },
      ],
    },
    {
      heading: 'CONFIGURATION',
      items: [
        { id: 'providers' as NavTab, label: 'Provider Management', icon: Network },
        { id: 'policy-engine' as NavTab, label: 'Policy & Decision Rules', icon: Sliders },
        { id: 'api-keys' as NavTab, label: 'API Keys & Integration', icon: KeyRound },
      ],
    },
  ];

  return (
    <aside className="w-64 bg-[#0B101B] border-r border-gray-800 flex flex-col justify-between shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="py-4 px-3 space-y-6">
        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            <div className="px-3 text-[10px] font-bold tracking-wider text-gray-500 uppercase">
              {section.heading}
            </div>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all group ${
                    isActive
                      ? 'bg-[#111928] text-white border-l-4 border-[#76B900] shadow-sm'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-[#111928]/50'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-[#76B900]' : 'text-gray-400 group-hover:text-gray-300'
                    }`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700">
                      {item.badge}
                    </span>
                  )}
                  {item.highlight && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#76B900]/20 text-[#76B900] border border-[#76B900]/30 animate-pulse">
                      Live
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer Info Box */}
      <div className="p-4 m-3 rounded-lg bg-[#111928] border border-gray-800 text-[11px] text-gray-400 space-y-1.5">
        <div className="flex items-center justify-between text-gray-300 font-semibold">
          <span>Classifier Engine</span>
          <span className="text-[#76B900]">Active</span>
        </div>
        <p className="text-[10px] text-gray-500">
          NVIDIA Nemotron 3.5 Content Safety + Deterministic 15-Category Engine.
        </p>
      </div>
    </aside>
  );
};
