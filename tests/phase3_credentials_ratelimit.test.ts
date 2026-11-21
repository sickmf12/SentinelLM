import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CredentialsStore,
  credentialsStore,
  getStorageMasterKey,
  encryptPayload,
  decryptPayload,
  maskApiKey,
  MasterKeyRecoveryError,
  NvidiaModelTarget,
} from '../gateway/storage/credentialsStore.ts';
import {
  SlidingWindowRateLimiter,
  gatewayChatLimiter,
  authAttemptsLimiter,
  managementLimiter,
  fileUploadLimiter,
} from '../gateway/core/rateLimiter.ts';
import { NvidiaLightningAdapter } from '../gateway/providers/nvidiaLightningAdapter.ts';
import { nemotronClassifier } from '../gateway/ai/nemotronClassifier.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_DIR = path.resolve(__dirname, '../database');
const CREDENTIALS_FILE = path.resolve(DB_DIR, 'provider_credentials.json');
const MASTER_KEY_FILE = path.resolve(DB_DIR, '.master_key');

describe('Phase 3: Secure Persistent API-Key Management (AES-256-GCM)', () => {
  let backupCredentials: string | null = null;
  let backupMasterKey: string | null = null;

  before(() => {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      backupCredentials = fs.readFileSync(CREDENTIALS_FILE, 'utf-8');
    }
    if (fs.existsSync(MASTER_KEY_FILE)) {
      backupMasterKey = fs.readFileSync(MASTER_KEY_FILE, 'utf-8');
    }
  });

  after(() => {
    if (backupCredentials !== null) {
      fs.writeFileSync(CREDENTIALS_FILE, backupCredentials, 'utf-8');
    }
    if (backupMasterKey !== null) {
      fs.writeFileSync(MASTER_KEY_FILE, backupMasterKey, 'utf-8');
    }
  });

  it('correctly masks API keys and never exposes full raw secrets', () => {
    const rawKey = 'nvapi-7d8f9a2b1c4e5f6a8b0c1d2e3f4a5b6c';
    const masked = maskApiKey(rawKey);

    assert.equal(masked.startsWith('nvapi-'), true);
    assert.equal(masked.endsWith('5b6c'), true);
    assert.equal(masked.includes('••••'), true);
    assert.equal(masked.includes('7d8f9a2b1c4e5f6a8b0c1d2e3f4a'), false);

    const emptyMasked = maskApiKey('');
    assert.equal(emptyMasked, '');
  });

  it('securely encrypts and persists NVIDIA API Key with AES-256-GCM', () => {
    const testStore = new CredentialsStore();
    const testKey = 'nvapi-test-phase3-key-1234567890abcdef';

    // 1. Initial save
    const saveRes = testStore.saveNvidiaApiKey(testKey, true);
    assert.equal(saveRes.success, true);
    assert.equal(saveRes.maskedKey, maskApiKey(testKey));

    // Verify on disk file exists and is AES-256-GCM encrypted envelope
    assert.equal(fs.existsSync(CREDENTIALS_FILE), true);
    const onDiskRaw = fs.readFileSync(CREDENTIALS_FILE, 'utf-8');
    const envelope = JSON.parse(onDiskRaw);

    assert.equal(envelope.cipher, 'aes-256-gcm');
    assert.equal(typeof envelope.iv, 'string');
    assert.equal(typeof envelope.authTag, 'string');
    assert.equal(typeof envelope.ciphertext, 'string');
    // Ensure raw key is NOT plaintext on disk
    assert.equal(onDiskRaw.includes(testKey), false);

    // 2. Status check never exposes raw key
    const status = testStore.getNvidiaStatus();
    assert.equal(status.isConfigured, true);
    assert.equal(status.status, 'configured');
    assert.equal(status.maskedKey, maskApiKey(testKey));
    assert.equal((status as any).rawKeySecret, undefined);
    assert.equal((status as any).nvidiaApiKey, undefined);
  });

  it('refuses silent overwrite of an active configured key without explicit confirmation', () => {
    const testStore = new CredentialsStore();
    const activeKey = 'nvapi-first-valid-key-1111222233334444';
    testStore.saveNvidiaApiKey(activeKey, true);

    // Attempt overwrite without confirmOverwrite
    const overwriteAttempt = testStore.saveNvidiaApiKey('nvapi-new-key-attempt-9999888877776666', false);

    assert.equal(overwriteAttempt.success, false);
    assert.equal(overwriteAttempt.conflict, true);
    assert.equal(overwriteAttempt.message.includes('already configured'), true);

    // Verify original key remains active
    assert.equal(testStore.getRawNvidiaApiKey(), activeKey);

    // Now overwrite with explicit confirmation
    const confirmedOverwrite = testStore.saveNvidiaApiKey('nvapi-new-key-attempt-9999888877776666', true);
    assert.equal(confirmedOverwrite.success, true);
    assert.equal(testStore.getRawNvidiaApiKey(), 'nvapi-new-key-attempt-9999888877776666');
  });

  it('persists encrypted key across backend restarts (simulated fresh process instance)', () => {
    const testKey = 'nvapi-persistent-restart-key-abcdef123456';
    const store1 = new CredentialsStore();
    store1.saveNvidiaApiKey(testKey, true);

    // Instantiate a new independent store instance reading from disk
    const store2 = new CredentialsStore();
    assert.equal(store2.isNvidiaConfigured(), true);
    assert.equal(store2.getRawNvidiaApiKey(), testKey);
    assert.equal(store2.getNvidiaStatus().maskedKey, maskApiKey(testKey));
  });

  it('safely removes API key from memory and encrypted disk storage', () => {
    const testStore = new CredentialsStore();
    testStore.saveNvidiaApiKey('nvapi-key-to-delete-998877665544', true);
    assert.equal(testStore.isNvidiaConfigured(), true);

    const removeRes = testStore.removeNvidiaApiKey();
    assert.equal(removeRes.success, true);
    assert.equal(testStore.isNvidiaConfigured(), false);
    assert.equal(testStore.getRawNvidiaApiKey(), undefined);

    const status = testStore.getNvidiaStatus();
    assert.equal(status.isConfigured, false);
    assert.equal(status.status, 'unconfigured');
    assert.equal(status.maskedKey, undefined);

    // Fresh store instance verifies disk persistence of removal
    const freshStore = new CredentialsStore();
    assert.equal(freshStore.isNvidiaConfigured(), false);
  });

  it('safely rotates the master encryption key across stored credentials', () => {
    const testStore = new CredentialsStore();
    const testKey = 'nvapi-rotation-target-key-0123456789abcdef';
    testStore.saveNvidiaApiKey(testKey, true);

    const newSecret = 'my-new-ultra-secure-storage-master-key-2026';
    const rotateRes = testStore.rotateMasterKey(newSecret);
    assert.equal(rotateRes.success, true);

    // Verify file is still decryptable and contains the target key
    const reloadedStore = new CredentialsStore();
    assert.equal(reloadedStore.getRawNvidiaApiKey(), testKey);
  });

  it('stores and isolates three independent encrypted NVIDIA keys for lightning, contentSafety, and safetyGuard8b', () => {
    const testStore = new CredentialsStore();
    const lightningKey = 'nvapi-lightning-test-key-111111111111';
    const contentSafetyKey = 'nvapi-contentsafety-test-key-222222222222';
    const safetyGuardKey = 'nvapi-safetyguard-test-key-333333333333';

    // Save all three keys independently
    const res1 = testStore.saveNvidiaModelApiKey('lightning', lightningKey, true);
    const res2 = testStore.saveNvidiaModelApiKey('contentSafety', contentSafetyKey, true);
    const res3 = testStore.saveNvidiaModelApiKey('safetyGuard8b', safetyGuardKey, true);

    assert.equal(res1.success, true);
    assert.equal(res2.success, true);
    assert.equal(res3.success, true);

    // Verify independent resolution
    assert.equal(testStore.getNvidiaLightningKey(), lightningKey);
    assert.equal(testStore.getNvidiaContentSafetyKey(), contentSafetyKey);
    assert.equal(testStore.getNvidiaSafetyGuardKey(), safetyGuardKey);

    // Verify status returns all three models configured independently
    const status = testStore.getNvidiaStatus();
    assert.equal(status.status, 'configured');
    assert.equal(status.models.lightning.isConfigured, true);
    assert.equal(status.models.lightning.maskedKey, maskApiKey(lightningKey));
    assert.equal(status.models.contentSafety.isConfigured, true);
    assert.equal(status.models.contentSafety.maskedKey, maskApiKey(contentSafetyKey));
    assert.equal(status.models.safetyGuard8b.isConfigured, true);
    assert.equal(status.models.safetyGuard8b.maskedKey, maskApiKey(safetyGuardKey));
  });

  it('ensures modifying one model key does not mutate or overwrite the other two keys', () => {
    const testStore = new CredentialsStore();
    const initialLightning = 'nvapi-lightning-original-aaaa';
    const initialSafety = 'nvapi-safety-original-bbbb';
    const initialGuard = 'nvapi-guard-original-cccc';

    testStore.saveNvidiaModelApiKey('lightning', initialLightning, true);
    testStore.saveNvidiaModelApiKey('contentSafety', initialSafety, true);
    testStore.saveNvidiaModelApiKey('safetyGuard8b', initialGuard, true);

    // Mutate only contentSafety key
    const updatedSafety = 'nvapi-safety-mutated-9999';
    testStore.saveNvidiaModelApiKey('contentSafety', updatedSafety, true);

    // Verify lightning and guard keys remained completely untouched
    assert.equal(testStore.getNvidiaLightningKey(), initialLightning);
    assert.equal(testStore.getNvidiaSafetyGuardKey(), initialGuard);
    assert.equal(testStore.getNvidiaContentSafetyKey(), updatedSafety);
  });

  it('correctly routes keys to upstream adapters and safety classifiers', () => {
    const lightningKey = 'nvapi-lightning-routing-key-1111';
    const contentSafetyKey = 'nvapi-contentsafety-routing-key-2222';
    const safetyGuardKey = 'nvapi-safetyguard-routing-key-3333';

    credentialsStore.saveNvidiaModelApiKey('lightning', lightningKey, true);
    credentialsStore.saveNvidiaModelApiKey('contentSafety', contentSafetyKey, true);
    credentialsStore.saveNvidiaModelApiKey('safetyGuard8b', safetyGuardKey, true);

    const lightningAdapter = new NvidiaLightningAdapter();

    // Adapter should resolve to dedicated lightning key
    assert.equal((lightningAdapter as any).getApiKey(), lightningKey);

    // Nemotron classifier should resolve contentSafety and safetyGuard8b to their respective keys
    assert.equal(nemotronClassifier.getContentSafetyApiKey(), contentSafetyKey);
    assert.equal(nemotronClassifier.getSafetyGuardApiKey(), safetyGuardKey);
    assert.equal(nemotronClassifier.getApiKey('nvidia/nemotron-3.5-content-safety'), contentSafetyKey);
    assert.equal(nemotronClassifier.getApiKey('nvidia/llama-3.1-nemotron-safety-guard-8b-v3'), safetyGuardKey);
  });

  it('falls back to shared key when a model lacks a dedicated key', () => {
    const testStore = new CredentialsStore();
    // Clear dedicated keys, set shared key
    testStore.removeNvidiaModelApiKey('lightning');
    testStore.removeNvidiaModelApiKey('contentSafety');
    testStore.removeNvidiaModelApiKey('safetyGuard8b');

    const sharedKey = 'nvapi-shared-fallback-key-5555';
    testStore.saveNvidiaModelApiKey('shared', sharedKey, true);

    // All models should fall back to the shared key
    assert.equal(testStore.getNvidiaLightningKey(), sharedKey);
    assert.equal(testStore.getNvidiaContentSafetyKey(), sharedKey);
    assert.equal(testStore.getNvidiaSafetyGuardKey(), sharedKey);

    // Check status reports source as shared_fallback
    const status = testStore.getNvidiaStatus();
    assert.equal(status.models.lightning.source, 'shared_fallback');
    assert.equal(status.models.contentSafety.source, 'shared_fallback');
    assert.equal(status.models.safetyGuard8b.source, 'shared_fallback');
  });

  it('enforces overwrite protection independently per model target', () => {
    const testStore = new CredentialsStore();
    testStore.saveNvidiaModelApiKey('lightning', 'nvapi-lightning-lock-1', true);

    // Attempting overwrite without confirmOverwrite should conflict
    const overwriteConflict = testStore.saveNvidiaModelApiKey('lightning', 'nvapi-lightning-lock-2', false);
    assert.equal(overwriteConflict.success, false);
    assert.equal(overwriteConflict.conflict, true);
    assert.equal(overwriteConflict.modelTarget, 'lightning');

    // But saving a different model (contentSafety) without confirmOverwrite should succeed if it had no key
    testStore.removeNvidiaModelApiKey('contentSafety');
    const newTargetSave = testStore.saveNvidiaModelApiKey('contentSafety', 'nvapi-safety-fresh-key', false);
    assert.equal(newTargetSave.success, true);
  });

  it('removes a model key independently leaving other models intact', () => {
    const testStore = new CredentialsStore();
    testStore.removeNvidiaModelApiKey('shared'); // ensure no shared fallback
    testStore.saveNvidiaModelApiKey('lightning', 'nvapi-lightning-keep', true);
    testStore.saveNvidiaModelApiKey('contentSafety', 'nvapi-safety-to-delete', true);
    testStore.saveNvidiaModelApiKey('safetyGuard8b', 'nvapi-guard-keep', true);

    // Remove only contentSafety
    testStore.removeNvidiaModelApiKey('contentSafety');

    assert.equal(testStore.isNvidiaModelConfigured('lightning'), true);
    assert.equal(testStore.isNvidiaModelConfigured('safetyGuard8b'), true);
    assert.equal(testStore.getModelStatus('contentSafety').isConfigured, false);
    assert.equal(testStore.getNvidiaContentSafetyKey(), undefined);
  });
});

