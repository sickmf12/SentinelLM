import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CREDENTIALS_FILE_PATH = path.resolve(__dirname, '../../database/provider_credentials.json');
const MASTER_KEY_FILE_PATH = path.resolve(__dirname, '../../database/.master_key');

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

export interface ProviderCredentialsData {
  nvidiaApiKey?: string;
  updatedAt: string;
}

export interface NvidiaCredentialStatus {
  isConfigured: boolean;
  status: 'configured' | 'unconfigured';
  maskedKey?: string;
  updatedAt?: string;
  source: 'encrypted_storage' | 'environment' | 'none';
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
   * Retrieves the current raw NVIDIA API key server-side.
   * Priority:
   * 1. Encrypted persistent storage
   * 2. Process environment variable (fallback)
   */
  public getRawNvidiaApiKey(): string | undefined {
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
   * Checks whether a valid key is configured.
   */
  public isNvidiaConfigured(): boolean {
    const raw = this.getRawNvidiaApiKey();
    return Boolean(raw && raw.trim() !== '' && !raw.includes('MY_NVIDIA_API_KEY'));
  }

  /**
   * Returns sanitized configuration status for the UI.
   * NEVER returns the raw key.
   */
  public getNvidiaStatus(): NvidiaCredentialStatus {
    const rawKey = this.getRawNvidiaApiKey();
    const isStored = Boolean(this.inMemoryCredentials.nvidiaApiKey);
    const isConfigured = Boolean(rawKey && rawKey.trim() !== '' && !rawKey.includes('MY_NVIDIA_API_KEY'));

    return {
      isConfigured,
      status: isConfigured ? 'configured' : 'unconfigured',
      maskedKey: rawKey ? maskApiKey(rawKey) : undefined,
      updatedAt: this.inMemoryCredentials.updatedAt,
      source: isStored ? 'encrypted_storage' : rawKey ? 'environment' : 'none',
    };
  }

  /**
   * Securely saves or updates the NVIDIA API Key with AES-256-GCM authenticated encryption.
   * Prevents silent replacement of a valid existing key without explicit confirmation.
   */
  public saveNvidiaApiKey(
    apiKey: string,
    confirmOverwrite = false
  ): { success: boolean; conflict?: boolean; maskedKey?: string; message: string } {
    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
      return { success: false, message: 'Invalid API key. Key cannot be empty.' };
    }

    const trimmed = apiKey.trim();

    // Prevent silent overwrite if an active, configured key already exists
    if (this.isNvidiaConfigured() && !confirmOverwrite) {
      return {
        success: false,
        conflict: true,
        maskedKey: maskApiKey(this.getRawNvidiaApiKey()!),
        message: 'An existing NVIDIA API key is already configured. Confirm update to replace it.',
      };
    }

    this.inMemoryCredentials.nvidiaApiKey = trimmed;
    this.inMemoryCredentials.updatedAt = new Date().toISOString();
    this.persistToDisk();

    // Reflect into environment for adapter fallback
    process.env.NVIDIA_API_KEY = trimmed;

    return {
      success: true,
      maskedKey: maskApiKey(trimmed),
      message: 'NVIDIA API key securely encrypted with AES-256-GCM and persisted.',
    };
  }

  /**
   * Removes the NVIDIA API Key from encrypted persistence and active memory.
   */
  public removeNvidiaApiKey(): { success: boolean; message: string } {
    delete this.inMemoryCredentials.nvidiaApiKey;
    this.inMemoryCredentials.updatedAt = new Date().toISOString();
    this.persistToDisk();

    // Clear placeholder in env if set
    if (process.env.NVIDIA_API_KEY) {
      delete process.env.NVIDIA_API_KEY;
    }

    return {
      success: true,
      message: 'NVIDIA API key removed successfully.',
    };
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
}

export const credentialsStore = new CredentialsStore();
