// AES-256-CBC using Web Crypto. Compatible with the prior `node:crypto` impl —
// same key bytes, same hex-encoded ciphertext+IV format on the wire, so existing
// rows decrypt unchanged.

const ALGO = { name: 'AES-CBC' } as const;

function hexToBytes(hex: string): Uint8Array {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let hex = '';
  for (let i = 0; i < b.length; i++) hex += b[i].toString(16).padStart(2, '0');
  return hex;
}

async function importKey(keyHex: string): Promise<CryptoKey> {
  if (keyHex.length !== 64) throw new Error('ENCRYPTION_KEY must be a 64-char hex string (32 bytes)');
  return crypto.subtle.importKey('raw', hexToBytes(keyHex), ALGO, false, ['encrypt', 'decrypt']);
}

export async function encrypt(plaintext: string, keyHex: string): Promise<{ encrypted: string; iv: string }> {
  const key = await importKey(keyHex);
  const iv = crypto.getRandomValues(new Uint8Array(16));
  const ct = await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, key, new TextEncoder().encode(plaintext));
  return { encrypted: bytesToHex(ct), iv: bytesToHex(iv) };
}

export async function decrypt(encryptedHex: string, ivHex: string, keyHex: string): Promise<string> {
  const key = await importKey(keyHex);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: hexToBytes(ivHex) },
    key,
    hexToBytes(encryptedHex),
  );
  return new TextDecoder().decode(pt);
}
