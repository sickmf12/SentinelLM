import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Database,
  Lock,
  Unlock,
  Radio,
  Cpu,
  Terminal,
} from 'lucide-react';

interface AuditTelemetryHeaderProps {
  totalEvents: number;
  totalAuditLogs: number;
  totalGatewayRequests: number;
  dbStatus: string;
  isDbConfigured: boolean;
  isAdminAuthenticated: boolean;
  loading: boolean;
  onRefresh: () => void;
  onOpenAuthModal?: () => void;
}

export const AuditTelemetryHeader: React.FC<AuditTelemetryHeaderProps> = ({
  totalEvents,
  totalAuditLogs,
  totalGatewayRequests,
  dbStatus,
  isDbConfigured,
  isAdminAuthenticated,
  loading,
  onRefresh,
  onOpenAuthModal,
}) => {
  return (
    <div className="space-y-3 pb-2 border-b border-gray-800/80">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-gray-400 mb-1">
            <span className="text-[#2DD4BF] font-semibold">SENTINEL-SOC</span>
            <span>/</span>
            <span>OPERATIONS CONSOLE</span>
            <span>/</span>
            <span className="text-gray-200">AUDIT & TELEMETRY</span>
          </div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center space-x-2">
              <span>Security Operations & Investigation Center</span>
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#14F195]/10 text-[#14F195] border border-[#14F195]/30">
              SOC Tier-2 Console
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1 max-w-2xl">
            Live forensic telemetry, multi-tiered security event inspection, and administrative audit trails backed by PostgreSQL relational persistence.
          </p>
        </div>

        {/* Global Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#0E1420] hover:bg-gray-800 border border-gray-700/80 text-xs text-gray-200 transition"
            title="Refresh all telemetry and audit feeds"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#2DD4BF] ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Data</span>
          </button>

          {!isAdminAuthenticated && onOpenAuthModal && (
            <button
              onClick={onOpenAuthModal}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-amber-950/40 hover:bg-amber-900/50 border border-amber-600/50 text-xs text-amber-200 font-medium transition"
              title="Unlock full administrative logs and sensitive telemetry"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Unlock Admin Clearance</span>
            </button>
          )}
        </div>
      </div>

      {/* Telemetry Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
        {/* Persistence Engine */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Database className="w-3.5 h-3.5 text-[#2DD4BF]" />
          <span className="text-gray-400">Persistence:</span>
          <span className={dbStatus === 'connected' ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
            {dbStatus === 'connected' ? 'PostgreSQL 16' : 'Local Fallback'}
          </span>
        </div>

        {/* Clearance State */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          {isAdminAuthenticated ? (
            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="text-gray-400">Clearance:</span>
          <span className={isAdminAuthenticated ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
            {isAdminAuthenticated ? 'Admin Active' : 'Session Locked'}
          </span>
        </div>

        {/* Security Events Recorded */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          <span className="text-gray-400">Events Index:</span>
          <span className="text-gray-200 font-semibold">{totalEvents} records</span>
        </div>

        {/* Audit Trail Recorded */}
        <div className="flex items-center space-x-2 px-3 py-1.5 rounded-md bg-[#0A0E17] border border-gray-800">
          <Terminal className="w-3.5 h-3.5 text-[#14F195]" />
          <span className="text-gray-400">Audit Logs:</span>
          <span className="text-gray-200 font-semibold">{totalAuditLogs} actions</span>
        </div>
      </div>
    </div>
  );
};
