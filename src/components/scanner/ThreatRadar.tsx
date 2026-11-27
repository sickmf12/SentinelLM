import React from 'react';
import { Shield, ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';

export type RadarStatus = 'idle' | 'scanning' | 'allow' | 'block' | 'warning';

interface ThreatRadarProps {
  status: RadarStatus;
  riskScore?: number;
  threatCategory?: string;
  violationsCount?: number;
  className?: string;
}

export const ThreatRadar: React.FC<ThreatRadarProps> = ({
  status,
  riskScore = 0,
  threatCategory,
  violationsCount = 0,
  className = 'w-56 h-56 sm:w-64 sm:h-64',
}) => {
  const isScanning = status === 'scanning';
  const isBlock = status === 'block';
  const isAllow = status === 'allow';
  const isWarning = status === 'warning';

  // Coordinate math for radar display (center = 100, 100)
  const center = 100;

  // Determine radar theme colors based on state
  const ringStroke = isBlock
    ? 'rgba(244, 63, 94, 0.35)'
    : isAllow
    ? 'rgba(16, 185, 129, 0.35)'
    : isWarning
    ? 'rgba(245, 158, 11, 0.35)'
    : isScanning
    ? 'rgba(45, 212, 191, 0.45)'
    : 'rgba(45, 212, 191, 0.2)';

  const sweepColor = isBlock
    ? 'from-rose-500/20 via-rose-500/5 to-transparent'
    : isWarning
    ? 'from-amber-500/20 via-amber-500/5 to-transparent'
    : 'from-teal-400/25 via-teal-400/5 to-transparent';

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      {/* Ambient background glow */}
      <div
        className="absolute inset-0 rounded-full blur-2xl opacity-40 transition-all duration-700 pointer-events-none"
        style={{
          background: isBlock
            ? 'radial-gradient(circle, rgba(244,63,94,0.4) 0%, transparent 70%)'
            : isAllow
            ? 'radial-gradient(circle, rgba(16,185,129,0.35) 0%, transparent 70%)'
            : isWarning
            ? 'radial-gradient(circle, rgba(245,158,11,0.35) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(45,212,191,0.3) 0%, transparent 70%)',
        }}
      />

      {/* SVG Radar Framework */}
      <svg
        viewBox="0 0 200 200"
        className="relative z-10 w-full h-full drop-shadow-lg"
      >
        <defs>
          {/* Scanning Sweep Cone Gradient */}
          <linearGradient id="sweepGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
          </linearGradient>

          {/* Core Shield Glow Gradient */}
          <radialGradient id="radarCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.5" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Circular Boundary */}
        <circle
          cx={center}
          cy={center}
          r="92"
          fill="#060910"
          stroke={ringStroke}
          strokeWidth="1.5"
        />

        {/* Mid Range Ring */}
        <circle
          cx={center}
          cy={center}
          r="66"
          fill="none"
          stroke={ringStroke}
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Inner Range Ring */}
        <circle
          cx={center}
          cy={center}
          r="40"
          fill="none"
          stroke={ringStroke}
          strokeWidth="1"
        />

        {/* Polar Axis Lines */}
        <line x1={center} y1="8" x2={center} y2="192" stroke={ringStroke} strokeWidth="1" strokeOpacity="0.6" />
        <line x1="8" y1={center} x2="192" y2={center} stroke={ringStroke} strokeWidth="1" strokeOpacity="0.6" />

        {/* 45° Diagonal Grid Crosshairs */}
        <line x1="35" y1="35" x2="165" y2="165" stroke={ringStroke} strokeWidth="0.75" strokeOpacity="0.3" strokeDasharray="2 3" />
        <line x1="165" y1="35" x2="35" y2="165" stroke={ringStroke} strokeWidth="0.75" strokeOpacity="0.3" strokeDasharray="2 3" />

        {/* Compass Cardinal Marks */}
        <text x="100" y="20" fill="#64748B" fontSize="7" fontFamily="monospace" textAnchor="middle">000°</text>
        <text x="184" y="102" fill="#64748B" fontSize="7" fontFamily="monospace" textAnchor="middle">090°</text>
        <text x="100" y="188" fill="#64748B" fontSize="7" fontFamily="monospace" textAnchor="middle">180°</text>
        <text x="16" y="102" fill="#64748B" fontSize="7" fontFamily="monospace" textAnchor="middle">270°</text>

        {/* Scanning Sweep Sector Animation */}
        {isScanning && (
          <g className="origin-center animate-[spin_3s_linear_infinite]">
            {/* 60° Sweep Wedge */}
            <path
              d="M100 100 L100 8 A92 92 0 0 1 180 54 Z"
              fill="url(#sweepGradient)"
            />
            {/* Leading Sweep Scanner Line */}
            <line
              x1="100"
              y1="100"
              x2="180"
              y2="54"
              stroke="#5EEAD4"
              strokeWidth="2"
              strokeLinecap="round"
              className="drop-shadow-[0_0_8px_#5EEAD4]"
            />
          </g>
        )}

        {/* BLOCK Threat Indicator Markers (Plotted on perimeter from actual detected threat) */}
        {isBlock && (
          <g>
            {/* Primary Threat Ping Marker 1 */}
            <circle cx="145" cy="55" r="5" fill="#F43F5E" className="animate-pulse" />
            <circle cx="145" cy="55" r="9" fill="none" stroke="#F43F5E" strokeWidth="1" strokeOpacity="0.6" className="animate-ping" />
            {violationsCount > 1 && (
              <>
                <circle cx="55" cy="140" r="4" fill="#F43F5E" />
                <circle cx="150" cy="130" r="3.5" fill="#FB923C" />
              </>
            )}
          </g>
        )}

        {/* ALLOW Verified Safe Indicator Ring */}
        {isAllow && (
          <circle
            cx={center}
            cy={center}
            r="92"
            fill="none"
            stroke="#10B981"
            strokeWidth="2.5"
            strokeOpacity="0.7"
            className="animate-pulse"
          />
        )}

        {/* Central Core Hexagon with Shield Icon */}
        <polygon
          points="100,82 116,91 116,109 100,118 84,109 84,91"
          fill="#0B1321"
          stroke={
            isBlock
              ? '#F43F5E'
              : isAllow
              ? '#10B981'
              : isWarning
              ? '#F59E0B'
              : '#2DD4BF'
          }
          strokeWidth="2"
        />
      </svg>

      {/* Central Icon inside Hexagon Core */}
      <div className="absolute z-20 pointer-events-none">
        {isBlock ? (
          <ShieldAlert className="w-5 h-5 text-rose-400 animate-pulse" />
        ) : isAllow ? (
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
        ) : isWarning ? (
          <AlertTriangle className="w-5 h-5 text-amber-400" />
        ) : (
          <Shield className={`w-5 h-5 ${isScanning ? 'text-teal-300 animate-pulse' : 'text-teal-400'}`} />
        )}
      </div>

      {/* Live Status Label beneath radar */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap z-20">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${
            isScanning
              ? 'bg-teal-950/80 border-teal-500/60 text-teal-300 animate-pulse'
              : isBlock
              ? 'bg-rose-950/80 border-rose-700/80 text-rose-300'
              : isAllow
              ? 'bg-emerald-950/80 border-emerald-700/80 text-emerald-300'
              : isWarning
              ? 'bg-amber-950/80 border-amber-700/80 text-amber-300'
              : 'bg-[#0E1624] border-gray-800 text-gray-400'
          }`}
        >
          {isScanning
            ? '● SCANNING PROMPT...'
            : isBlock
            ? `● THREAT DETECTED (${riskScore}/100)`
            : isAllow
            ? '● VERIFIED SAFE (0/100)'
            : isWarning
            ? `● REVIEW RECOMMENDED (${riskScore}/100)`
            : 'RADAR STANDBY'}
        </span>
      </div>
    </div>
  );
};
