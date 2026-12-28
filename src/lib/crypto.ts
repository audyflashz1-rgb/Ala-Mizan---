import type { VaultSnapshot } from '../types/almizan';

export interface EncryptedBackupEnvelope {
  format: 'ala-mizan-encrypted-backup';
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-GCM-256';
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptVaultBackup(
  snapshot: VaultSnapshot,
  password: string,
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 6) {
    throw new Error('يجب أن تتكون كلمة مرور التشفير من 6 أحرف على الأقل.');
  }
  const iterations = 120000;
  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  crypto.getRandomValues(salt);

  const ivBuf = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuf);
  crypto.getRandomValues(iv);

  const key = await deriveKey(password, salt, iterations);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  return {
    format: 'ala-mizan-encrypted-backup',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    cipher: 'AES-GCM-256',
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: snapshot.exportedAt,
  };
}

export async function decryptVaultBackup(
  rawJson: string,
  password: string,
): Promise<VaultSnapshot> {
  let envelope: EncryptedBackupEnvelope;
  try {
    envelope = JSON.parse(rawJson) as EncryptedBackupEnvelope;
  } catch {
    throw new Error('الملف المرفوع ليس ملف نسخة احتياطية صالحاً.');
  }

  if (envelope.format !== 'ala-mizan-encrypted-backup' || envelope.cipher !== 'AES-GCM-256') {
    throw new Error('تنسيق النسخة الاحتياطية غير مدعوم أو غير مشفر.');
  }

  if (!password) {
    throw new Error('أدخل كلمة مرور فك التشفير.');
  }

  try {
    const salt = base64ToBytes(envelope.saltB64);
    const iv = base64ToBytes(envelope.ivB64);
    const ciphertext = base64ToBytes(envelope.ciphertextB64);
    const key = await deriveKey(password, salt, envelope.iterations || 120000);
    const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const decoded = new TextDecoder().decode(plainBuffer);
    const snapshot = JSON.parse(decoded) as VaultSnapshot;
    if (!snapshot || !Array.isArray(snapshot.cases)) {
      throw new Error('INVALID_PAYLOAD');
    }
    return snapshot;
  } catch {
    throw new Error('كلمة المرور غير صحيحة أو الملف تعرّض للتعديل.');
  }
}

export function triggerFileDownload(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
