import React from 'react';

interface ShieldGraphicProps {
  className?: string;
  isOnline?: boolean;
}

export const ShieldGraphic: React.FC<ShieldGraphicProps> = ({ className = 'w-28 h-28', isOnline = true }) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {/* Outer ambient glow */}
      <div 
        className="absolute inset-0 rounded-full blur-2xl opacity-40 transition-opacity duration-1000"
        style={{
          background: isOnline 
            ? 'radial-gradient(circle, rgba(45, 212, 191, 0.45) 0%, rgba(118, 185, 0, 0.25) 50%, transparent 75%)' 
            : 'radial-gradient(circle, rgba(245, 158, 11, 0.4) 0%, transparent 70%)'
        }}
      />

      {/* SVG 3D Layered Shield */}
      <svg
        viewBox="0 0 160 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-full drop-shadow-[0_10px_25px_rgba(0,242,254,0.15)]"
      >
        <defs>
          {/* Main Shield Outer Bezel Gradient */}
          <linearGradient id="shieldBezelGrad" x1="20" y1="10" x2="140" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.9" />
            <stop offset="35%" stopColor="#1E293B" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#0F172A" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#76B900" stopOpacity="0.75" />
          </linearGradient>

          {/* Inner Shield Core Dark Metallic Gradient */}
          <linearGradient id="shieldCoreGrad" x1="80" y1="20" x2="80" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#131C2E" />
            <stop offset="50%" stopColor="#0B101B" />
            <stop offset="100%" stopColor="#070A0F" />
          </linearGradient>

          {/* Central Crest Glow Gradient */}
          <radialGradient id="shieldCoreGlow" cx="80" cy="85" r="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.35" />
            <stop offset="60%" stopColor="#0D9488" stopOpacity="0.1" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Highlight Rim Top */}
          <linearGradient id="rimHighlight" x1="40" y1="18" x2="120" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#99F6E4" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#76B900" stopOpacity="0.3" />
          </linearGradient>

          {/* Circuit Lines Gradient */}
          <linearGradient id="circuitGrad" x1="80" y1="40" x2="80" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#76B900" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {/* Outer Shadow Shell */}
        <path
          d="M80 8 L144 32 C144 105 116 150 80 172 C44 150 16 105 16 32 Z"
          fill="#05080E"
          opacity="0.8"
        />

        {/* 3D Shield Outer Rim / Bezel */}
        <path
          d="M80 10 L142 33 C142 103 115 147 80 169 C45 147 18 103 18 33 Z"
          stroke="url(#shieldBezelGrad)"
          strokeWidth="3.5"
          strokeLinejoin="round"
          fill="none"
        />

        {/* Inner Shield Body */}
        <path
          d="M80 14 L138 36 C138 100 112 143 80 163 C48 143 22 100 22 36 Z"
          fill="url(#shieldCoreGrad)"
        />

        {/* Core Radial Illumination */}
        <path
          d="M80 14 L138 36 C138 100 112 143 80 163 C48 143 22 100 22 36 Z"
          fill="url(#shieldCoreGlow)"
        />

        {/* Top Rim Specular Glint */}
        <path
          d="M40 24 L80 14 L120 24"
          stroke="url(#rimHighlight)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Circuit Geometry & Firewall Grid Layer */}
        {/* Horizontal Defense Grid Line */}
        <line x1="36" y1="62" x2="124" y2="62" stroke="#2DD4BF" strokeOpacity="0.25" strokeDasharray="3 3" />
        <line x1="44" y1="94" x2="116" y2="94" stroke="#2DD4BF" strokeOpacity="0.2" strokeDasharray="3 3" />
        <line x1="56" y1="124" x2="104" y2="124" stroke="#2DD4BF" strokeOpacity="0.15" strokeDasharray="3 3" />

        {/* Center Vertical Defense Axis */}
        <line x1="80" y1="24" x2="80" y2="152" stroke="url(#circuitGrad)" strokeWidth="1.5" strokeOpacity="0.5" />

        {/* Circuit Branch Nodes */}
        <path
          d="M80 50 L106 68 L106 82 M80 50 L54 68 L54 82"
          stroke="#2DD4BF"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.6"
        />
        <circle cx="106" cy="82" r="2.5" fill="#2DD4BF" />
        <circle cx="54" cy="82" r="2.5" fill="#2DD4BF" />

        <path
          d="M80 120 L98 106 L98 94 M80 120 L62 106 L62 94"
          stroke="#76B900"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.5"
        />
        <circle cx="98" cy="94" r="2" fill="#76B900" />
        <circle cx="62" cy="94" r="2" fill="#76B900" />

        {/* Central Gateway Emblem: Dual-Chevron / Sentinel Core */}
        <g transform="translate(62, 65)">
          {/* Inner Hexagon Container */}
          <polygon
            points="18,4 32,12 32,28 18,36 4,28 4,12"
            fill="#09131F"
            stroke="#2DD4BF"
            strokeWidth="1.8"
            strokeOpacity="0.85"
          />
          {/* Core Sentinel Lock & Checkmark */}
          <path
            d="M12 20 L16 24 L25 15"
            stroke="#14F195"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Pulse Node at Hexagon center */}
          <circle cx="18" cy="20" r="1.5" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};
