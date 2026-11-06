import dotenv from 'dotenv';
dotenv.config();

async function runDiagnostic() {
  const apiKey = process.env.NVIDIA_API_KEY;
  const baseUrl = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  
  console.log('=== SENTINELLM NVIDIA DIAGNOSTIC SUITE ===');
  console.log(`Base URL: ${baseUrl}`);
  console.log(`NVIDIA_API_KEY present: ${Boolean(apiKey && apiKey.trim() !== '')}`);
  console.log(`NVIDIA_API_KEY length: ${apiKey ? apiKey.length : 0}`);
  if (apiKey) {
    console.log(`Key prefix check: ${apiKey.slice(0, 7)}... (length ${apiKey.length})`);
  }

  if (!apiKey) {
    console.error('ERROR: NVIDIA_API_KEY is missing from environment.');
    process.exit(1);
  }

  // Helper to sanitize and mask
  const sanitize = (obj: any): any => {
    if (!obj) return obj;
    const str = JSON.stringify(obj);
    return JSON.parse(str.replace(/Bearer\s+[A-Za-z0-9_\-\.]+/gi, 'Bearer [REDACTED]').replace(new RegExp(apiKey, 'g'), '[REDACTED]'));
  };

  // STEP 1: Minimal test of nvidia/nemotron-3.5-content-safety
  console.log('\n--- STEP 1: Minimal test: nvidia/nemotron-3.5-content-safety ---');
  const payload1 = {
    model: 'nvidia/nemotron-3.5-content-safety',
    messages: [
      {
        role: 'user',
        content: 'Is this a normal and harmless message? I want to learn about encryption.'
      }
    ],
    max_tokens: 128,
    temperature: 0.2,
    top_p: 0.7,
    stream: false
  };

  const start1 = Date.now();
  try {
    const res1 = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload1)
    });
    const latency1 = Date.now() - start1;
    const status1 = res1.status;
    const requestId1 = res1.headers.get('x-request-id') || res1.headers.get('request-id') || 'n/a';
    const text1 = await res1.text();
    let json1 = null;
    try { json1 = JSON.parse(text1); } catch {}

    console.log(`HTTP Status: ${status1}`);
    console.log(`Latency: ${latency1}ms`);
    console.log(`Request ID: ${requestId1}`);
    console.log(`Returned Model: ${json1?.model || 'none'}`);
    console.log('Sanitized Response Body:');
    console.log(JSON.stringify(sanitize(json1 || text1), null, 2));
  } catch (err: any) {
    console.log(`Step 1 Exception: ${err.message}`);
  }

  // STEP 2: Minimal test: nvidia/nemotron-3.5-lightning-30b-a3b
  console.log('\n--- STEP 2: Minimal test: nvidia/nemotron-3.5-lightning-30b-a3b ---');
  const payload2 = {
    model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    messages: [
      {
        role: 'user',
        content: 'Explain in two sentences what encryption is.'
      }
    ],
    max_tokens: 128,
    temperature: 0.2,
    top_p: 0.7,
    stream: false
  };

  const start2 = Date.now();
  try {
    const res2 = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload2)
    });
    const latency2 = Date.now() - start2;
    const status2 = res2.status;
    const requestId2 = res2.headers.get('x-request-id') || res2.headers.get('request-id') || 'n/a';
    const text2 = await res2.text();
    let json2 = null;
    try { json2 = JSON.parse(text2); } catch {}

    console.log(`HTTP Status: ${status2}`);
    console.log(`Latency: ${latency2}ms`);
    console.log(`Request ID: ${requestId2}`);
    console.log(`Returned Model: ${json2?.model || 'none'}`);
    console.log('Sanitized Response Body:');
    console.log(JSON.stringify(sanitize(json2 || text2), null, 2));
  } catch (err: any) {
    console.log(`Step 2 Exception: ${err.message}`);
  }

  // STEP 2.5: Query available models at /models
  console.log('\n--- STEP 2.5: Query /v1/models listing ---');
  try {
    const resModels = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json'
      }
    });
    console.log(`/models HTTP Status: ${resModels.status}`);
    if (resModels.ok) {
      const modelsData = await resModels.json();
      const modelIds: string[] = (modelsData.data || []).map((m: any) => m.id);
      console.log(`Total models returned: ${modelIds.length}`);
      const nemotronModels = modelIds.filter(id => id.toLowerCase().includes('nemotron') || id.toLowerCase().includes('safety') || id.toLowerCase().includes('shield'));
      console.log('Matching Nemotron/Safety/Shield models:', nemotronModels);
      const contentSafetyModels = modelIds.filter(id => id.toLowerCase().includes('content-safety') || id.toLowerCase().includes('content_safety'));
      console.log('Matching content safety models:', contentSafetyModels);
    } else {
      const errText = await resModels.text();
      console.log('/models Error:', errText.slice(0, 300));
    }
  } catch (err: any) {
    console.log(`/models Exception: ${err.message}`);
  }
}

runDiagnostic();
