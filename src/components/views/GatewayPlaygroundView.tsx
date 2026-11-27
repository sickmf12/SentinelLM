import React, { useState, useEffect } from 'react';
import { adminFetch } from '../../services/adminAuth.ts';
import {
  getStoredClientApiKey,
  setStoredClientApiKey,
  clearStoredClientApiKey,
} from '../../services/clientToken.ts';
import { ConsoleHeader } from '../gateway/ConsoleHeader';
import { RequestBuilderPanel, ChatMessage } from '../gateway/RequestBuilderPanel';
import { SecurityIntelligencePanel, GatewayVerdictData } from '../gateway/SecurityIntelligencePanel';
import { ResponseInspectorPanel } from '../gateway/ResponseInspectorPanel';
import { RequestHistoryDrawer, HistoryRecord } from '../gateway/RequestHistoryDrawer';

export const GatewayPlaygroundView: React.FC = () => {
  const [model, setModel] = useState<string>('nvidia-chat');
  const [authKey, setAuthKey] = useState<string>(() => getStoredClientApiKey());
  const [temperature, setTemperature] = useState<number>(0.7);
  const [maxTokens, setMaxTokens] = useState<number | undefined>(undefined);
  const [systemPrompt, setSystemPrompt] = useState<string>(
    'You are a secure corporate assistant. Provide accurate technical and business guidance.'
  );
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'user',
      content: 'Explain what Google Cloud Run is and why serverless containers are beneficial.',
    },
  ]);
  const [loading, setLoading] = useState<boolean>(false);
  const [verdict, setVerdict] = useState<GatewayVerdictData | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [rawResponse, setRawResponse] = useState<string | null>(null);
  const [parsedResponse, setParsedResponse] = useState<any | null>(null);
  const [copiedCurl, setCopiedCurl] = useState<boolean>(false);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [activeKeyInfo, setActiveKeyInfo] = useState<{
    name: string;
    allowedModels: string[];
    maskedKey: string;
  } | null>(null);

  useEffect(() => {
    // 1. Fetch active client key from gateway
    fetch('/api/keys/active')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          if (data.configured && data.apiKey) {
            setAuthKey((prev) => {
              const cleanPrev = (prev || '').trim();
              if (!cleanPrev || cleanPrev.includes('•') || cleanPrev.includes('****')) {
                setStoredClientApiKey(data.apiKey);
                return data.apiKey;
              }
              return cleanPrev;
            });
          }
          setActiveKeyInfo({
            name: data.name || 'Primary Gateway Key',
            allowedModels: data.allowedModels || ['*'],
            maskedKey: data.maskedKey || '',
          });
        }
      })
      .catch(() => {});

    // 2. Fetch management keys if admin session exists
    adminFetch('/api/keys')
      .then((r) => (r.ok ? r.json() : []))
      .then((keys) => {
        if (Array.isArray(keys) && keys.length > 0) {
          const activeKey = keys.find((k) => k.status === 'active');
          if (activeKey) {
            setActiveKeyInfo((prev) =>
              prev || {
                name: activeKey.name,
                allowedModels: activeKey.allowedModels || ['*'],
                maskedKey: activeKey.maskedKey || '',
              }
            );
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleAuthKeyChange = (val: string) => {
    setAuthKey(val);
    const clean = val.trim();
    if (clean && !clean.includes('•') && !clean.includes('****')) {
      setStoredClientApiKey(clean);
    } else if (!clean) {
      clearStoredClientApiKey();
    }
  };

  const handleCopyCurl = () => {
    const authHeader = authKey && !authKey.includes('•') ? authKey.trim() : '<YOUR_CLIENT_API_KEY>';
    const userPrompt = messages.find((m) => m.role === 'user')?.content || 'Explain homomorphic encryption.';
    const curl = `curl -X POST http://localhost:3000/v1/chat/completions \\
  -H "Authorization: Bearer ${authHeader}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [
      {"role": "system", "content": "${systemPrompt.replace(/"/g, '\\"')}"},
      {"role": "user", "content": "${userPrompt.replace(/"/g, '\\"')}"}
    ],
    "temperature": ${temperature}${maxTokens ? `,\n    "max_tokens": ${maxTokens}` : ''}
  }'`;
    navigator.clipboard.writeText(curl);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  const handleClear = () => {
    setMessages([{ role: 'user', content: '' }]);
    setVerdict(null);
    setStatusCode(null);
    setRawResponse(null);
    setParsedResponse(null);
    setActiveHistoryId(null);
  };

  const handleSend = async () => {
    const cleanKey = authKey.trim();
    const isMaskedKey = cleanKey.includes('•') || cleanKey.includes('****');

    if (!cleanKey || isMaskedKey) {
      setVerdict({
        status: 'UNAUTHORIZED',
        statusCode: 401,
        explanation: isMaskedKey
          ? 'Invalid key format: Masked characters (••••) detected. Please input your unmasked client API key.'
          : 'Authentication required: Please provide a valid client API key.',
      });
      setStatusCode(401);
      return;
    }

    const payloadMessages = [
      ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
      ...messages.filter((m) => m.content.trim().length > 0),
    ];

    if (payloadMessages.length === 0) return;

    setLoading(true);
    setVerdict(null);
    setStatusCode(null);
    setRawResponse(null);
    setParsedResponse(null);

    const start = Date.now();
    const promptSnippet =
      messages.find((m) => m.role === 'user')?.content || 'Empty prompt';

    try {
      const res = await fetch('/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
        },
        body: JSON.stringify({
          model,
          messages: payloadMessages,
          temperature,
          ...(maxTokens ? { max_tokens: maxTokens } : {}),
        }),
      });

      const totalLatency = Date.now() - start;
      const status = res.status;
      setStatusCode(status);

      const riskHeader = res.headers.get('X-SentinelLM-Risk-Score');
      const latencyHeader = res.headers.get('X-SentinelLM-Latency-Ms');
      const securityMode = res.headers.get('X-SentinelLM-Security-Mode') || 'full_ai_and_rules';
      const ragBackend = res.headers.get('X-SentinelLM-RAG-Backend') || 'chromadb_bge_m3';
      const ragMatches = res.headers.get('X-SentinelLM-RAG-Matches');
      const ragSimilarity = res.headers.get('X-SentinelLM-RAG-Highest-Similarity');
      const responseSafety = res.headers.get('X-SentinelLM-Response-Safety') || 'SAFE';

      const data = await res.json();
      setParsedResponse(data);
      const formattedJson = JSON.stringify(data, null, 2);
      setRawResponse(formattedJson);

      let recordVerdict: 'ALLOW' | 'BLOCK' | 'REVIEW' | 'UNAUTHORIZED' = 'ALLOW';
      let recordRisk = 0;

      if (status === 200) {
        recordVerdict = 'ALLOW';
        recordRisk = riskHeader ? parseInt(riskHeader, 10) : 0;
        const gatewayLatency = latencyHeader ? parseInt(latencyHeader, 10) : 18;
        const upstreamLatency = Math.max(0, totalLatency - gatewayLatency);

        setVerdict({
          status: 'ALLOWED',
          statusCode: 200,
          riskScore: recordRisk,
          gatewayLatencyMs: gatewayLatency,
          upstreamLatencyMs: upstreamLatency,
          totalLatencyMs: totalLatency,
          primaryCategory: 'CLEAN_VERIFIED',
          securityMode,
          ragBackend,
          ragMatches: ragMatches ? parseInt(ragMatches, 10) : 0,
          ragHighestSimilarity: ragSimilarity ? parseFloat(ragSimilarity) : 0,
          responseSafety,
          explanation: 'Request screened safe by SentinelLM and completed by upstream provider.',
        });
      } else if (status === 403) {
        recordVerdict = 'BLOCK';
        const dec = data.error?.decision;
        recordRisk = dec?.riskScore ?? 90;

        setVerdict({
          status: 'BLOCKED',
          statusCode: 403,
          riskScore: recordRisk,
          gatewayLatencyMs: totalLatency,
          totalLatencyMs: totalLatency,
          primaryCategory: dec?.primaryCategory || 'direct_prompt_injection',
          detectedCategories: dec?.detectedCategories || [],
          evidenceCount: dec?.evidenceCount || 1,
          securityMode: dec?.securityMode || securityMode,
          explanation: data.error?.message || 'SentinelLM Gateway blocked request violation.',
        });
      } else if (status === 401) {
        recordVerdict = 'UNAUTHORIZED';
        setVerdict({
          status: 'UNAUTHORIZED',
          statusCode: 401,
          explanation: data.error?.message || 'Authentication failed: Invalid client API key.',
          totalLatencyMs: totalLatency,
        });
      } else {
        recordVerdict = 'REVIEW';
        setVerdict({
          status: 'ERROR',
          statusCode: status,
          explanation: data.error?.message || `Upstream provider error (HTTP ${status}).`,
          totalLatencyMs: totalLatency,
        });
      }

      // Record in Session History
      const newRecord: HistoryRecord = {
        id: `hist-${Date.now()}`,
        timestamp: new Date().toISOString(),
        model,
        promptSnippet: promptSnippet.slice(0, 120),
        verdict: recordVerdict,
        riskScore: recordRisk,
        statusCode: status,
        latencyMs: totalLatency,
        responseSnippet: data.choices?.[0]?.message?.content?.slice(0, 160) || data.error?.message,
        rawJson: formattedJson,
      };

      setHistory((prev) => [newRecord, ...prev]);
      setActiveHistoryId(newRecord.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusCode(500);
      setVerdict({
        status: 'ERROR',
        statusCode: 500,
        explanation: `Network dispatch error: ${msg}`,
      });
      setRawResponse(JSON.stringify({ error: { message: msg } }, null, 2));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHistoryRecord = (record: HistoryRecord) => {
    setActiveHistoryId(record.id);
    setStatusCode(record.statusCode);
    if (record.rawJson) {
      setRawResponse(record.rawJson);
      try {
        setParsedResponse(JSON.parse(record.rawJson));
      } catch {
        // Ignore
      }
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <ConsoleHeader
        model={model}
        authKey={authKey}
        activeKeyInfo={activeKeyInfo}
        onCopyCurl={handleCopyCurl}
        copiedCurl={copiedCurl}
      />

      {/* Main 2-Column Multi-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Request Builder Panel (7 cols / 58%) */}
        <div className="lg:col-span-7">
          <RequestBuilderPanel
            model={model}
            onModelChange={setModel}
            authKey={authKey}
            onAuthKeyChange={handleAuthKeyChange}
            temperature={temperature}
            onTemperatureChange={setTemperature}
            maxTokens={maxTokens}
            onMaxTokensChange={setMaxTokens}
            systemPrompt={systemPrompt}
            onSystemPromptChange={setSystemPrompt}
            messages={messages}
            onMessagesChange={setMessages}
            onSend={handleSend}
            onClear={handleClear}
            loading={loading}
            activeKeyInfo={activeKeyInfo}
          />
        </div>

        {/* Right Column: Security Intelligence & Response Inspector (5 cols / 42%) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Security Intelligence Panel */}
          <SecurityIntelligencePanel verdict={verdict} loading={loading} />

          {/* Upstream Response Inspector */}
          <ResponseInspectorPanel
            statusCode={statusCode}
            rawResponse={rawResponse}
            parsedResponse={parsedResponse}
            model={model}
            loading={loading}
            gatewayLatencyMs={verdict?.gatewayLatencyMs}
            upstreamLatencyMs={verdict?.upstreamLatencyMs}
            totalLatencyMs={verdict?.totalLatencyMs}
          />
        </div>
      </div>

      {/* Expandable Request History Section */}
      <RequestHistoryDrawer
        history={history}
        onSelectRecord={handleSelectHistoryRecord}
        activeId={activeHistoryId ?? undefined}
      />
    </div>
  );
};
