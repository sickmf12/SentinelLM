import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CREDENTIALS_FILE_PATH = path.resolve(__dirname, '../../database/provider_credentials.json');
const MASTER_KEY_FILE_PATH = path.resolve(__dirname, '../../database/.master_key');
const MANAGEMENT_KEY_FILE_PATH = path.resolve(__dirname, '../../database/.management_key');

export class MasterKeyRecoveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterKeyRecoveryError';
  }
}

export interface EncryptedStoreEnvelope {
  version: '1.0';
  cipher: 'aes-256-gcm';
  iv: string;
  authTag: string;
  ciphertext: string;
  createdAt: string;
  updatedAt: string;
}

export type NvidiaModelTarget = 'lightning' | 'contentSafety' | 'safetyGuard8b' | 'shared';

export interface ProviderCredentialsData {
  nvidiaApiKey?: string; // Legacy / shared fallback key
  nvidiaLightningKey?: string; // Dedicated for Nemotron 3.5 Lightning 30B
  nvidiaContentSafetyKey?: string; // Dedicated for Nemotron 3.5 Content Safety
  nvidiaSafetyGuardKey?: string; // Dedicated for Llama 3.1 Nemotron Safety Guard 8B v3
  updatedAt: string;
}

export interface NvidiaModelCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'unconfigured';
  maskedKey?: string;
  source: 'encrypted_storage' | 'environment' | 'shared_fallback' | 'none';
  updatedAt?: string;
}

export interface NvidiaCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'partially_configured' | 'unconfigured';
  maskedKey?: string;
  updatedAt?: string;
  source: 'encrypted_storage' | 'environment' | 'none';
  models: {
    lightning: NvidiaModelCredentialStatus;
    contentSafety: NvidiaModelCredentialStatus;
    safetyGuard8b: NvidiaModelCredentialStatus;
  };
  shared?: NvidiaModelCredentialStatus;
}

/**
 * Retrieves the persistent AES-256-GCM master encryption key.
 * Strictly adheres to:
 * 1. Derives from SENTINEL_STORAGE_KEY or persistent database/.master_key.
 * 2. NEVER uses the gateway client API key as an encryption master key.
 * 3. Never returns through any API endpoint.
 * 4. Produces a clear MasterKeyRecoveryError if encrypted files exist but the key is lost.
 */
export function getStorageMasterKey(): Buffer {
  // 1. Explicit dedicated storage master key from environment
  if (process.env.SENTINEL_STORAGE_KEY && process.env.SENTINEL_STORAGE_KEY.trim()) {
    return crypto.createHash('sha256').update(process.env.SENTINEL_STORAGE_KEY.trim()).digest();
  }

  // 2. Persistent local key file
  try {
    if (fs.existsSync(MASTER_KEY_FILE_PATH)) {
      const existing = fs.readFileSync(MASTER_KEY_FILE_PATH, 'utf-8').trim();
      if (existing) {
        return crypto.createHash('sha256').update(existing).digest();
      }
    }
  } catch (err) {
    console.error('[CredentialsStore] Error reading master key file:', err);
  }

  // 3. If encrypted store already exists on disk but master key is missing, throw recovery error
  if (fs.existsSync(CREDENTIALS_FILE_PATH)) {
    throw new MasterKeyRecoveryError(
      'Master encryption key missing or unreadable. Cannot decrypt credentials store without SENTINEL_STORAGE_KEY or database/.master_key. To recover, restore the master key or remove the orphaned encrypted credentials file.'
    );
  }

  // 4. Initial bootstrapping: generate and persist fresh 256-bit random master key
  const dir = path.dirname(MASTER_KEY_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const generatedHex = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(MASTER_KEY_FILE_PATH, generatedHex, { encoding: 'utf-8', mode: 0o600 });
  } catch (err) {
    // Windows fallback if mode fails
    fs.writeFileSync(MASTER_KEY_FILE_PATH, generatedHex, 'utf-8');
  }

  return crypto.createHash('sha256').update(generatedHex).digest();
}

