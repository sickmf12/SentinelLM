import { dbManager } from '../gateway/storage/db.ts';

async function main() {
  console.log('=== REAL POSTGRESQL CONNECTIVITY TEST ===');
  console.log('1. Database Configured:', dbManager.isConfigured());
  console.log('2. Masked Endpoint:', dbManager.getMaskedUrl());

  // 1. Initialize schema migrations
  console.log('\n--- Applying Migrations from database/schema.sql ---');
  const migrationRes = await dbManager.initSchema();
  console.log('Migration Result:', migrationRes);
  if (!migrationRes.success) {
    throw new Error('Migration failed: ' + migrationRes.message);
  }

  // 2. Health check
  console.log('\n--- Verifying Database Health & Table Counts ---');
  const status = await dbManager.getStatus();
  console.log('Status:', status.status);
  console.log('Latency:', status.latencyMs, 'ms');
  console.log('Tables:', status.tables);

  // 3. Table A: api_key_metadata CRUD
  console.log('\n--- Testing Table A: api_key_metadata ---');
  const testKeyId = `key-test-${Date.now()}`;
  await dbManager.recordApiKeyMetadata({
    id: testKeyId,
    name: 'Real DB Test Client',
    keyPrefix: 'sentinel_sk_live_',
    keyHash: 'abc123hash4567890def' + Date.now(),
    allowedModels: ['*'],
    createdAt: new Date().toISOString(),
    status: 'active',
  });
  const keys = await dbManager.getApiKeyMetadata(5, 0);
  console.log('Retrieved API Keys count:', keys.length);
  const foundKey = keys.find((k: any) => k.id === testKeyId);
  console.log('Found Test Key:', Boolean(foundKey), foundKey?.key_name);

  // 4. Table B: security_events CRUD & Filtering
  console.log('\n--- Testing Table B: security_events ---');
  const testEventId = `ev-real-${Date.now()}`;
  await dbManager.recordSecurityEvent({
    id: testEventId,
    eventType: 'ATTACK_BLOCKED',
    severity: 'critical',
    title: 'PostgreSQL Real Verification Block',
    description: 'Direct injection attack successfully blocked during verification',
    timestamp: new Date().toISOString(),
    metadata: { test: true },
    threatCategory: 'direct_prompt_injection',
    riskScore: 95,
    decision: 'BLOCK',
    modelUsed: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    detectionSource: 'rule_engine',
  } as any);

  const eventsResult = await dbManager.getSecurityEvents({ category: 'direct_prompt_injection', limit: 5 });
  console.log('Filtered Events Total:', eventsResult.total);
  const foundEvent = eventsResult.items.find((e: any) => e.id === testEventId);
  console.log('Found Test Event:', Boolean(foundEvent), foundEvent?.title);

  // 5. Table C: gateway_request_logs CRUD & Filtering
  console.log('\n--- Testing Table C: gateway_request_logs ---');
  const testReqId = `req-real-${Date.now()}`;
  await dbManager.recordGatewayRequest({
    requestId: testReqId,
    model: 'nvidia-chat',
    requestStatus: 'success',
    latencyMs: 145,
    gatewayLatencyMs: 19,
    upstreamLatencyMs: 126,
    ragUsage: true,
    ragBackend: 'chromadb',
    ragMatchesCount: 2,
    ragHighestSimilarity: 0.825,
    finalDecision: 'ALLOW',
    statusCode: 200,
  });

  const reqResult = await dbManager.getGatewayRequests({ model: 'nvidia-chat', limit: 5 });
  console.log('Filtered Gateway Requests Total:', reqResult.total);
  const foundReq = reqResult.items.find((r: any) => r.request_id === testReqId);
  console.log('Found Test Request Log:', Boolean(foundReq), foundReq?.final_decision);

  // 6. Table D: audit_logs CRUD
  console.log('\n--- Testing Table D: audit_logs ---');
  const testAuditId = `aud-real-${Date.now()}`;
  await dbManager.recordAuditLog({
    id: testAuditId,
    requestId: testReqId,
    timestamp: new Date().toISOString(),
    modelAlias: 'nvidia-chat',
    httpMethod: 'POST',
    path: '/v1/chat/completions',
    statusCode: 200,
    securityVerdict: 'ALLOW',
    totalLatencyMs: 145,
    gatewayLatencyMs: 19,
    upstreamLatencyMs: 126,
    action: 'POLICY_EVAL_ALLOW',
    actor: 'sentinel_gateway',
  } as any);

  const auditResult = await dbManager.getAuditLogs({ limit: 5 });
  console.log('Audit Logs Total:', auditResult.total);
  const foundAudit = auditResult.items.find((a: any) => a.id === testAuditId);
  console.log('Found Test Audit Log:', Boolean(foundAudit), foundAudit?.action);

  // 7. Table E: system_health_history CRUD
  console.log('\n--- Testing Table E: system_health_history ---');
  const testHealthId = `hlth-real-${Date.now()}`;
  await dbManager.recordHealthSnapshot({
    id: testHealthId,
    timestamp: new Date().toISOString(),
    overallStatus: 'healthy',
    postgresStatus: 'connected',
    chromadbStatus: 'online',
    ragServiceStatus: 'online',
    providersStatus: { nvidia: 'online' },
    latencyMs: 15,
    details: { test: true },
  });

  const healthHistory = await dbManager.getHealthHistory(5);
  console.log('Health History Records:', healthHistory.length);
  const foundHealth = healthHistory.find((h: any) => h.id === testHealthId);
  console.log('Found Health Snapshot:', Boolean(foundHealth), foundHealth?.postgres_status);

  // 8. Test Pagination
  console.log('\n--- Testing Pagination ---');
  const page1 = await dbManager.getSecurityEvents({ limit: 1, offset: 0 });
  const page2 = await dbManager.getSecurityEvents({ limit: 1, offset: 1 });
  console.log('Page 1 count:', page1.items.length, 'ID:', page1.items[0]?.id);
  console.log('Page 2 count:', page2.items.length, 'ID:', page2.items[0]?.id);
  console.log('Pagination Offset Verified:', page1.items[0]?.id !== page2.items[0]?.id);

  // 9. Database Stats
  console.log('\n--- Database Stats Summary ---');
  const stats = await dbManager.getDatabaseStats();
  console.log('Database Stats:', stats);

  await dbManager.shutdown();
  console.log('\n=== REAL POSTGRESQL VERIFICATION SUCCESSFUL ===');
}

main().catch((err) => {
  console.error('VERIFICATION ERROR:', err);
  process.exit(1);
});
