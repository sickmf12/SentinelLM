import React from 'react';

interface ShieldGraphicProps {
  className?: string;
  isOnline?: boolean;
}

export const ShieldGraphic: React.FC<ShieldGraphicProps> = ({ className = 'w-32 h-32 sm:w-36 sm:h-36', isOnline = true }) => {
  return (
    <div className={`relative flex items-center justify-center shrink-0 ${className}`}>
      {/* Outer ambient glow illumination */}
      <div 
        className="absolute inset-0 rounded-full blur-2xl opacity-50 transition-opacity duration-700"
        style={{
          background: isOnline 
            ? 'radial-gradient(circle, rgba(45, 212, 191, 0.5) 0%, rgba(16, 185, 129, 0.25) 45%, rgba(118, 185, 0, 0.15) 70%, transparent 85%)' 
            : 'radial-gradient(circle, rgba(245, 158, 11, 0.45) 0%, transparent 75%)'
        }}
      />

      {/* Orbiting Defense Ring Accent */}
      <div className="absolute inset-[-8px] rounded-full border border-teal-500/20 [border-dasharray:6_6] pointer-events-none" />

      {/* SVG 3D Layered Shield with Enhanced Depth & Specular Highlights */}
      <svg
        viewBox="0 0 160 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-full drop-shadow-[0_12px_30px_rgba(45,212,191,0.22)]"
      >
        <defs>
          {/* 3D Bezel Metallic Gradient */}
          <linearGradient id="shieldBezelGrad" x1="10" y1="10" x2="150" y2="175" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="25%" stopColor="#2DD4BF" />
            <stop offset="55%" stopColor="#0F172A" />
            <stop offset="85%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#76B900" />
          </linearGradient>

          {/* Outer Rim Chamfer Shade */}
          <linearGradient id="shieldChamfer" x1="80" y1="5" x2="80" y2="175" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#99F6E4" stopOpacity="0.8" />
            <stop offset="20%" stopColor="#14B8A6" stopOpacity="0.4" />
            <stop offset="70%" stopColor="#0B132B" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#040812" stopOpacity="1" />
          </linearGradient>

          {/* Inner Shield Body - Deep Carbon/Graphite */}
          <linearGradient id="shieldCoreDark" x1="80" y1="20" x2="80" y2="165" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#162235" />
            <stop offset="40%" stopColor="#0D1522" />
            <stop offset="80%" stopColor="#070B12" />
            <stop offset="100%" stopColor="#04070D" />
          </linearGradient>

          {/* Inner Radial Core Glow */}
          <radialGradient id="shieldCoreGlow" cx="80" cy="85" r="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.45" />
            <stop offset="45%" stopColor="#0D9488" stopOpacity="0.18" />
            <stop offset="80%" stopColor="#042F2E" stopOpacity="0.05" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Crest Highlighting Filter */}
          <linearGradient id="topRimSpecular" x1="30" y1="15" x2="130" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#76B900" stopOpacity="0.2" />
          </linearGradient>

          {/* Cyber Circuit Trace Gradient */}
          <linearGradient id="circuitLineGrad" x1="80" y1="35" x2="80" y2="145" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#2DD4BF" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#76B900" stopOpacity="0.4" />
          </linearGradient>
        </defs>

        {/* Outer Cast Shadow Shell */}
        <path
          d="M80 6 L146 32 C146 108 118 153 80 175 C42 153 14 108 14 32 Z"
          fill="#020408"
          opacity="0.85"
        />

        {/* 3D Shield Outer Bezel / Rim */}
        <path
          d="M80 8 L144 33 C144 106 116 150 80 172 C44 150 16 106 16 33 Z"
          stroke="url(#shieldBezelGrad)"
          strokeWidth="4"
          strokeLinejoin="round"
          fill="url(#shieldChamfer)"
        />

        {/* Secondary Inner Inset Bezel */}
        <path
          d="M80 13 L139 36 C139 101 113 144 80 164 C47 144 21 101 21 36 Z"
          stroke="#1E293B"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Inner Shield Body - Deep Carbon */}
        <path
          d="M80 15 L137 37 C137 99 112 142 80 162 C48 142 23 99 23 37 Z"
          fill="url(#shieldCoreDark)"
        />

        {/* Inner Radial Core Illumination */}
        <path
          d="M80 15 L137 37 C137 99 112 142 80 162 C48 142 23 99 23 37 Z"
          fill="url(#shieldCoreGlow)"
        />

        {/* Top Rim Specular Glint Reflection */}
        <path
          d="M36 26 L80 13 L124 26"
          stroke="url(#topRimSpecular)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Left Side 3D Light Reflection */}
        <path
          d="M26 40 C26 95 48 135 76 156"
          stroke="#2DD4BF"
          strokeWidth="1.2"
          strokeOpacity="0.4"
          strokeLinecap="round"
        />

        {/* Firewall Defense Circuit Network */}
        <line x1="38" y1="62" x2="122" y2="62" stroke="#2DD4BF" strokeOpacity="0.25" strokeDasharray="3 3" />
        <line x1="46" y1="94" x2="114" y2="94" stroke="#2DD4BF" strokeOpacity="0.2" strokeDasharray="3 3" />
        <line x1="58" y1="124" x2="102" y2="124" stroke="#2DD4BF" strokeOpacity="0.15" strokeDasharray="3 3" />

        {/* Vertical Centerline Trace */}
        <line x1="80" y1="22" x2="80" y2="152" stroke="url(#circuitLineGrad)" strokeWidth="1.8" strokeOpacity="0.65" />

        {/* Circuit Branches */}
        <path
          d="M80 50 L108 68 L108 82 M80 50 L52 68 L52 82"
          stroke="#5EEAD4"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.75"
        />
        <circle cx="108" cy="82" r="2.8" fill="#5EEAD4" />
        <circle cx="52" cy="82" r="2.8" fill="#5EEAD4" />

        <path
          d="M80 120 L100 106 L100 94 M80 120 L60 106 L60 94"
          stroke="#76B900"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.6"
        />
        <circle cx="100" cy="94" r="2.2" fill="#76B900" />
        <circle cx="60" cy="94" r="2.2" fill="#76B900" />

        {/* Central Core Hexagonal Gateway Crest */}
        <g transform="translate(60, 64)">
          {/* Glowing Hexagon Backplate */}
          <polygon
            points="20,2 36,11 36,29 20,38 4,29 4,11"
            fill="#07121F"
            stroke="#2DD4BF"
            strokeWidth="2"
            strokeOpacity="0.95"
          />
          {/* Inner Hexagon Core */}
          <polygon
            points="20,6 32,13 32,27 20,34 8,27 8,13"
            fill="#0E2135"
          />
          {/* Sentinel Gateway Crest Checkmark */}
          <path
            d="M13 20 L18 25 L28 15"
            stroke="#14F195"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* High-intensity Specular Core */}
          <circle cx="20" cy="20" r="1.8" fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};