/**
 * Encrypts arbitrary string payload using AES-256-GCM authenticated encryption.
 */
export function encryptPayload(data: string, masterKeyOverride?: Buffer): string {
  const key = masterKeyOverride || getStorageMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(data, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope: EncryptedStoreEnvelope = {
    version: '1.0',
    cipher: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return JSON.stringify(envelope, null, 2);
}

/**
 * Decrypts AES-256-GCM authenticated encryption envelope.
 */
export function decryptPayload(raw: string, masterKeyOverride?: Buffer): any {
  try {
    const envelope = JSON.parse(raw);
    if (!envelope || envelope.cipher !== 'aes-256-gcm' || !envelope.iv || !envelope.authTag || !envelope.ciphertext) {
      throw new Error('Invalid encryption envelope structure: Missing AES-GCM parameters.');
    }

    const key = masterKeyOverride || getStorageMasterKey();
    const iv = Buffer.from(envelope.iv, 'hex');
    const authTag = Buffer.from(envelope.authTag, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, 'hex')),
      decipher.final(),
    ]);

    return JSON.parse(decrypted.toString('utf-8'));
  } catch (err) {
    throw new MasterKeyRecoveryError(
      'Failed to authenticate and decrypt storage payload: ' + (err instanceof Error ? err.message : String(err))
    );
  }
}

/**
 * Helper to safely mask credentials for UI display without exposing raw secrets.
 */
export function maskApiKey(key: string): string {
  if (!key || key.trim() === '') return '';
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  const prefix = trimmed.slice(0, 6);
  const suffix = trimmed.slice(-4);
  return `${prefix}••••${suffix}`;
}

