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
} from '../gateway/storage/credentialsStore.ts';
import {
  SlidingWindowRateLimiter,
  gatewayChatLimiter,
  authAttemptsLimiter,
  managementLimiter,
  fileUploadLimiter,
} from '../gateway/core/rateLimiter.ts';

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
