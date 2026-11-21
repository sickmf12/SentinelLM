import dotenv from 'dotenv';
dotenv.config();

import { nemotronClassifier } from '../gateway/ai/nemotronClassifier.ts';
import { providerRegistry } from '../gateway/providers/registry.ts';

async function testNvidiaModels() {
  console.log('========================================================================');
  console.log('SENTINELLM 2.0 — PHASE 2 REAL NVIDIA THREE-MODEL CONNECTIVITY VERIFICATION');
  console.log('========================================================================\n');

  const configuredKey = process.env.NVIDIA_API_KEY || '';
  const maskedKey = configuredKey ? `${configuredKey.slice(0, 4)}••••${configuredKey.slice(-4)}` : '(not set)';
  console.log(`Configured Endpoint: ${process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1'}`);
  console.log(`Configured Credential: ${maskedKey}\n`);

  // Model 1: NVIDIA Nemotron 3.5 Lightning 30B-A3B (Primary Generation)
  console.log('--- [MODEL 1: PRIMARY GENERATION] ---');
  console.log('Model Name: NVIDIA Nemotron 3.5 Lightning 30B');
  console.log('Identifier: nvidia/nemotron-3.5-lightning-30b-a3b');
  console.log('Role: Primary upstream text completion generator (routed via nvidia-chat)');
  const lightningAdapter = providerRegistry.getAdapter('nvidia')!;
  const lightningResult = await lightningAdapter.testConnection('nvidia/nemotron-3.5-lightning-30b-a3b');
  console.log('Connection Test Result:', JSON.stringify(lightningResult, null, 2));
  console.log('');

  // Model 2: NVIDIA Nemotron 3.5 Content Safety (Dedicated Safety Classifier)
  console.log('--- [MODEL 2: DEDICATED SAFETY CLASSIFIER] ---');
  console.log('Model Name: NVIDIA Nemotron 3.5 Content Safety NIM');
  console.log('Identifier: nvidia/nemotron-3.5-content-safety');
  console.log('Role: Ingress AI safety classifier evaluating 15 prompt injection categories');
  const contentSafetyResult = await nemotronClassifier.testConnection('nvidia/nemotron-3.5-content-safety');
  console.log('Connection Test Result:', JSON.stringify(contentSafetyResult, null, 2));
  console.log('');

  // Model 3: NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3 (Additional Safety Classifier)
  console.log('--- [MODEL 3: ADDITIONAL SAFETY CLASSIFIER] ---');
  console.log('Model Name: NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3');
  console.log('Identifier: nvidia/llama-3.1-nemotron-safety-guard-8b-v3');
  console.log('Role: Secondary safety guardrail classifier specializing in jailbreak and evasion detection');
  const safetyGuardResult = await nemotronClassifier.testConnection('nvidia/llama-3.1-nemotron-safety-guard-8b-v3');
  console.log('Connection Test Result:', JSON.stringify(safetyGuardResult, null, 2));
  console.log('');

  // Summary Table Output
  console.log('========================================================================');
  console.log('PHASE 2 MODEL INTEGRATION & REAL CONNECTIVITY SUMMARY');
  console.log('========================================================================');
  console.table([
    {
      'Model Role': '1. Primary Generator',
      'Model Identifier': 'nvidia/nemotron-3.5-lightning-30b-a3b',
      'HTTP Status': lightningResult.httpStatus ?? 'N/A',
      'Latency (ms)': `${lightningResult.latencyMs}ms`,
      'Connection Status': lightningResult.status || (lightningResult.ok ? 'online' : 'offline'),
      'Pipeline Integration': 'ACTIVE (Ingress Router -> Upstream Forwarder)',
    },
    {
      'Model Role': '2. Safety Classifier',
      'Model Identifier': 'nvidia/nemotron-3.5-content-safety',
      'HTTP Status': contentSafetyResult.httpStatus ?? 'N/A',
      'Latency (ms)': `${contentSafetyResult.latencyMs}ms`,
      'Connection Status': contentSafetyResult.status,
      'Pipeline Integration': 'ACTIVE (In parallel with Rule Engine + RAG)',
    },
    {
      'Model Role': '3. Additional Guard',
      'Model Identifier': 'nvidia/llama-3.1-nemotron-safety-guard-8b-v3',
      'HTTP Status': safetyGuardResult.httpStatus ?? 'N/A',
      'Latency (ms)': `${safetyGuardResult.latencyMs}ms`,
      'Connection Status': safetyGuardResult.status,
      'Pipeline Integration': 'ACTIVE (Dual-classifier synthesis with Content Safety)',
    },
  ]);
}

testNvidiaModels().catch(console.error);
