import React, { useState } from 'react';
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
  ChevronLeft,
  ChevronRight,
  Shield,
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
  const [isCollapsed, setIsCollapsed] = useState(false);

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
    <aside
      className={`bg-[#070A0F] border-r border-[#161F2E] flex flex-col justify-between shrink-0 min-h-[calc(100vh-4rem)] transition-all duration-300 z-30 ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="py-4 px-2.5 space-y-6">
        {/* Sidebar Collapse Toggle Button */}
        <div className="flex items-center justify-between px-2 pb-1 border-b border-gray-800/60">
          {!isCollapsed && (
            <span className="text-[10px] font-mono font-bold tracking-widest text-gray-500 uppercase">
              Navigation
            </span>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-[#141C2B] transition mx-auto cursor-pointer"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {!isCollapsed && (
              <div className="px-3 text-[10px] font-mono font-bold tracking-wider text-gray-500 uppercase">
                {section.heading}
              </div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                  } py-2.5 rounded-lg text-xs font-medium transition-all group cursor-pointer ${
                    isActive
                      ? 'bg-[#111928] text-white border-l-4 border-teal-400 shadow-sm shadow-teal-500/10'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-[#111928]/60'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive ? 'text-teal-400' : 'text-gray-400 group-hover:text-gray-200'
                      }`}
                    />
                    {!isCollapsed && <span>{item.label}</span>}
                  </div>

                  {!isCollapsed && (
                    <div className="flex items-center space-x-1.5">
                      {item.badge && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700">
                          {item.badge}
                        </span>
                      )}
                      {item.highlight && (
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-teal-950/80 text-teal-300 border border-teal-500/40 animate-pulse">
                          Live
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer Info Box */}
      <div className={`p-3 m-2.5 rounded-xl bg-[#0E1420] border border-[#1E293B] text-[11px] text-gray-400 space-y-1 ${
        isCollapsed ? 'hidden' : 'block'
      }`}>
        <div className="flex items-center justify-between text-gray-200 font-semibold font-mono text-[11px]">
          <span className="flex items-center space-x-1">
            <Shield className="w-3 h-3 text-teal-400" />
            <span>Classifier Engine</span>
          </span>
          <span className="text-teal-400 font-bold">ONLINE</span>
        </div>
        <p className="text-[10px] text-gray-400 leading-tight">
          NVIDIA Nemotron + 15-Category Deterministic Engine.
        </p>
      </div>
    </aside>
  );
};
