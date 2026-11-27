import React, { useState } from 'react';
import {
  Code,
  MessageSquare,
  Copy,
  Check,
  Server,
  Cpu,
  Clock,
  Hash,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';

interface ResponseInspectorPanelProps {
  statusCode: number | null;
  rawResponse: string | null;
  parsedResponse: any | null;
  model: string;
  loading: boolean;
  gatewayLatencyMs?: number;
  upstreamLatencyMs?: number;
  totalLatencyMs?: number;
}

export const ResponseInspectorPanel: React.FC<ResponseInspectorPanelProps> = ({
  statusCode,
  rawResponse,
  parsedResponse,
  model,
  loading,
  gatewayLatencyMs,
  upstreamLatencyMs,
  totalLatencyMs,
}) => {
  const [activeTab, setActiveTab] = useState<'response' | 'json' | 'headers'>('response');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const text = activeTab === 'json' ? rawResponse : assistantContent || rawResponse;
    if (text) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const assistantContent = parsedResponse?.choices?.[0]?.message?.content;
  const isError = statusCode !== null && statusCode >= 400;
  const errorMessage = parsedResponse?.error?.message;
  const usage = parsedResponse?.usage;
  const provider = parsedResponse?.provider || (model.includes('nvidia') ? 'nvidia' : 'upstream');

  return (
    <div className="rounded-xl bg-[#0E1420] border border-gray-800 overflow-hidden flex flex-col min-h-[300px]">
      {/* Panel Header */}
      <div className="px-4 py-2.5 bg-[#0B101B]/80 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Server className="w-4 h-4 text-[#2DD4BF]" />
          <h3 className="text-xs font-bold text-gray-200 uppercase tracking-wider">
            Upstream Response Inspector
          </h3>
          {statusCode !== null && (
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                statusCode === 200
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : statusCode === 403
                  ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                  : 'bg-amber-950/80 text-amber-300 border-amber-800'
              }`}
            >
              HTTP {statusCode}
            </span>
          )}
        </div>

        {/* View Switcher & Copy */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 bg-[#141C2B] p-0.5 rounded-lg border border-gray-800 text-[10px]">
            <button
              type="button"
              onClick={() => setActiveTab('response')}
              className={`px-2 py-0.5 rounded ${
                activeTab === 'response'
                  ? 'bg-[#2DD4BF] text-black font-bold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Formatted
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`px-2 py-0.5 rounded ${
                activeTab === 'json'
                  ? 'bg-[#2DD4BF] text-black font-bold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Raw JSON
            </button>
          </div>

          {(rawResponse || assistantContent) && (
            <button
              type="button"
              onClick={handleCopy}
              className="p-1 rounded bg-[#141C2B] hover:bg-gray-800 text-gray-400 hover:text-white transition"
              title="Copy response content"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 bg-[#080C14]/40 flex flex-col justify-center">
        {loading ? (
          <div className="flex flex-col items-center justify-center space-y-2 py-10 text-gray-400">
            <div className="w-7 h-7 border-2 border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-mono">Awaiting upstream inference completion...</span>
          </div>
        ) : !statusCode ? (
          <div className="flex flex-col items-center justify-center space-y-2 py-10 text-gray-500 text-center">
            <MessageSquare className="w-8 h-8 text-gray-600" />
            <p className="text-xs font-semibold text-gray-400">No Response Data</p>
            <p className="text-[11px] text-gray-500 max-w-xs">
              Dispatch a request from the Request Configuration panel to inspect the generated completion and telemetry.
            </p>
          </div>
        ) : isError ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-lg bg-rose-950/30 border border-rose-800/80 space-y-1.5">
              <div className="flex items-center space-x-2 text-rose-300 text-xs font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {statusCode === 403
                    ? 'Security Policy Interception (403 Forbidden)'
                    : statusCode === 401
                    ? 'Authentication Failure (401 Unauthorized)'
                    : statusCode === 502
                    ? 'Upstream Provider Connection Error (502 Bad Gateway)'
                    : `Gateway Error (${statusCode})`}
                </span>
              </div>
              <p className="text-xs text-rose-200/90 leading-relaxed font-mono">
                {errorMessage || 'Request was not completed.'}
              </p>
            </div>

            {rawResponse && activeTab === 'json' && (
              <pre className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 font-mono text-xs text-cyan-300 overflow-x-auto max-h-[260px]">
                {rawResponse}
              </pre>
            )}
          </div>
        ) : activeTab === 'response' ? (
          <div className="space-y-3">
            {/* Assistant Message Rendering */}
            <div className="p-4 rounded-lg bg-[#0B101B] border border-gray-800/80 font-sans text-xs text-gray-100 leading-relaxed whitespace-pre-wrap max-h-[280px] overflow-y-auto select-text">
              {assistantContent || '[Empty completion returned by provider]'}
            </div>
          </div>
        ) : (
          <pre className="p-3.5 rounded-lg bg-[#0B101B] border border-gray-800 font-mono text-xs text-cyan-300 overflow-x-auto max-h-[280px]">
            {rawResponse}
          </pre>
        )}
      </div>

      {/* Footer Telemetry Strip */}
      {statusCode === 200 && (
        <div className="px-4 py-2 bg-[#0B101B] border-t border-gray-800 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-gray-400">
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-1">
              <Cpu className="w-3 h-3 text-[#76B900]" />
              <span>Model: <strong className="text-white">{parsedResponse?.model || model}</strong></span>
            </span>
            <span className="text-gray-600">•</span>
            <span>Provider: <strong className="text-cyan-300 uppercase">{provider}</strong></span>
          </div>

          {usage && (
            <div className="flex items-center space-x-2 text-[10px] text-gray-400">
              <Hash className="w-3 h-3 text-gray-500" />
              <span>Prompt: <strong className="text-gray-300">{usage.prompt_tokens || 0}</strong></span>
              <span>•</span>
              <span>Comp: <strong className="text-gray-300">{usage.completion_tokens || 0}</strong></span>
              <span>•</span>
              <span>Total: <strong className="text-emerald-300">{usage.total_tokens || 0}</strong></span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
