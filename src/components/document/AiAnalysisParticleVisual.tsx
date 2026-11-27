import React, { useEffect, useRef, useState } from 'react';
import { Eye, ShieldAlert, ShieldCheck, Cpu, RefreshCw, AlertTriangle } from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  isAnomaly: boolean;
  alpha: number;
}

interface AiAnalysisParticleVisualProps {
  status: 'idle' | 'scanning' | 'allow' | 'block' | 'warning';
  riskScore?: number;
  className?: string;
  anomalyCount?: number;
  isComplete?: boolean;
}

export const AiAnalysisParticleVisual: React.FC<AiAnalysisParticleVisualProps> = ({
  status,
  riskScore = 0,
  className = '',
  anomalyCount = 0,
  isComplete = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const mousePosRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    const resize = () => {
      if (!canvas.parentElement) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height || 220;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // Initialize 3D point cloud
    const particleCount = 140;
    const particles: Particle[] = [];
    const isThreat = status === 'block' || riskScore >= 70;
    const isWarning = status === 'warning' || (riskScore >= 35 && riskScore < 70) || (!isComplete && status !== 'idle');
    const activeAnomalyFraction = isThreat ? 0.35 : isWarning ? 0.15 : 0.0;

    for (let i = 0; i < particleCount; i++) {
      const isAnomaly = Math.random() < activeAnomalyFraction;
      const theta = Math.random() * 2 * Math.PI;
      const phi = Math.acos(Math.random() * 2 - 1);
      const radiusBase = isAnomaly ? 65 + Math.random() * 55 : 40 + Math.random() * 45;

      const centerOffsetX = isAnomaly ? 45 : 0;
      const centerOffsetY = isAnomaly ? -35 : 0;
      const centerOffsetZ = isAnomaly ? 30 : 0;

      const bx = radiusBase * Math.sin(phi) * Math.cos(theta) + centerOffsetX;
      const by = radiusBase * Math.sin(phi) * Math.sin(theta) + centerOffsetY;
      const bz = radiusBase * Math.cos(phi) + centerOffsetZ;

      particles.push({
        x: bx,
        y: by,
        z: bz,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        vz: (Math.random() - 0.5) * 0.4,
        size: isAnomaly ? 2.2 + Math.random() * 1.8 : 1.4 + Math.random() * 1.6,
        isAnomaly,
        alpha: 0.3 + Math.random() * 0.7,
      });
    }

    let angleY = 0;
    let angleX = 0.2;
    let scanSweep = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      mousePosRef.current.x += (mousePosRef.current.targetX - mousePosRef.current.x) * 0.05;
      mousePosRef.current.y += (mousePosRef.current.targetY - mousePosRef.current.y) * 0.05;

      const speed = status === 'scanning' ? 0.025 : 0.007;
      angleY += speed;
      const currentAngleX = angleX + mousePosRef.current.y * 0.3;
      const currentAngleY = angleY + mousePosRef.current.x * 0.4;

      if (status === 'scanning') {
        scanSweep = (scanSweep + 2.5) % (width + 100);
      }

      const centerX = width / 2;
      const centerY = height / 2;
      const fov = 280;

      const projected: Array<{
        px: number;
        py: number;
        pz: number;
        size: number;
        isAnomaly: boolean;
        alpha: number;
      }> = [];

      const cosY = Math.cos(currentAngleY);
      const sinY = Math.sin(currentAngleY);
      const cosX = Math.cos(currentAngleX);
      const sinX = Math.sin(currentAngleX);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;
        if (Math.abs(p.x - p.baseX) > 12) p.vx *= -1;
        if (Math.abs(p.y - p.baseY) > 12) p.vy *= -1;
        if (Math.abs(p.z - p.baseZ) > 12) p.vz *= -1;

        const x1 = p.x * cosY + p.z * sinY;
        const z1 = -p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        const distance = fov / (fov + z2 + 80);
        const px = centerX + x1 * distance;
        const py = centerY + y2 * distance;

        projected.push({
          px,
          py,
          pz: z2,
          size: p.size * distance * 1.5,
          isAnomaly: p.isAnomaly,
          alpha: p.alpha * Math.max(0.2, Math.min(1, distance)),
        });
      }

      projected.sort((a, b) => b.pz - a.pz);

      ctx.lineWidth = 0.6;
      for (let i = 0; i < projected.length; i += 2) {
        for (let j = i + 1; j < Math.min(i + 8, projected.length); j++) {
          const p1 = projected[i];
          const p2 = projected[j];
          const dx = p1.px - p2.px;
          const dy = p1.py - p2.py;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 42) {
            const lineAlpha = (1 - dist / 42) * 0.18;
            if (p1.isAnomaly && p2.isAnomaly) {
              ctx.strokeStyle = `rgba(244, 63, 94, ${lineAlpha * 1.8})`;
            } else if (p1.isAnomaly || p2.isAnomaly) {
              ctx.strokeStyle = `rgba(245, 158, 11, ${lineAlpha * 1.2})`;
            } else {
              ctx.strokeStyle = `rgba(45, 212, 191, ${lineAlpha})`;
            }
            ctx.beginPath();
            ctx.moveTo(p1.px, p1.py);
            ctx.lineTo(p2.px, p2.py);
            ctx.stroke();
          }
        }
      }

      for (const pt of projected) {
        ctx.beginPath();
        ctx.arc(pt.px, pt.py, Math.max(0.8, pt.size), 0, Math.PI * 2);

        if (pt.isAnomaly) {
          ctx.fillStyle = `rgba(244, 63, 94, ${pt.alpha})`;
          ctx.shadowColor = 'rgba(244, 63, 94, 0.8)';
          ctx.shadowBlur = 8;
        } else if (isWarning) {
          ctx.fillStyle = `rgba(245, 158, 11, ${pt.alpha})`;
          ctx.shadowColor = 'rgba(245, 158, 11, 0.6)';
          ctx.shadowBlur = 5;
        } else if (status === 'allow') {
          ctx.fillStyle = `rgba(20, 241, 149, ${pt.alpha})`;
          ctx.shadowColor = 'rgba(20, 241, 149, 0.7)';
          ctx.shadowBlur = 6;
        } else {
          ctx.fillStyle = `rgba(45, 212, 191, ${pt.alpha})`;
          ctx.shadowColor = 'rgba(45, 212, 191, 0.6)';
          ctx.shadowBlur = 5;
        }

        ctx.fill();
        ctx.shadowBlur = 0;
      }

      if (status === 'scanning') {
        const sweepX = scanSweep - 50;
        const grad = ctx.createLinearGradient(sweepX - 40, 0, sweepX + 40, 0);
        grad.addColorStop(0, 'rgba(45, 212, 191, 0)');
        grad.addColorStop(0.5, 'rgba(45, 212, 191, 0.16)');
        grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sweepX - 40, 0, 80, height);

        ctx.strokeStyle = 'rgba(45, 212, 191, 0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sweepX, 0);
        ctx.lineTo(sweepX, height);
        ctx.stroke();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [status, riskScore, isComplete]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mousePosRef.current.targetX = x;
    mousePosRef.current.targetY = y;
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    mousePosRef.current.targetX = 0;
    mousePosRef.current.targetY = 0;
  };

  const isThreat = status === 'block' || riskScore >= 70;
  const isWarning = status === 'warning' || (riskScore >= 35 && riskScore < 70) || (!isComplete && status !== 'idle');

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative rounded-xl bg-[#0B101B] border border-gray-800/80 overflow-hidden flex flex-col ${className}`}
      style={{ minHeight: '220px' }}
    >
      {/* Top Status Header - Renamed accurately per specification */}
      <div className="absolute top-0 left-0 right-0 z-10 px-3.5 py-2.5 flex items-center justify-between border-b border-gray-800/60 bg-[#0B101B]/75 backdrop-blur-sm">
        <div className="flex items-center space-x-2">
          <Cpu className="w-3.5 h-3.5 text-[#2DD4BF]" />
          <span className="text-[11px] font-bold text-gray-200 tracking-wide">
            AI Document Analysis
          </span>
          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-black/50 text-gray-400 border border-gray-800">
            Illustrative
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {status === 'scanning' ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 animate-pulse">
              <RefreshCw className="w-2.5 h-2.5 animate-spin" />
              <span>Analyzing Document Content...</span>
            </span>
          ) : isThreat ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950/80 text-rose-300 border border-rose-800/60">
              <ShieldAlert className="w-2.5 h-2.5" />
              <span>
                Threat Indicators Detected ({anomalyCount > 0 ? `${anomalyCount} finding${anomalyCount === 1 ? '' : 's'}` : 'Flagged'})
              </span>
            </span>
          ) : !isComplete && status !== 'idle' ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/80 text-amber-300 border border-amber-800/60">
              <AlertTriangle className="w-2.5 h-2.5" />
              <span>Partial Coverage / Uninspected Pages</span>
            </span>
          ) : isWarning ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/80 text-amber-300 border border-amber-800/60">
              <span>Suspicious Content / Review</span>
            </span>
          ) : status === 'allow' ? (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
              <ShieldCheck className="w-2.5 h-2.5" />
              <span>Inspected Content Verified</span>
            </span>
          ) : (
            <span className="inline-flex items-center space-x-1.5 px-2 py-0.5 rounded text-[10px] font-mono bg-gray-900/60 text-gray-400 border border-gray-800">
              <span>Ready for Analysis</span>
            </span>
          )}
        </div>
      </div>

      {/* Interactive 3D Canvas */}
      <div className="flex-1 w-full relative">
        <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(#1E293B_1px,transparent_1px)] [background-size:16px_16px] opacity-25" />
      </div>

      {/* Bottom Technical Legend - Transparent Labels */}
      <div className="px-3.5 py-1.5 flex items-center justify-between border-t border-gray-800/50 bg-[#080C14]/80 text-[10px] font-mono text-gray-400">
        <div className="flex items-center space-x-3">
          <span className="flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF] inline-block shadow-[0_0_4px_#2DD4BF]" />
            <span>Inspected Content</span>
          </span>
          <span className="flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E] inline-block shadow-[0_0_4px_#F43F5E]" />
            <span>Flagged Content</span>
          </span>
        </div>
        <div className="flex items-center space-x-1 text-gray-400">
          <Eye className="w-2.5 h-2.5" />
          <span>AI Analysis Visualization (Illustrative)</span>
        </div>
      </div>
    </div>
  );
};