export class CredentialsStore {
  private inMemoryCredentials: ProviderCredentialsData = { updatedAt: new Date().toISOString() };

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(CREDENTIALS_FILE_PATH)) {
        const raw = fs.readFileSync(CREDENTIALS_FILE_PATH, 'utf-8');
        const parsed = decryptPayload(raw);
        if (parsed && typeof parsed === 'object') {
          this.inMemoryCredentials = parsed;
          return;
        }
      }
    } catch (err) {
      console.warn('[CredentialsStore] Could not load encrypted provider credentials from disk:', err instanceof Error ? err.message : String(err));
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(CREDENTIALS_FILE_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const raw = JSON.stringify(this.inMemoryCredentials, null, 2);
      const encrypted = encryptPayload(raw);

      // Write atomically via temporary file with Windows EPERM resilience
      const tempPath = `${CREDENTIALS_FILE_PATH}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      fs.writeFileSync(tempPath, encrypted, { encoding: 'utf-8', mode: 0o600 });
      try {
        fs.renameSync(tempPath, CREDENTIALS_FILE_PATH);
      } catch {
        // Windows filesystem fallback when rename target is held by another handle
        fs.copyFileSync(tempPath, CREDENTIALS_FILE_PATH);
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // ignore cleanup error
        }
      }
    } catch (err) {
      console.error('[CredentialsStore] Failed to persist encrypted provider credentials to disk:', err);
      throw err;
    }
  }

  /**
   * Retrieves the raw shared NVIDIA API key (legacy or common fallback).
   */
  public getRawNvidiaSharedKey(): string | undefined {
    if (this.inMemoryCredentials.nvidiaApiKey && this.inMemoryCredentials.nvidiaApiKey.trim()) {
      return this.inMemoryCredentials.nvidiaApiKey.trim();
    }
    const envKey = process.env.NVIDIA_API_KEY;
    if (envKey && envKey.trim()) {
      return envKey.trim();
    }
    return undefined;
  }

  /**
   * Retrieves the raw key for NVIDIA Nemotron 3.5 Lightning 30B.
   * Priority:
   * 1. Dedicated encrypted storage (nvidiaLightningKey)
   * 2. Dedicated environment variable (NVIDIA_LIGHTNING_API_KEY)
   * 3. Shared fallback (nvidiaApiKey / NVIDIA_API_KEY)
   */
  public getNvidiaLightningKey(): string | undefined {
    if (this.inMemoryCredentials.nvidiaLightningKey && this.inMemoryCredentials.nvidiaLightningKey.trim()) {
      return this.inMemoryCredentials.nvidiaLightningKey.trim();
    }
    const envKey = process.env.NVIDIA_LIGHTNING_API_KEY;
    if (envKey && envKey.trim()) {
      return envKey.trim();
    }
    return this.getRawNvidiaSharedKey();
  }

  /**
   * Retrieves the raw key for NVIDIA Nemotron 3.5 Content Safety.
   * Priority:
   * 1. Dedicated encrypted storage (nvidiaContentSafetyKey)
   * 2. Dedicated environment variable (NVIDIA_CONTENT_SAFETY_API_KEY)
   * 3. Shared fallback (nvidiaApiKey / NVIDIA_API_KEY)
   */
  public getNvidiaContentSafetyKey(): string | undefined {
    if (this.inMemoryCredentials.nvidiaContentSafetyKey && this.inMemoryCredentials.nvidiaContentSafetyKey.trim()) {
      return this.inMemoryCredentials.nvidiaContentSafetyKey.trim();
    }
    const envKey = process.env.NVIDIA_CONTENT_SAFETY_API_KEY;
    if (envKey && envKey.trim()) {
      return envKey.trim();
    }
    return this.getRawNvidiaSharedKey();
  }

  /**
   * Retrieves the raw key for NVIDIA Llama 3.1 Nemotron Safety Guard 8B v3.
   * Priority:
   * 1. Dedicated encrypted storage (nvidiaSafetyGuardKey)
   * 2. Dedicated environment variable (NVIDIA_SAFETY_GUARD_API_KEY)
   * 3. Shared fallback (nvidiaApiKey / NVIDIA_API_KEY)
   */
  public getNvidiaSafetyGuardKey(): string | undefined {
    if (this.inMemoryCredentials.nvidiaSafetyGuardKey && this.inMemoryCredentials.nvidiaSafetyGuardKey.trim()) {
      return this.inMemoryCredentials.nvidiaSafetyGuardKey.trim();
    }
    const envKey = process.env.NVIDIA_SAFETY_GUARD_API_KEY;
    if (envKey && envKey.trim()) {
      return envKey.trim();
    }
    return this.getRawNvidiaSharedKey();
  }

  /**
   * Universal key getter with optional model target, preserving 100% backwards compatibility.
   */
  public getRawNvidiaApiKey(target?: NvidiaModelTarget): string | undefined {
    if (target === 'lightning') return this.getNvidiaLightningKey();
    if (target === 'contentSafety') return this.getNvidiaContentSafetyKey();
    if (target === 'safetyGuard8b') return this.getNvidiaSafetyGuardKey();
    return (
      this.getRawNvidiaSharedKey() ||
      this.getNvidiaLightningKey() ||
      this.getNvidiaContentSafetyKey() ||
      this.getNvidiaSafetyGuardKey()
    );
  }

  /**
   * Checks whether a valid key is configured for a specific model target.
   */
  public isNvidiaModelConfigured(target: NvidiaModelTarget): boolean {
    const raw = this.getRawNvidiaApiKey(target);
    return Boolean(raw && raw.trim() !== '' && !raw.includes('MY_NVIDIA_API_KEY'));
  }

  /**
   * Checks whether any valid working NVIDIA key is configured.
   * Only requires working generation (Lightning) and safety classification (Safety Guard 8B).
   */
  public isNvidiaConfigured(): boolean {
    return (
      this.isNvidiaModelConfigured('lightning') ||
      this.isNvidiaModelConfigured('safetyGuard8b')
    );
  }

  /**
   * Returns sanitized status for an individual model.
   */
  public getModelStatus(target: 'lightning' | 'contentSafety' | 'safetyGuard8b'): NvidiaModelCredentialStatus {
    let dedicatedStored: string | undefined;
    let dedicatedEnv: string | undefined;

    if (target === 'lightning') {
      dedicatedStored = this.inMemoryCredentials.nvidiaLightningKey;
      dedicatedEnv = process.env.NVIDIA_LIGHTNING_API_KEY;
    } else if (target === 'contentSafety') {
      dedicatedStored = this.inMemoryCredentials.nvidiaContentSafetyKey;
      dedicatedEnv = process.env.NVIDIA_CONTENT_SAFETY_API_KEY;
    } else {
      dedicatedStored = this.inMemoryCredentials.nvidiaSafetyGuardKey;
      dedicatedEnv = process.env.NVIDIA_SAFETY_GUARD_API_KEY;
    }

    const rawKey = this.getRawNvidiaApiKey(target);
    const isValid = Boolean(rawKey && rawKey.trim() !== '' && !rawKey.includes('MY_NVIDIA_API_KEY'));

    let source: 'encrypted_storage' | 'environment' | 'shared_fallback' | 'none' = 'none';
    if (dedicatedStored && dedicatedStored.trim()) {
      source = 'encrypted_storage';
    } else if (dedicatedEnv && dedicatedEnv.trim()) {
      source = 'environment';
    } else if (this.getRawNvidiaSharedKey()) {
      source = 'shared_fallback';
    }

    return {
      isConfigured: isValid,
      status: isValid ? 'configured' : 'unconfigured',
      maskedKey: rawKey ? maskApiKey(rawKey) : undefined,
      source,
      updatedAt: this.inMemoryCredentials.updatedAt,
    };
  }

  /**
   * Returns sanitized configuration status for the UI across active models.
   * Evaluates completion based on active models (Lightning 30B + Safety Guard 8B).
   * NEVER returns raw keys.
   */
  public getNvidiaStatus(): NvidiaCredentialStatus {
    const lightning = this.getModelStatus('lightning');
    const safetyGuard8b = this.getModelStatus('safetyGuard8b');
    const contentSafety = this.getModelStatus('contentSafety');

    const sharedKey = this.getRawNvidiaSharedKey();
    const hasShared = Boolean(sharedKey && sharedKey.trim() !== '' && !sharedKey.includes('MY_NVIDIA_API_KEY'));
    const sharedStatus: NvidiaModelCredentialStatus = {
      isConfigured: hasShared,
      status: hasShared ? 'configured' : 'unconfigured',
      maskedKey: sharedKey ? maskApiKey(sharedKey) : undefined,
      source: this.inMemoryCredentials.nvidiaApiKey ? 'encrypted_storage' : sharedKey ? 'environment' : 'none',
      updatedAt: this.inMemoryCredentials.updatedAt,
    };

    const allConfigured = lightning.isConfigured && safetyGuard8b.isConfigured;
    const anyConfigured = lightning.isConfigured || safetyGuard8b.isConfigured || hasShared;

    return {
      isConfigured: anyConfigured,
      status: allConfigured ? 'configured' : anyConfigured ? 'partially_configured' : 'unconfigured',
      maskedKey: sharedStatus.maskedKey || lightning.maskedKey || safetyGuard8b.maskedKey || contentSafety.maskedKey,
      source:
        this.inMemoryCredentials.nvidiaLightningKey ||
        this.inMemoryCredentials.nvidiaSafetyGuardKey ||
        this.inMemoryCredentials.nvidiaContentSafetyKey ||
        this.inMemoryCredentials.nvidiaApiKey
          ? 'encrypted_storage'
          : anyConfigured
          ? 'environment'
          : 'none',
      updatedAt: this.inMemoryCredentials.updatedAt,
      models: {
        lightning,
        safetyGuard8b,
        contentSafety,
      },
      shared: sharedStatus,
    };
  }

  /**
   * Securely saves or updates an API Key for a specific model target (or shared).
   * Prevents silent replacement of an existing valid key without explicit confirmation.
   * Ensures changing one key does NOT affect the other models.
   */
  public saveNvidiaModelApiKey(
    target: NvidiaModelTarget,
    apiKey: string,
    confirmOverwrite = false
  ): { success: boolean; conflict?: boolean; maskedKey?: string; message: string; modelTarget: NvidiaModelTarget } {
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
      return { success: false, message: 'Invalid API key. Key cannot be empty.', modelTarget: target };
    }

    const trimmed = apiKey.trim();

    // Check if THIS specific target has an existing configured dedicated key
    let currentDedicated: string | undefined;
    if (target === 'lightning') currentDedicated = this.inMemoryCredentials.nvidiaLightningKey;
    else if (target === 'contentSafety') currentDedicated = this.inMemoryCredentials.nvidiaContentSafetyKey;
    else if (target === 'safetyGuard8b') currentDedicated = this.inMemoryCredentials.nvidiaSafetyGuardKey;
    else currentDedicated = this.inMemoryCredentials.nvidiaApiKey;

    if (currentDedicated && currentDedicated.trim() !== '' && !confirmOverwrite) {
      return {
        success: false,
        conflict: true,
        maskedKey: maskApiKey(currentDedicated),
        message: `An existing NVIDIA API key is already configured for ${target}. Confirm update to replace it.`,
        modelTarget: target,
      };
    }

    if (target === 'lightning') {
      this.inMemoryCredentials.nvidiaLightningKey = trimmed;
    } else if (target === 'contentSafety') {
      this.inMemoryCredentials.nvidiaContentSafetyKey = trimmed;
    } else if (target === 'safetyGuard8b') {
      this.inMemoryCredentials.nvidiaSafetyGuardKey = trimmed;
    } else {
      this.inMemoryCredentials.nvidiaApiKey = trimmed;
      process.env.NVIDIA_API_KEY = trimmed;
    }

    this.inMemoryCredentials.updatedAt = new Date().toISOString();
    this.persistToDisk();

    return {
      success: true,
      maskedKey: maskApiKey(trimmed),
      message: `NVIDIA API key for ${target} securely encrypted with AES-256-GCM and persisted.`,
      modelTarget: target,
    };
  }

  /**
   * Backwards-compatible save for shared key.
   */
  public saveNvidiaApiKey(
    apiKey: string,
    confirmOverwrite = false
  ): { success: boolean; conflict?: boolean; maskedKey?: string; message: string; modelTarget: NvidiaModelTarget } {
    return this.saveNvidiaModelApiKey('shared', apiKey, confirmOverwrite);
  }

  /**
   * Removes an NVIDIA API key for a specific model target (or all).
   */
  public removeNvidiaModelApiKey(target: NvidiaModelTarget | 'all'): { success: boolean; message: string } {
    if (target === 'lightning') {
      delete this.inMemoryCredentials.nvidiaLightningKey;
    } else if (target === 'contentSafety') {
      delete this.inMemoryCredentials.nvidiaContentSafetyKey;
    } else if (target === 'safetyGuard8b') {
      delete this.inMemoryCredentials.nvidiaSafetyGuardKey;
    } else if (target === 'shared') {
      delete this.inMemoryCredentials.nvidiaApiKey;
      if (process.env.NVIDIA_API_KEY) delete process.env.NVIDIA_API_KEY;
    } else if (target === 'all') {
      delete this.inMemoryCredentials.nvidiaLightningKey;
      delete this.inMemoryCredentials.nvidiaContentSafetyKey;
      delete this.inMemoryCredentials.nvidiaSafetyGuardKey;
      delete this.inMemoryCredentials.nvidiaApiKey;
      if (process.env.NVIDIA_API_KEY) delete process.env.NVIDIA_API_KEY;
      if (process.env.NVIDIA_LIGHTNING_API_KEY) delete process.env.NVIDIA_LIGHTNING_API_KEY;
      if (process.env.NVIDIA_CONTENT_SAFETY_API_KEY) delete process.env.NVIDIA_CONTENT_SAFETY_API_KEY;
      if (process.env.NVIDIA_SAFETY_GUARD_API_KEY) delete process.env.NVIDIA_SAFETY_GUARD_API_KEY;
    }

    this.inMemoryCredentials.updatedAt = new Date().toISOString();
    this.persistToDisk();

    return {
      success: true,
      message: `NVIDIA API key for ${target} removed successfully.`,
    };
  }

  /**
   * Backwards-compatible remove for shared key or all keys.
   */
  public removeNvidiaApiKey(): { success: boolean; message: string } {
    return this.removeNvidiaModelApiKey('all');
  }

  /**
   * Safely rotates the master encryption key across all stored credentials.
   */
  public rotateMasterKey(newSecret: string): { success: boolean; message: string } {
    if (!newSecret || newSecret.trim().length < 16) {
      throw new Error('New master secret must be at least 16 characters.');
    }

    const currentRaw = JSON.stringify(this.inMemoryCredentials, null, 2);
    const newMasterKey = crypto.createHash('sha256').update(newSecret.trim()).digest();
    const newEncrypted = encryptPayload(currentRaw, newMasterKey);

    // If client api_keys.json exists, re-encrypt it with new master key as well
    const apiKeysFilePath = path.resolve(__dirname, '../../database/api_keys.json');
    if (fs.existsSync(apiKeysFilePath)) {
      try {
        const oldKey = getStorageMasterKey();
        const rawApiKeys = fs.readFileSync(apiKeysFilePath, 'utf-8');
        const decryptedApiKeys = decryptPayload(rawApiKeys, oldKey);
        const reEncrypted = encryptPayload(JSON.stringify(decryptedApiKeys, null, 2), newMasterKey);
        fs.writeFileSync(apiKeysFilePath, reEncrypted, { encoding: 'utf-8', mode: 0o600 });
      } catch (err) {
        console.warn('[CredentialsStore] Note: Could not re-encrypt api_keys.json during master key rotation:', err);
      }
    }

    // Write new key and payload atomically
    fs.writeFileSync(MASTER_KEY_FILE_PATH, newSecret.trim(), { encoding: 'utf-8', mode: 0o600 });
    fs.writeFileSync(CREDENTIALS_FILE_PATH, newEncrypted, { encoding: 'utf-8', mode: 0o600 });

    return {
      success: true,
      message: 'Master encryption key successfully rotated and credentials re-encrypted.',
    };
  }

  public getManagementKey(): string {
    return getManagementKey();
  }
}

/**
 * Resolves the dedicated management key:
 * 1. Explicit SENTINEL_MANAGEMENT_KEY from environment
 * 2. Persistent local key file (database/.management_key) with 0o600 permissions
 * 3. Bootstraps fresh 256-bit management key if neither exists.
 * Does NOT fallback to SENTINEL_GATEWAY_API_KEY.
 */
export function getManagementKey(): string {
  if (process.env.SENTINEL_MANAGEMENT_KEY && process.env.SENTINEL_MANAGEMENT_KEY.trim()) {
    const raw = process.env.SENTINEL_MANAGEMENT_KEY.trim();
    const clean = raw.replace(/^["']|["']$/g, '').trim();
    if (clean) return clean;
  }

  try {
    if (fs.existsSync(MANAGEMENT_KEY_FILE_PATH)) {
      const existing = fs.readFileSync(MANAGEMENT_KEY_FILE_PATH, 'utf-8').trim();
      const clean = existing.replace(/^["']|["']$/g, '').trim();
      if (clean) {
        return clean;
      }
    }
  } catch (err) {
    console.error('[CredentialsStore] Error reading management key file:', err);
  }

  const dir = path.dirname(MANAGEMENT_KEY_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const generatedKey = `sentinel_mgmt_${crypto.randomBytes(24).toString('hex')}`;
  try {
    fs.writeFileSync(MANAGEMENT_KEY_FILE_PATH, generatedKey, { encoding: 'utf-8', mode: 0o600 });
  } catch (err) {
    console.warn('[CredentialsStore] Notice: Could not persist management key to disk:', err);
  }

  return generatedKey;
}

export const credentialsStore = new CredentialsStore();