describe('Phase 3: Rate Limiting Enforcement & Polling Exemption', () => {
  it('enforces sliding window rate limit and returns 429 headers when exceeded', () => {
    const limiter = new SlidingWindowRateLimiter(60000, 3);
    const clientKey = 'test-client-ip-1';

    // First 3 requests should be allowed
    const r1 = limiter.check(clientKey);
    const r2 = limiter.check(clientKey);
    const r3 = limiter.check(clientKey);

    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 2);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 1);
    assert.equal(r3.allowed, true);
    assert.equal(r3.remaining, 0);

    // 4th request must be blocked
    const r4 = limiter.check(clientKey);
    assert.equal(r4.allowed, false);
    assert.equal(r4.remaining, 0);
    assert.equal(r4.resetMs > 0, true);
  });

  it('maintains distinct limits for gateway completions (60), auth (10), management (30), uploads (15)', () => {
    assert.equal(gatewayChatLimiter.getMaxRequests(), 60);
    assert.equal(authAttemptsLimiter.getMaxRequests(), 10);
    assert.equal(managementLimiter.getMaxRequests(), 30);
    assert.equal(fileUploadLimiter.getMaxRequests(), 15);
  });

  it('isolates rate limit windows across distinct clients', () => {
    const limiter = new SlidingWindowRateLimiter(60000, 2);
    limiter.check('client-A');
    limiter.check('client-A');
    const blockedA = limiter.check('client-A');

    assert.equal(blockedA.allowed, false);

    // client-B should still have quota
    const checkB = limiter.check('client-B');
    assert.equal(checkB.allowed, true);
    assert.equal(checkB.remaining, 1);
  });
});
