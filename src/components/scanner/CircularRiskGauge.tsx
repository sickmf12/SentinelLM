import React from 'react';

interface CircularRiskGaugeProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export const CircularRiskGauge: React.FC<CircularRiskGaugeProps> = ({
  score,
  size = 110,
  strokeWidth = 9,
  className = '',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // Normalized 0 to 100
  const normalizedScore = Math.min(Math.max(score, 0), 100);
  const strokeDashoffset = circumference - (normalizedScore / 100) * circumference;

  // Exact color tiers
  const isHighRisk = normalizedScore >= 70;
  const isElevated = normalizedScore >= 35 && normalizedScore < 70;

  const color = isHighRisk ? '#F43F5E' : isElevated ? '#F59E0B' : '#10B981';
  const trackColor = '#141C2B';
  const glowShadow = isHighRisk
    ? 'rgba(244, 63, 94, 0.35)'
    : isElevated
    ? 'rgba(245, 158, 11, 0.35)'
    : 'rgba(16, 185, 129, 0.35)';

  return (
    <div className={`relative flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[-90deg]">
        {/* Background Track Circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* Dynamic Progress Circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          style={{
            transition: 'stroke-dashoffset 0.8s ease-in-out, stroke 0.4s ease',
            filter: `drop-shadow(0 0 6px ${glowShadow})`,
          }}
        />
      </svg>

      {/* Center Label & Number */}
      <div className="absolute flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold font-mono text-white tracking-tight leading-none">
          {normalizedScore}
        </span>
        <span className="text-[10px] font-mono text-gray-400 mt-0.5">/ 100</span>
      </div>
    </div>
  );
};
