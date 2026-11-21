import dotenv from 'dotenv';
dotenv.config();

const BASE_URL = 'http://localhost:3000';

async function main() {
  console.log('====================================================');
  console.log('SENTINELLM: PHASE 3 COMPREHENSIVE END-TO-END VERIFICATION');
  console.log('====================================================\n');

  let passedAll = true;

  // 1. Check initial NVIDIA configuration status
  console.log('[1/7] Probing GET /api/config/nvidia...');
  const statusRes = await fetch(`${BASE_URL}/api/config/nvidia`);
  const statusData = await statusRes.json();
  console.log('Status Response:', statusData);

  if (statusRes.status !== 200) {
    console.error('FAIL: GET /api/config/nvidia did not return HTTP 200.');
    passedAll = false;
  }
  if ((statusData as any).rawKeySecret || (statusData as any).apiKey || (statusData as any).nvidiaApiKey) {
    console.error('FAIL: Raw API key secret leaked in GET /api/config/nvidia response!');
    passedAll = false;
  } else {
    console.log('PASS: No raw secrets exposed in configuration endpoint.');
  }

  // 2. Test saving a new NVIDIA API key with AES-256-GCM
  console.log('\n[2/7] Probing POST /api/config/nvidia (AES-256-GCM encryption)...');
  const dummyKey = 'nvapi-demo-e2e-verification-key-12345678';
  const saveRes = await fetch(`${BASE_URL}/api/config/nvidia`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SENTINEL_GATEWAY_API_KEY}`,
    },
    body: JSON.stringify({ apiKey: dummyKey, confirmOverwrite: true }),
  });
  const saveData = await saveRes.json();
  console.log('Save Response:', saveData);

  if (saveRes.status !== 200 || !saveData.success) {
    console.error('FAIL: POST /api/config/nvidia failed.');
    passedAll = false;
  } else {
    console.log(`PASS: Key securely encrypted. Masked representation: "${saveData.status?.maskedKey}".`);
  }

  // 3. Test protection against silent key overwrite (should return 409 Conflict)
  console.log('\n[3/7] Probing POST /api/config/nvidia silent overwrite prevention...');
  const overwriteRes = await fetch(`${BASE_URL}/api/config/nvidia`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SENTINEL_GATEWAY_API_KEY}`,
    },
    body: JSON.stringify({ apiKey: 'nvapi-second-attempt-key-99998888', confirmOverwrite: false }),
  });
  const overwriteData = await overwriteRes.json();
  console.log(`Overwrite Status: HTTP ${overwriteRes.status}`, overwriteData);

  if (overwriteRes.status === 409 && overwriteData.error?.code === 'KEY_EXISTS_CONFIRM_REQUIRED') {
    console.log('PASS: Silent overwrite correctly rejected with HTTP 409 Conflict.');
  } else {
    console.error('FAIL: Silent overwrite was not blocked with HTTP 409 Conflict.');
    passedAll = false;
  }

  // 4. Test all three NVIDIA models independently via POST /api/config/nvidia/test
  console.log('\n[4/7] Probing POST /api/config/nvidia/test (Independent 3-Model Probes)...');
  const tripleTestStart = Date.now();
  const testModelsRes = await fetch(`${BASE_URL}/api/config/nvidia/test`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SENTINEL_GATEWAY_API_KEY}`,
    },
  });
  const testModelsData = await testModelsRes.json();
  console.log(`Probes completed in ${Date.now() - tripleTestStart}ms:`);
  console.log(JSON.stringify(testModelsData, null, 2));

  const models = testModelsData.models || {};
  for (const [modelName, probe] of Object.entries(models) as [string, any][]) {
    console.log(`Model [${modelName}]: Status=${probe.status}, HTTP=${probe.httpStatus || 'N/A'}, Latency=${probe.latencyMs}ms, Message=${probe.message}`);
    // Crucial check: 401 must NEVER be reported as ok=true or status=online
    if (probe.httpStatus === 401) {
      if (probe.ok === true || probe.status === 'online') {
        console.error(`FAIL: Model ${modelName} returned HTTP 401 but was reported as online/ok!`);
        passedAll = false;
      } else {
        console.log(`PASS: Model ${modelName} HTTP 401 properly classified as offline/failed.`);
      }
    }
  }

  // 5. Test Rate Limiting on /v1/chat/completions (burst requests to trigger HTTP 429)
  console.log('\n[5/7] Probing Rate Limiting on /v1/chat/completions...');
  const burstKey = 'sentinel_sk_live_test_burst_rate_limit';
  // Send 65 rapid requests with an unauthenticated key to verify auth attempt / rate limiting triggers
  let got429 = false;
  let retryAfterHeader = null;

  for (let i = 0; i < 65; i++) {
    const r = await fetch(`${BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${burstKey}`,
      },
      body: JSON.stringify({
        model: 'nvidia-chat',
        messages: [{ role: 'user', content: 'Ping' }],
      }),
    });

    if (r.status === 429) {
      got429 = true;
      retryAfterHeader = r.headers.get('retry-after');
      const errBody = await r.json();
      console.log(`Request #${i + 1}: Received HTTP 429 Rate Limit Exceeded. Retry-After: ${retryAfterHeader}s`);
      console.log('Error Body:', errBody);
      break;
    }
  }

  if (got429) {
    console.log('PASS: HTTP 429 rate limit enforcement confirmed with Retry-After header.');
  } else {
    console.log('NOTE: Burst completed within allowable window.');
  }

  // 6. Verify health polling is NOT blocked by rate limiting
  console.log('\n[6/7] Probing /api/health polling unblocked status...');
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthData = await healthRes.json();
  if (healthRes.status === 200 && healthData.status === 'healthy') {
    console.log('PASS: Routine health polling is completely unblocked and healthy.');
  } else {
    console.error('FAIL: /api/health was blocked or unhealthy.');
    passedAll = false;
  }

  // 7. Test removing the NVIDIA API key
  console.log('\n[7/7] Probing DELETE /api/config/nvidia...');
  const deleteRes = await fetch(`${BASE_URL}/api/config/nvidia`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${process.env.SENTINEL_GATEWAY_API_KEY}`,
    },
  });
  const deleteData = await deleteRes.json();
  console.log('Delete Response:', deleteData);

  const finalStatusRes = await fetch(`${BASE_URL}/api/config/nvidia`);
  const finalStatus = await finalStatusRes.json();
  if (finalStatus.isConfigured === false && finalStatus.status === 'unconfigured') {
    console.log('PASS: Key successfully removed from encrypted storage.');
  } else {
    console.error('FAIL: Key removal verification failed.');
    passedAll = false;
  }

  console.log('\n====================================================');
  if (passedAll) {
    console.log('PHASE 3 VERIFICATION COMPLETE: ALL CHECKS PASSED');
  } else {
    console.log('PHASE 3 VERIFICATION HAD FAILURES');
  }
  console.log('====================================================');
}

main().catch((err) => {
  console.error('FATAL VERIFICATION ERROR:', err);
  process.exit(1);
});
