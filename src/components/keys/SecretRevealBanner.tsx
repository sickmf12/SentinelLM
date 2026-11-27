import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  AlertTriangle,
  X,
  KeyRound,
  ShieldAlert,
} from 'lucide-react';

interface SecretRevealBannerProps {
  name: string;
  secret: string;
  onDismiss: () => void;
}

export const SecretRevealBanner: React.FC<SecretRevealBannerProps> = ({
  name,
  secret,
  onDismiss,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-[#0E1420] to-[#0E1420] border border-emerald-500/50 shadow-lg shadow-emerald-500/10 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-bold text-white tracking-wide">
              Credential Successfully Provisioned: "{name}"
            </span>
            <div className="flex items-center space-x-2 text-[11px] text-emerald-300 font-mono">
              <span>● Immediate Bearer Authentication Active</span>
              <span>•</span>
              <span className="text-gray-400">One-Time Revelation</span>
            </div>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-gray-800 transition"
          title="Dismiss warning"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-[#080C14] border border-emerald-500/30">
        <code className="text-xs font-mono text-emerald-300 flex-1 break-all px-2 select-all tracking-wider">
          {secret}
        </code>
        <button
          onClick={handleCopy}
          className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black font-bold text-xs flex items-center justify-center space-x-1.5 shrink-0 transition shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-black" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copy Full Secret</span>
            </>
          )}
        </button>
      </div>

      <div className="flex items-start space-x-2 text-[11px] text-amber-300/90 font-sans pt-1">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          <strong>Security Notice:</strong> Copy and store this secret securely in your secret manager now. To prevent credential exfiltration, SentinelLM only stores the salted SHA-256 hash on disk and will <em>never</em> display this raw secret again.
        </span>
      </div>
    </div>
  );
};
