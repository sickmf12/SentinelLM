import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { SentinelStore, ClientApiKey } from '../gateway/storage/store.ts';
import { SlidingWindowRateLimiter, createRateLimitMiddleware } from '../gateway/core/rateLimiter.ts';
import { handleGetActiveKey } from '../server.ts';

describe('SentinelLM Access Control & RBAC Security Regression Suite', () => {
  let server: http.Server;
  let baseUrl: string;

  // Ephemeral test keys (never real secrets)
  const TEST_MGMT_KEY = 'sentinel_mgmt_test_secret_key_rbac_isolation_12345';
  const TEST_INFERENCE_ENV_KEY = 'sentinel_sk_live_env_inference_master_key_12345';

  // Isolated store instance for tests
  let testStore: SentinelStore;
  let testKeyCompanyChat: ClientApiKey;
  let testKeyNemotronDirect: ClientApiKey;
  let testKeyWildcard: ClientApiKey;
  let testKeyRevoked: ClientApiKey;

  const threatLimiter = new SlidingWindowRateLimiter(60 * 1000, 30);

  before(async () => {
    // Set test env key for inference master key
    process.env.SENTINEL_GATEWAY_API_KEY = TEST_INFERENCE_ENV_KEY;
    process.env.SENTINEL_MANAGEMENT_KEY = TEST_MGMT_KEY;

    testStore = new SentinelStore();

    // Create client keys with diverse scopes
    testKeyCompanyChat = testStore.createApiKey('Company Chat Client', ['company-chat']);
    testKeyNemotronDirect = testStore.createApiKey('Nemotron Direct Client', ['nvidia/nemotron-3.5-lightning-30b-a3b']);
    testKeyWildcard = testStore.createApiKey('Wildcard Client', ['*']);
    testKeyRevoked = testStore.createApiKey('Revoked Client', ['company-chat']);
    testStore.revokeApiKey(testKeyRevoked.id);

    // Build isolated ephemeral Express app
    const app = express();

    // Sizing limit: route-specific 8mb for /api/scans mounted FIRST
    app.use('/api/scans', express.json({ limit: '8mb' }));
    app.use('/api/scans', express.urlencoded({ extended: true, limit: '8mb' }));

    // Global 2mb parser
    app.use(express.json({ limit: '2mb' }));
    app.use(express.urlencoded({ extended: true, limit: '2mb' }));

    // Security auth middleware for management endpoints
    const requireManagementAuth = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();

      if (!token) {
        res.status(401).json({ error: { message: 'Management auth required', code: 'unauthorized' } });
        return;
      }

      // Timing-safe comparison against dedicated management key
      const expectedKey = TEST_MGMT_KEY;
      const tokenBuf = Buffer.from(token);
      const expectedBuf = Buffer.from(expectedKey);

      if (tokenBuf.length === expectedBuf.length && crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
        return next();
      }

      res.status(401).json({ error: { message: 'Management auth unauthorized', code: 'unauthorized' } });
    };

    // Chat completions endpoint
    app.post('/v1/chat/completions', (req: Request, res: Response) => {
      const authHeader = req.headers.authorization || '';
      const authResult = testStore.authenticateInferenceKey(authHeader);

      if (!authResult.valid || !authResult.key) {
        res.status(401).json({ error: { message: 'Inference key invalid or revoked', code: 'invalid_api_key' } });
        return;
      }

      const clientKey = authResult.key;
      const requestedModel = req.body?.model;

      if (!requestedModel) {
        res.status(400).json({ error: { message: 'model parameter required' } });
        return;
      }

      // Model scope enforcement
      const allowedList = clientKey.allowedModels || [];
      const isWildcard = allowedList.includes('*');
      const isExplicitMatch = allowedList.includes(requestedModel);

      if (!isWildcard && !isExplicitMatch) {
        res.setHeader('X-SentinelLM-Verdict', 'BLOCK');
        res.setHeader('X-SentinelLM-Reason', 'MODEL_SCOPE_UNAUTHORIZED');
        res.status(403).json({
          error: {
            message: `Model access forbidden: Key '${clientKey.name}' not authorized for '${requestedModel}'`,
            code: 'model_not_allowed',
            requestedModel,
            allowedModels: allowedList,
          },
        });
        return;
      }

      res.status(200).json({
        id: 'chatcmpl-test-mock',
        model: requestedModel,
        choices: [{ message: { role: 'assistant', content: 'Mock response success' } }],
      });
    });

    // Verification endpoint
    app.get('/api/auth/admin/verify', requireManagementAuth, (req, res) => {
      res.json({ ok: true, status: 'authenticated', scope: 'management' });
    });

    // Management endpoints
    app.get('/api/keys', requireManagementAuth, (req, res) => {
      res.json(testStore.getApiKeys());
    });

    // Production route handler from server.ts (exercising actual route implementation)
    app.get('/api/keys/active', (req, res) => handleGetActiveKey(req, res, testStore));

    app.get('/api/events', requireManagementAuth, (req, res) => {
      res.json([]);
    });

    // Scans endpoint with size boundaries
    app.post('/api/scans', (req: Request, res: Response) => {
      const { type, content, fileBase64 } = req.body || {};
      if (!type || !['prompt', 'pdf', 'image'].includes(type)) {
        res.status(400).json({ error: 'Valid scan type required' });
        return;
      }
      if (content && typeof content === 'string' && content.length > 50000) {
        res.status(400).json({ error: 'Text content exceeds maximum limit of 50,000 characters.' });
        return;
      }
      if (fileBase64 && typeof fileBase64 === 'string' && fileBase64.length > 7000000) {
        res.status(400).json({ error: 'Base64 file payload exceeds maximum limit of 7,000,000 characters (~5MB binary).' });
        return;
      }
      res.json({ status: 'scanned', verdict: 'ALLOW' });
    });

    // Threat intelligence query endpoint
    app.post('/api/threat-intel/query', (req: Request, res: Response) => {
      const clientIp = req.ip || '127.0.0.1';
      const rateCheck = threatLimiter.check(clientIp);
      if (!rateCheck.allowed) {
        res.status(429).json({ error: 'Threat query rate limit exceeded' });
        return;
      }

      const { query } = req.body || {};
      if (!query || typeof query !== 'string') {
        res.status(400).json({ error: 'query string is required.' });
        return;
      }
      if (query.length > 2000) {
        res.status(400).json({ error: 'query string exceeds maximum limit of 2,000 characters.' });
        return;
      }
      res.json({ count: 1, query });
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('1. Rejects browser header spoofing (Referer / Origin without management token returns 401)', async () => {
    const res = await fetch(`${baseUrl}/api/keys`, {
      method: 'GET',
      headers: {
        'Referer': 'http://localhost:3000/dashboard',
        'Origin': 'http://localhost:3000',
      },
    });
    assert.strictEqual(res.status, 401, 'Spoofed localhost headers must not bypass management authentication');
  });

  it('2. Rejects active client API keys on management endpoints (returns 401)', async () => {
    const res = await fetch(`${baseUrl}/api/keys`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${testKeyCompanyChat.rawKeySecret}`,
      },
    });
    assert.strictEqual(res.status, 401, 'Valid client key must not access /api/keys');
  });

  it('3. Rejects gateway inference master key on management endpoints (returns 401)', async () => {
    const res = await fetch(`${baseUrl}/api/keys`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${TEST_INFERENCE_ENV_KEY}`,
      },
    });
    assert.strictEqual(res.status, 401, 'Inference master key must not access management endpoints');
  });

  it('4. Rejects management key on chat completions endpoint (returns 401)', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${TEST_MGMT_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    });
    assert.strictEqual(res.status, 401, 'Management key must not be valid for inference');
  });

  it('5. Model Scope Enforcement: allows authorized model alias', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyCompanyChat.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'test authorized model' }],
      }),
    });
    assert.strictEqual(res.status, 200, 'Authorized model alias must succeed');
    const json = await res.json();
    assert.strictEqual(json.model, 'company-chat');
  });

  it('6. Model Scope Enforcement: blocks direct target model ID when key only authorizes alias', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyCompanyChat.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
        messages: [{ role: 'user', content: 'test unauthorized direct ID' }],
      }),
    });
    assert.strictEqual(res.status, 403, 'Direct target model ID must be forbidden when only alias is authorized');
    assert.strictEqual(res.headers.get('X-SentinelLM-Verdict'), 'BLOCK');
    assert.strictEqual(res.headers.get('X-SentinelLM-Reason'), 'MODEL_SCOPE_UNAUTHORIZED');
  });

  it('7. Model Scope Enforcement: blocks alias when key only authorizes direct model ID', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyNemotronDirect.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'test reverse alias restriction' }],
      }),
    });
    assert.strictEqual(res.status, 403, 'Model alias must be forbidden when key only authorizes direct target ID');
  });

  it('8. Model Scope Enforcement: allows any model for wildcard key', async () => {
    const res1 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyWildcard.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'test wildcard alias' }],
      }),
    });
    assert.strictEqual(res1.status, 200, 'Wildcard key must be allowed on model alias');

    const res2 = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyWildcard.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
        messages: [{ role: 'user', content: 'test wildcard direct model' }],
      }),
    });
    assert.strictEqual(res2.status, 200, 'Wildcard key must be allowed on direct model');
  });

  it('9. Rejects revoked API key immediately on chat completions (returns 401)', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyRevoked.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'test revoked key' }],
      }),
    });
    assert.strictEqual(res.status, 401, 'Revoked key must be immediately denied');
  });

  it('10. GET /api/auth/admin/verify validates management token correctly', async () => {
    // Negative test
    const unauthRes = await fetch(`${baseUrl}/api/auth/admin/verify`);
    assert.strictEqual(unauthRes.status, 401, 'Verify without token must return 401');

    // Positive test
    const authRes = await fetch(`${baseUrl}/api/auth/admin/verify`, {
      headers: { 'Authorization': `Bearer ${TEST_MGMT_KEY}` },
    });
    assert.strictEqual(authRes.status, 200, 'Verify with valid management token must return 200');
    const json = await authRes.json();
    assert.strictEqual(json.ok, true);
    assert.strictEqual(json.scope, 'management');
  });

  it('11. GET /api/keys returns metadata without keyHash or secrets', async () => {
    const res = await fetch(`${baseUrl}/api/keys`, {
      headers: { 'Authorization': `Bearer ${TEST_MGMT_KEY}` },
    });
    assert.strictEqual(res.status, 200);
    const keys = await res.json();
    assert.ok(Array.isArray(keys) && keys.length > 0);

    for (const key of keys) {
      assert.strictEqual((key as any).keyHash, undefined, 'Metadata response must NEVER expose keyHash');
      assert.strictEqual((key as any).rawKeySecret, undefined, 'Metadata response must NEVER expose rawKeySecret');
      assert.ok(key.maskedKey, 'Masked key must be present');
      assert.ok(key.maskedKey.includes('••••'), 'Masked key must contain bullets');
    }
  });

  it('12. Scanner request bounds: rejects text exceeding 50,000 characters', async () => {
    const largeText = 'A'.repeat(50001);
    const res = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'prompt', content: largeText }),
    });
    assert.strictEqual(res.status, 400, 'Prompt content > 50,000 chars must return 400');
  });

  it('13. Scanner request bounds: rejects base64 exceeding 7,000,000 characters (~5MB binary)', async () => {
    const largeBase64 = 'B'.repeat(7000001);
    const res = await fetch(`${baseUrl}/api/scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pdf', fileBase64: largeBase64 }),
    });
    assert.strictEqual(res.status, 400, 'Base64 > 7,000,000 chars must return 400');
  });

  it('14. Threat intelligence bounds: rejects queries exceeding 2,000 characters', async () => {
    const longQuery = 'X'.repeat(2001);
    const res = await fetch(`${baseUrl}/api/threat-intel/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: longQuery }),
    });
    assert.strictEqual(res.status, 400, 'Threat query > 2,000 chars must return 400');
  });

  it('15. Security Fix: Production handleGetActiveKey returns metadata without raw apiKey or secret exposure', async () => {
    const res = await fetch(`${baseUrl}/api/keys/active`);
    assert.strictEqual(res.status, 200);
    const body = await res.json();

    // Verify non-sensitive metadata is present
    assert.strictEqual(body.configured, true);
    assert.strictEqual(body.status, 'active');
    assert.ok(body.name, 'Name should be provided');
    assert.ok(Array.isArray(body.allowedModels), 'Allowed models should be an array');

    // CRITICAL: Raw secrets must NEVER be present
    assert.strictEqual(body.apiKey, undefined, 'apiKey must NEVER be returned');
    assert.strictEqual(body.primarySecret, undefined, 'primarySecret must NEVER be returned');
    assert.strictEqual(body.rawKeySecret, undefined, 'rawKeySecret must NEVER be returned');
    assert.strictEqual(body.secret, undefined, 'secret must NEVER be returned');
    assert.strictEqual(body.keyHash, undefined, 'keyHash must NEVER be returned');

    // CRITICAL: No partially derived prefix, suffix, hash, or masked value
    assert.strictEqual(body.maskedKey, undefined, 'maskedKey must NEVER be returned (no partial secret exposure)');
    assert.strictEqual(body.keyPrefix, undefined, 'keyPrefix must NEVER be returned');
    assert.strictEqual(body.fingerprint, undefined, 'fingerprint must NEVER be returned');
  });

  it('16. Security Fix: Response payload from production route does not contain any secret, prefix, suffix, or hash', async () => {
    const res = await fetch(`${baseUrl}/api/keys/active`);
    const rawText = await res.text();
    const secretHash = crypto.createHash('sha256').update(TEST_INFERENCE_ENV_KEY).digest('hex');

    // Full secret check
    assert.strictEqual(
      rawText.includes(TEST_INFERENCE_ENV_KEY),
      false,
      'Raw master inference secret must NEVER appear anywhere in the HTTP response text'
    );
    // Secret prefix check (first 16 chars)
    assert.strictEqual(
      rawText.includes(TEST_INFERENCE_ENV_KEY.slice(0, 16)),
      false,
      'Secret prefix must NEVER appear anywhere in the HTTP response text'
    );
    // Secret suffix check (last 8 chars)
    assert.strictEqual(
      rawText.includes(TEST_INFERENCE_ENV_KEY.slice(-8)),
      false,
      'Secret suffix must NEVER appear anywhere in the HTTP response text'
    );
    // Secret SHA-256 hash check
    assert.strictEqual(
      rawText.includes(secretHash),
      false,
      'Secret SHA-256 hash must NEVER appear anywhere in the HTTP response text'
    );
    // Secret hash slice check
    assert.strictEqual(
      rawText.includes(secretHash.slice(-4)),
      false,
      'Secret hash slice must NEVER appear anywhere in the HTTP response text'
    );
    // Management secret check
    assert.strictEqual(
      rawText.includes(TEST_MGMT_KEY),
      false,
      'Management secret must NEVER appear anywhere in the HTTP response text'
    );
  });

  it('17. Security Fix: Management authenticated requests to production route still do not disclose secret or maskedKey', async () => {
    const res = await fetch(`${baseUrl}/api/keys/active`, {
      headers: { Authorization: `Bearer ${TEST_MGMT_KEY}` },
    });
    assert.strictEqual(res.status, 200);
    const body = await res.json();

    assert.strictEqual(body.apiKey, undefined, 'apiKey must not be leaked even with management token');
    assert.strictEqual(body.primarySecret, undefined, 'primarySecret must not be leaked even with management token');
    assert.strictEqual(body.maskedKey, undefined, 'maskedKey must not be leaked even with management token');
  });

  it('18. Security Fix: Production route handles unconfigured / empty key store safely with 404 and zero secret disclosure', async () => {
    // Isolated store with empty credentials
    const emptyStore = new SentinelStore();
    (emptyStore as any).apiKeys = [];
    (emptyStore as any).getPrimaryApiKeySecret = () => null;

    let statusCode = 0;
    let jsonResult: any = null;
    const mockReq = {} as any;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(data: any) {
        jsonResult = data;
        return this;
      },
    } as any;

    handleGetActiveKey(mockReq, mockRes, emptyStore);

    assert.strictEqual(statusCode, 404, 'Must return HTTP 404 when no active gateway key is found');
    assert.strictEqual(jsonResult.configured, false);
    assert.strictEqual(jsonResult.status, 'none');
    assert.strictEqual(jsonResult.apiKey, undefined);
    assert.strictEqual(jsonResult.primarySecret, undefined);
    assert.strictEqual(jsonResult.maskedKey, undefined);
  });

  it('19. Security Fix: Verify GatewayPlaygroundView source code never extracts or stores server secrets from /api/keys/active', () => {
    const playgroundFilePath = path.resolve(import.meta.dirname, '../src/components/views/GatewayPlaygroundView.tsx');
    const sourceCode = fs.readFileSync(playgroundFilePath, 'utf-8');

    // Ensure the old vulnerability pattern is completely eliminated from source code
    assert.strictEqual(
      sourceCode.includes('setStoredClientApiKey(data.apiKey)'),
      false,
      'GatewayPlaygroundView must NEVER auto-store data.apiKey into client storage'
    );
    assert.strictEqual(
      sourceCode.includes('data.apiKey'),
      false,
      'GatewayPlaygroundView must NEVER access data.apiKey from /api/keys/active response'
    );
  });

  it('20. Security Fix: Legitimate client API-key authentication remains fully functional', async () => {
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testKeyCompanyChat.rawKeySecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'company-chat',
        messages: [{ role: 'user', content: 'test legitimate inference auth' }],
      }),
    });
    assert.strictEqual(res.status, 200, 'Legitimate client API key must succeed for inference');
    const json = await res.json();
    assert.strictEqual(json.model, 'company-chat');
  });
});
