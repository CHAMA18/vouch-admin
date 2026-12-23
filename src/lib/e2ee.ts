import { api } from './api';

// End-to-end encryption for support chat in the admin console.
// Each admin browser generates non-extractable P-256 keys in IndexedDB. Private keys
// never leave this browser; the server stores public keys and encrypted envelopes.

export interface E2eeKeyDevice {
  userId: number;
  deviceId: string;
  label: string;
  ecdhPublicJwk: JsonWebKey;
  ecdsaPublicJwk: JsonWebKey;
  fingerprint: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
}

export interface E2eeEnvelopeKey {
  salt: string;
  iv: string;
  ct: string;
}

export interface E2eeSupportEnvelope {
  v: 1;
  alg: 'P256-ECDH-HKDF-SHA256-AES256GCM';
  scope: 'support';
  senderUserId: number;
  senderDeviceId: string;
  toUserIds: number[];
  epk: JsonWebKey;
  iv: string;
  ct: string;
  keys: Record<string, E2eeEnvelopeKey>;
  sigAlg: 'ECDSA-P256-SHA256';
  sig: string;
}

export interface E2eeIdentity {
  userId: number;
  deviceId: string;
  label: string;
  ecdhPrivateKey: CryptoKey;
  ecdsaPrivateKey: CryptoKey;
  ecdhPublicJwk: JsonWebKey;
  ecdsaPublicJwk: JsonWebKey;
  fingerprint: string;
}

interface StoredIdentity {
  userId: number;
  deviceId: string;
  label: string;
  ecdhPrivateKey: CryptoKey;
  ecdsaPrivateKey: CryptoKey;
  ecdhPublicJwk: JsonWebKey;
  ecdsaPublicJwk: JsonWebKey;
}

const DB_NAME = 'vouch-e2ee-v1';
const STORE = 'identity';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const ENVELOPE_ALG = 'P256-ECDH-HKDF-SHA256-AES256GCM' as const;
const cache = new Map<number, Promise<E2eeIdentity>>();
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser cannot store encryption keys. Use a modern browser with site storage enabled.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'userId' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Could not open secure key storage in this browser.'));
    });
  }
  return dbPromise;
}

async function readStored(userId: number): Promise<StoredIdentity | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(userId);
    request.onsuccess = () => resolve((request.result as StoredIdentity | undefined) || null);
    request.onerror = () => reject(new Error('Could not read the encryption key for this browser.'));
  });
}

async function writeStored(record: StoredIdentity): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Could not save the encryption key in this browser. Enable site data and try again.'));
    tx.onabort = () => reject(new Error('Could not save the encryption key in this browser. Enable site data and try again.'));
  });
}

