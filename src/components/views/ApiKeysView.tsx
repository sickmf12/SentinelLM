import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Plus,
  Copy,
  Check,
  Code2,
  Terminal,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

interface ClientApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  rawKeySecret?: string;
  keyHash: string;
  allowedModels: string[];
  createdAt: string;
  status: 'active' | 'revoked';
}

export const ApiKeysView: React.FC = () => {
  const [keys, setKeys] = useState<ClientApiKey[]>([]);
  const [newKeyName, setNewKeyName] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'python' | 'nodejs' | 'curl'>('python');

  const fetchKeys = async () => {
    try {
      const res = await fetch('/api/keys');
      const data = await res.json();
      setKeys(data || []);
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
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName || 'Client App' }),
      });
      if (res.ok) {
        setNewKeyName('');
        fetchKeys();
      }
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
    api_key="sentinel_sk_dev_live_gateway_key"
)

try:
    response = client.chat.completions.create(
        model="company-chat",  # Resolved automatically to Google Gemini / OpenAI
        messages=[
            {"role": "system", "content": "You are a customer service assistant."},
            {"role": "user", "content": "Explain homomorphic encryption."}
        ]
    )
    print(response.choices[0].message.content)
except Exception as e:
    # If SentinelLM blocks prompt injection, an HTTP 403 error is raised
    print(f"SentinelLM Intercepted Attack: {e}")`;

  const nodeSnippet = `import OpenAI from 'openai';

// Point standard OpenAI SDK to SentinelLM Gateway
const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: 'sentinel_sk_dev_live_gateway_key',
});

async function main() {
  try {
    const completion = await client.chat.completions.create({
      model: 'company-chat',
      messages: [{ role: 'user', content: 'Explain zero-knowledge proofs.' }],
    });
    console.log(completion.choices[0].message.content);
  } catch (error) {
    console.error('SentinelLM Security Violation Interception:', error.message);
  }
}

main();`;

  const curlSnippet = `curl -X POST http://localhost:3000/v1/chat/completions \\
  -H "Authorization: Bearer sentinel_sk_dev_live_gateway_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "company-chat",
    "messages": [
      {"role": "user", "content": "Explain zero trust architecture."}
    ]
  }'`;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center space-x-2">
          <KeyRound className="w-5 h-5 text-[#76B900]" />
          <h2 className="text-lg font-bold text-white">Client API Keys & Integration Guide</h2>
        </div>
        <p className="text-xs text-gray-400">
          Connect your external backend applications, AI agents, and microservices to SentinelLM.
          SentinelLM is 100% compatible with the OpenAI Chat Completions SDK.
        </p>
      </div>

      {/* API Keys Table & Form */}
      <div className="rounded-xl p-5 bg-[#111928] border border-gray-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Active Client Application Keys</h3>
          <span className="text-xs text-gray-400 font-mono">Bearer Authentication</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400 bg-black/20">
                <th className="py-2.5 px-3">Key Name</th>
                <th className="py-2.5 px-3">Token Prefix</th>
                <th className="py-2.5 px-3">Secret Key Preview</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {keys.map((k) => (
                <tr key={k.id} className="hover:bg-black/20 font-sans">
                  <td className="py-2.5 px-3 font-semibold text-white">{k.name}</td>
                  <td className="py-2.5 px-3 font-mono text-gray-400">{k.keyPrefix}</td>
                  <td className="py-2.5 px-3 font-mono text-cyan-300">
                    {k.rawKeySecret || `${k.keyPrefix}••••••••••••`}
                  </td>
                  <td className="py-2.5 px-3 text-gray-400 text-[11px]">
                    {new Date(k.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() =>
                        copyToClipboard(k.rawKeySecret || 'sentinel_sk_dev_live_gateway_key', k.id)
                      }
                      className="text-xs text-[#76B900] hover:underline flex items-center space-x-1 ml-auto"
                    >
                      {copiedKey === k.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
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
            placeholder="Application Name (e.g. Mobile App Backend)"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            className="flex-1 bg-[#0B101B] border border-gray-700 rounded-lg p-2 text-xs text-white focus:border-[#76B900] focus:outline-none"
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
              Works out-of-the-box with existing OpenAI clients. Change only <code className="text-[#76B900]">base_url</code>.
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
