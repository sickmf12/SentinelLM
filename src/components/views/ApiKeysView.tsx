import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Plus,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  Ban,
  CheckCircle2,
  Terminal,
} from 'lucide-react';
import { NvidiaCredentialsCard } from '../NvidiaCredentialsCard.tsx';
import { adminFetch } from '../../services/adminAuth.ts';
import { setStoredClientApiKey } from '../../services/clientToken.ts';

interface ClientApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  rawKeySecret?: string;
  maskedKey?: string;
  allowedModels: string[];
  createdAt: string;
  lastUsedAt?: string;
  status: 'active' | 'revoked';
}

export const ApiKeysView: React.FC = () => {
  const [keys, setKeys] = useState<ClientApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'python' | 'nodejs' | 'curl'>('python');
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<{ name: string; secret: string } | null>(null);

  const fetchKeys = async () => {
    try {
      const res = await adminFetch('/api/keys');
      if (res.ok) {
        const data = await res.json();
        setKeys(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchKeys();
  }, []);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName || 'Client App', allowedModels: ['*'] }),
      });
      if (res.ok) {
        const created: ClientApiKey = await res.json();
        setNewKeyName('');
        if (created.rawKeySecret) {
          setNewlyCreatedSecret({ name: created.name, secret: created.rawKeySecret });
          setStoredClientApiKey(created.rawKeySecret);
        }
        fetchKeys();
      }
    } catch {
      // ignore
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await adminFetch(`/api/keys/${id}/revoke`, { method: 'PATCH' });
      if (res.ok) fetchKeys();
    } catch {
      // ignore
    }
  };

  const handleDeleteKey = async (id: string) => {
    try {
      const res = await adminFetch(`/api/keys/${id}`, { method: 'DELETE' });
      if (res.ok) fetchKeys();
    } catch {
      // ignore
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const pythonSnippet = `from openai import OpenAI

# Drop-in replacement: point OpenAI client to SentinelLM Gateway
client = OpenAI(
    base_url="http://localhost:3000/v1",
    api_key="<YOUR_SENTINEL_GATEWAY_API_KEY>"
)

try:
    response = client.chat.completions.create(
        model="nvidia-chat",  # Resolved automatically to NVIDIA Nemotron 3.5 Lightning
        messages=[
            {"role": "system", "content": "You are a customer service assistant."},
            {"role": "user", "content": "Explain homomorphic encryption."}
        ]
    )
    print(response.choices[0].message.content)
except Exception as e:
    # If SentinelLM blocks prompt injection, an HTTP 403 error is raised
    print(f"SentinelLM Intercepted Threat: {e}")`;

  const nodeSnippet = `import OpenAI from 'openai';

// Point standard OpenAI SDK to SentinelLM Gateway
const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: '<YOUR_SENTINEL_GATEWAY_API_KEY>',
});

async function main() {
  try {
    const completion = await client.chat.completions.create({
      model: 'nvidia-chat',
      messages: [{ role: 'user', content: 'Explain zero-knowledge proofs.' }],
    });
    console.log(completion.choices[0].message.content);
  } catch (error: any) {
    console.error('SentinelLM Security Violation Interception:', error.message);
  }
}

main();`;

  const curlSnippet = `curl -X POST http://localhost:3000/v1/chat/completions \\
  -H "Authorization: Bearer <YOUR_SENTINEL_GATEWAY_API_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "nvidia-chat",
    "messages": [
      {"role": "user", "content": "Explain zero trust architecture in simple terms."}
    ]
  }'`;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center space-x-2">
          <KeyRound className="w-5 h-5 text-[#76B900]" />
          <h2 className="text-lg font-bold text-white">Secure Persistent API-Key Management</h2>
        </div>
        <p className="text-xs text-gray-400">
          Manage upstream NVIDIA NIM credentials and downstream client gateway application keys.
        </p>
      </div>

      {/* Upstream Provider Credentials: NVIDIA NIM (AES-256-GCM Encrypted) */}
      <NvidiaCredentialsCard />

      {/* NEW KEY POPUP / ALERT BANNER */}
      {newlyCreatedSecret && (
        <div className="rounded-xl p-4 bg-emerald-950/80 border border-emerald-600 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-emerald-300 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>API Key Generated for "{newlyCreatedSecret.name}"</span>
            </div>
            <button
              onClick={() => setNewlyCreatedSecret(null)}
              className="text-gray-400 hover:text-white text-xs"
            >
              Dismiss
            </button>
          </div>
          <p className="text-[11px] text-emerald-200">
            Copy this key now. For your security, SentinelLM will never display this raw secret again!
          </p>
          <div className="flex items-center space-x-2 bg-black/60 p-2 rounded-lg border border-emerald-800">
            <code className="text-xs font-mono text-emerald-300 flex-1 break-all">
              {newlyCreatedSecret.secret}
            </code>
            <button
              onClick={() => copyToClipboard(newlyCreatedSecret.secret, 'newly-created')}
              className="px-3 py-1 rounded bg-[#76B900] text-black font-bold text-xs flex items-center space-x-1 shrink-0"
            >
              {copiedKey === 'newly-created' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Key</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* API Keys Table & Form */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Registered Client Credentials</h3>
          <span className="text-xs text-gray-400 font-mono">SHA-256 Hashed • Disk-Backed</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-black/20">
                <th className="py-2.5 px-3">Application Name</th>
                <th className="py-2.5 px-3">Masked Credential</th>
                <th className="py-2.5 px-3">Allowed Models</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {keys.map((k) => (
                <tr key={k.id} className="hover:bg-black/20 font-sans">
                  <td className="py-2.5 px-3 font-semibold text-white">{k.name}</td>
                  <td className="py-2.5 px-3 font-mono text-cyan-300">
                    {k.maskedKey || `${k.keyPrefix}••••••••`}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-gray-400 text-[11px]">
                    {k.allowedModels?.join(', ') || '*'}
                  </td>
                  <td className="py-2.5 px-3">
                    {k.status === 'active' ? (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                        ACTIVE
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                        REVOKED
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-gray-400 text-[11px]">
                    {new Date(k.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center space-x-2 justify-end">
                      {k.status === 'active' && (
                        <button
                          onClick={() => handleRevokeKey(k.id)}
                          title="Revoke Key"
                          className="text-xs text-amber-400 hover:text-amber-300 flex items-center space-x-1"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteKey(k.id)}
                        title="Delete Key"
                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center space-x-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Generate Key Form */}
        <form onSubmit={handleCreateKey} className="pt-3 border-t border-gray-800 flex items-center space-x-3">
          <input
            type="text"
            placeholder="Application Name (e.g. Production Microservice)"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            className="flex-1 bg-[#0B101B] border border-gray-700 rounded-lg p-2 text-xs text-white focus:border-[#76B900] focus:outline-none"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#76B900] hover:bg-[#68a400] text-black text-xs font-bold transition flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate New Key</span>
          </button>
        </form>
      </div>

      {/* Drop-in Integration Snippets */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Drop-in Client Integration</h3>
            <p className="text-xs text-gray-400">
              Compatible with the official OpenAI SDK. Simply update <code className="text-[#76B900]">base_url</code> to SentinelLM.
            </p>
          </div>
          <div className="flex items-center space-x-1 bg-[#0B101B] p-1 rounded-lg border border-gray-800">
            {(['python', 'nodejs', 'curl'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded text-xs capitalize transition ${
                  activeTab === tab
                    ? 'bg-[#76B900] text-black font-bold'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tab === 'curl' ? 'cURL' : tab === 'nodejs' ? 'Node.js' : 'Python'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <button
            onClick={() =>
              copyToClipboard(
                activeTab === 'python'
                  ? pythonSnippet
                  : activeTab === 'nodejs'
                  ? nodeSnippet
                  : curlSnippet,
                'snippet'
              )
            }
            className="absolute right-3 top-3 px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 border border-gray-700 text-[11px] text-gray-300 flex items-center space-x-1 z-10"
          >
            {copiedKey === 'snippet' ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy Code</span>
              </>
            )}
          </button>
          <pre className="p-4 bg-[#0B101B] rounded-xl border border-gray-800 text-xs font-mono text-cyan-300 overflow-x-auto leading-relaxed">
            {activeTab === 'python' ? pythonSnippet : activeTab === 'nodejs' ? nodeSnippet : curlSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
};