function bufToB64(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function b64ToBuf(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function publicJwk(jwk: JsonWebKey): JsonWebKey {
  return { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
}

function subtleOrThrow(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('This browser does not support the encryption needed for secure chat. Open Vouch Admin in a modern browser over HTTPS.');
  }
  return crypto.subtle;
}

function deviceLabel(): string {
  const platform = typeof navigator !== 'undefined' ? (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '' : '';
  return `${platform || 'Browser'} device`.slice(0, 60);
}

async function createIdentity(userId: number): Promise<StoredIdentity> {
  const subtle = subtleOrThrow();
  const deviceId = crypto.randomUUID();
  const label = deviceLabel();

  const ecdhPair = (await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const ecdhPublicJwk = publicJwk(await subtle.exportKey('jwk', ecdhPair.publicKey));
  const ecdhPrivateRaw = await subtle.exportKey('jwk', ecdhPair.privateKey);
  const ecdhPrivateKey = await subtle.importKey('jwk', ecdhPrivateRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);

  const ecdsaPair = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const ecdsaPublicJwk = publicJwk(await subtle.exportKey('jwk', ecdsaPair.publicKey));
  const ecdsaPrivateRaw = await subtle.exportKey('jwk', ecdsaPair.privateKey);
  const ecdsaPrivateKey = await subtle.importKey('jwk', ecdsaPrivateRaw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);

  ecdhPrivateRaw.d = undefined;
  ecdsaPrivateRaw.d = undefined;

  const record: StoredIdentity = { userId, deviceId, label, ecdhPrivateKey, ecdsaPrivateKey, ecdhPublicJwk, ecdsaPublicJwk };
  await writeStored(record);
  return record;
}

async function registerDevice(record: StoredIdentity): Promise<E2eeIdentity> {
  const res = await api<{ key: E2eeKeyDevice }>('/api/e2ee/keys', {
    method: 'POST',
    body: {
      deviceId: record.deviceId,
      label: record.label,
      ecdhPublicJwk: record.ecdhPublicJwk,
      ecdsaPublicJwk: record.ecdsaPublicJwk,
    },
  });
  return { ...record, fingerprint: res.key.fingerprint };
}

// Load this admin browser's key pair, create it once if missing, and register the public half.
export function ensureIdentity(userId: number): Promise<E2eeIdentity> {
  const cached = cache.get(userId);
  if (cached) return cached;
  const promise = (async () => {
    const stored = (await readStored(userId)) || (await createIdentity(userId));
    return registerDevice(stored);
  })();
  cache.set(userId, promise);
  promise.catch(() => { cache.delete(userId); });
  return promise;
}

export async function fetchSupportKeyDirectory(conversationId?: number): Promise<E2eeKeyDevice[]> {
  const query = conversationId ? `?conversationId=${conversationId}` : '';
  const res = await api<{ keys: E2eeKeyDevice[] }>(`/api/e2ee/support-keys${query}`);
  return res.keys || [];
}

function wrapInfo(senderUserId: number, senderDeviceId: string, targetUserId: number, targetDeviceId: string): Uint8Array<ArrayBuffer> {
  return encoder.encode(`vouch-e2ee-v1-support-wrap|${senderUserId}|${senderDeviceId}|${targetUserId}|${targetDeviceId}`);
}

async function deriveWrapKey(sharedBits: ArrayBuffer, salt: BufferSource, info: BufferSource): Promise<CryptoKey> {
  const subtle = subtleOrThrow();
  const hkdf = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    hkdf,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function signingInput(envelope: Pick<E2eeSupportEnvelope, 'v' | 'alg' | 'scope' | 'senderUserId' | 'senderDeviceId' | 'toUserIds' | 'epk' | 'iv' | 'ct' | 'keys'>): string {
  const epk = envelope.epk || {};
  const keyParts = Object.keys(envelope.keys || {}).sort().map((keyId) => {
    const entry = envelope.keys[keyId];
    return `${keyId}:${entry?.salt}:${entry?.iv}:${entry?.ct}`;
  });
  return `vouch-e2ee-support-v1|${envelope.v}|${envelope.alg}|${envelope.scope}|${envelope.senderUserId}|${envelope.senderDeviceId}|${(envelope.toUserIds || []).join(',')}|${epk.kty}|${epk.crv}|${epk.x}|${epk.y}|${envelope.iv}|${envelope.ct}|${keyParts.join('|')}`;
}

export async function encryptSupportEnvelope({
  text, senderUserId, identity, devices, targetUserId,
}: {
  text: string;
  senderUserId: number;
  identity: E2eeIdentity;
  devices: E2eeKeyDevice[];
  targetUserId: number;
}): Promise<E2eeSupportEnvelope> {
  const subtle = subtleOrThrow();
  const active = devices.filter((device) => !device.revokedAt);
  if (!active.some((device) => Number(device.userId) === senderUserId && device.deviceId === identity.deviceId)) {
    throw new Error('This device key is not active. Refresh the page and try again.');
  }
  if (!active.some((device) => Number(device.userId) === Number(targetUserId))) {
    throw new Error('This user has not set up end-to-end encryption yet. Ask them to open the support chat to create their keys.');
  }

  const contentKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const contentKey = await subtle.importKey('raw', contentKeyBytes, { name: 'AES-GCM' }, false, ['encrypt']);
  const contentIv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv: contentIv }, contentKey, encoder.encode(text));

  const ephemeralPair = (await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const epk = publicJwk(await subtle.exportKey('jwk', ephemeralPair.publicKey));

  const keys: Record<string, E2eeEnvelopeKey> = {};
  const seen = new Set<string>();
  const toUserIds = new Set<number>();
  for (const device of active) {
    toUserIds.add(Number(device.userId));
    const keyId = `${device.userId}:${device.deviceId}`;
    if (seen.has(keyId)) continue;
    seen.add(keyId);
    const targetPublic = await subtle.importKey('jwk', device.ecdhPublicJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const shared = await subtle.deriveBits({ name: 'ECDH', public: targetPublic }, ephemeralPair.privateKey, 256);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const wrapKey = await deriveWrapKey(shared, salt, wrapInfo(senderUserId, identity.deviceId, Number(device.userId), device.deviceId));
    const wrapIv = crypto.getRandomValues(new Uint8Array(12));
    const wrapped = await subtle.encrypt({ name: 'AES-GCM', iv: wrapIv }, wrapKey, contentKeyBytes);
    keys[keyId] = { salt: bufToB64(salt), iv: bufToB64(wrapIv), ct: bufToB64(wrapped) };
  }

  const base = {
    v: 1 as const,
    alg: ENVELOPE_ALG,
    scope: 'support' as const,
    senderUserId,
    senderDeviceId: identity.deviceId,
    toUserIds: [...toUserIds].sort((a, b) => a - b),
    epk,
    iv: bufToB64(contentIv),
    ct: bufToB64(ciphertext),
    keys,
  };
  const signature = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, identity.ecdsaPrivateKey, encoder.encode(signingInput(base)));
  return { ...base, sigAlg: 'ECDSA-P256-SHA256', sig: bufToB64(signature) };
}

export async function decryptSupportEnvelope({
  envelope, myUserId, identity, devices,
}: {
  envelope: E2eeSupportEnvelope;
  myUserId: number;
  identity: E2eeIdentity;
  devices: E2eeKeyDevice[];
}): Promise<string> {
  const subtle = subtleOrThrow();
  if (!envelope || envelope.v !== 1 || envelope.alg !== ENVELOPE_ALG || envelope.scope !== 'support' || !envelope.epk || !envelope.keys) {
    throw new Error('This message uses an encryption format this app does not support.');
  }
  const senderDevice = devices.find((device) => Number(device.userId) === Number(envelope.senderUserId) && device.deviceId === envelope.senderDeviceId);
  if (!senderDevice) throw new Error('Cannot confirm who sent this message. The sender device is not in the key directory.');
  const verifyKey = await subtle.importKey('jwk', senderDevice.ecdsaPublicJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const valid = await subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    verifyKey,
    b64ToBuf(envelope.sig) as BufferSource,
    encoder.encode(signingInput(envelope)) as BufferSource
  );
  if (!valid) throw new Error('Signature check failed. This message may have been changed.');

  const entry = envelope.keys[`${myUserId}:${identity.deviceId}`];
  if (!entry) throw new Error('This message was encrypted for a different device. Open the device that was active when it was sent.');

  const ephemeralPublic = await subtle.importKey('jwk', envelope.epk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await subtle.deriveBits({ name: 'ECDH', public: ephemeralPublic }, identity.ecdhPrivateKey, 256);
  const wrapKey = await deriveWrapKey(shared, b64ToBuf(entry.salt) as BufferSource, wrapInfo(Number(envelope.senderUserId), envelope.senderDeviceId, myUserId, identity.deviceId) as BufferSource);
  const rawContentKey = await subtle.decrypt({ name: 'AES-GCM', iv: b64ToBuf(entry.iv) as BufferSource }, wrapKey, b64ToBuf(entry.ct) as BufferSource);
  const contentKey = await subtle.importKey('raw', rawContentKey, { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: b64ToBuf(envelope.iv) as BufferSource }, contentKey, b64ToBuf(envelope.ct) as BufferSource);
  return decoder.decode(plain);
}
