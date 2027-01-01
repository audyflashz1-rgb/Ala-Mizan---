import type {
  BackupEntityCounts,
  BackupManifest,
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LegalFormDraft,
  SyncConflictRecord,
  VaultDocumentRecord,
  VaultSnapshot,
} from '../types/almizan';
import { DEFAULT_PROFILE, normalizeSnapshot, uid } from './storage';
import {
  mergeLegislationUserStates,
  normalizeLegislationUserState,
} from './legislationEngine';

export interface EncryptedBackupEnvelope {
  format: 'ala-mizan-encrypted-backup';
  version: 1 | 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-GCM-256';
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  exportedAt: string;
  checksumSha256?: string;
  manifest?: BackupManifest;
}

export interface DecryptedBackupInspection {
  snapshot: VaultSnapshot;
  version: 1 | 2;
  exportedAt: string;
  label?: string;
  checksumVerified: boolean;
  checksumSha256?: string;
  counts: BackupEntityCounts;
  warnings: string[];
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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function computeEntityCounts(snapshot: VaultSnapshot): BackupEntityCounts {
  const leg = normalizeLegislationUserState(snapshot.legislationState);
  return {
    cases: snapshot.cases.length,
    sessions: snapshot.sessions.length,
    forms: snapshot.forms.length,
    templates: snapshot.templates.length,
    collaborators: snapshot.collaborators.length,
    documents: (snapshot.documents || []).length,
    legislationCustomLaws: leg.customLaws.length,
    legislationNotes: Object.keys(leg.articleNotes).length,
  };
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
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
  label?: string,
): Promise<EncryptedBackupEnvelope> {
  if (!password || password.length < 6) {
    throw new Error('يجب أن تتكون كلمة مرور التشفير من 6 أحرف على الأقل.');
  }

  const normalized: VaultSnapshot = {
    ...normalizeSnapshot(snapshot),
    version: 2,
    exportedAt: snapshot.exportedAt || new Date().toISOString(),
  };

  const iterations = 120000;
  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  crypto.getRandomValues(salt);

  const ivBuf = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuf);
  crypto.getRandomValues(iv);

  const key = await deriveKey(password, salt, iterations);
  const encoded = new TextEncoder().encode(JSON.stringify(normalized));
  const plaintext = new Uint8Array(encoded.buffer, encoded.byteOffset, encoded.byteLength) as Uint8Array<ArrayBuffer>;
  const checksumSha256 = await sha256Hex(plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const counts = computeEntityCounts(normalized);

  const manifest: BackupManifest = {
    version: 2,
    checksumSha256,
    exportedAt: normalized.exportedAt,
    label: label?.trim() || undefined,
    counts,
  };

  return {
    format: 'ala-mizan-encrypted-backup',
    version: 2,
    kdf: 'PBKDF2-SHA256',
    iterations,
    cipher: 'AES-GCM-256',
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: normalized.exportedAt,
    checksumSha256,
    manifest,
  };
}

function validateArrayField<T>(value: unknown, fieldName: string, warnings: string[]): T[] {
  if (value === undefined || value === null) {
    warnings.push(`النسخة القديمة لا تحتوي على جدول «${fieldName}»؛ سيتم اعتباره فارغاً.`);
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`بنية حقل «${fieldName}» داخل النسخة الاحتياطية تالفة.`);
  }
  return value as T[];
}

export async function decryptVaultBackupDetailed(
  rawJson: string,
  password: string,
): Promise<DecryptedBackupInspection> {
  let envelope: EncryptedBackupEnvelope;
  try {
    envelope = JSON.parse(rawJson) as EncryptedBackupEnvelope;
  } catch {
    throw new Error('الملف المرفوع ليس ملف نسخة احتياطية صالحاً (خطأ في بنية JSON).');
  }

  if (envelope.format !== 'ala-mizan-encrypted-backup' || envelope.cipher !== 'AES-GCM-256') {
    throw new Error('تنسيق النسخة الاحتياطية غير مدعوم أو غير مشفر.');
  }
  if (!envelope.saltB64 || !envelope.ivB64 || !envelope.ciphertextB64) {
    throw new Error('ملف النسخة الاحتياطية ناقص أو تعرّض للتلف.');
  }
  if (!password) {
    throw new Error('أدخل كلمة مرور فك التشفير.');
  }

  let plainBuffer: ArrayBuffer;
  try {
    const salt = base64ToBytes(envelope.saltB64);
    const iv = base64ToBytes(envelope.ivB64);
    const ciphertext = base64ToBytes(envelope.ciphertextB64);
    const key = await deriveKey(password, salt, envelope.iterations || 120000);
    plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  } catch {
    throw new Error('كلمة المرور غير صحيحة أو الملف تعرّض للتعديل.');
  }

  const plainBytes = new Uint8Array(plainBuffer);
  const actualChecksum = await sha256Hex(plainBytes);
  const expectedChecksum = envelope.checksumSha256 || envelope.manifest?.checksumSha256;
  const warnings: string[] = [];
  let checksumVerified = false;

  if (expectedChecksum) {
    if (actualChecksum !== expectedChecksum) {
      throw new Error('فشل التحقق من بصمة السلامة (SHA-256) — الملف تالف أو تم العبث بمحتواه.');
    }
    checksumVerified = true;
  } else {
    warnings.push('هذه نسخة احتياطية من الإصدار الأول (v1) لا تتضمن بصمة SHA-256؛ تم فك تشفيرها بنجاح عبر AES-GCM.');
  }

  let rawSnapshot: Partial<VaultSnapshot>;
  try {
    rawSnapshot = JSON.parse(new TextDecoder().decode(plainBytes)) as Partial<VaultSnapshot>;
  } catch {
    throw new Error('تعذّر قراءة البيانات بعد فك التشفير — المحتوى غير صالح.');
  }

  if (!rawSnapshot || typeof rawSnapshot !== 'object') {
    throw new Error('محتوى النسخة الاحتياطية فارغ أو تالف.');
  }

  const cases = validateArrayField<CaseFile>(rawSnapshot.cases, 'القضايا', warnings);
  const sessions = validateArrayField<CourtSession>(rawSnapshot.sessions, 'الجلسات', warnings);
  const forms = validateArrayField<LegalFormDraft>(rawSnapshot.forms, 'مسودات النماذج', warnings);
  const templates = validateArrayField<ExperienceTemplate>(rawSnapshot.templates, 'الصيغ', warnings);
  const collaborators = validateArrayField<CollaboratorRecord>(rawSnapshot.collaborators, 'المتعاونين', warnings);
  const documents = Array.isArray(rawSnapshot.documents)
    ? (rawSnapshot.documents as VaultDocumentRecord[])
    : [];

  // Verify required id presence on every entity
  const verifyIds = (list: { id?: string }[], label: string) => {
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || !item.id.trim()) {
        throw new Error(`سجل غير صالح (بلا معرّف) داخل جدول «${label}».`);
      }
    }
  };
  verifyIds(cases, 'القضايا');
  verifyIds(sessions, 'الجلسات');
  verifyIds(forms, 'مسودات النماذج');
  verifyIds(templates, 'الصيغ');
  verifyIds(collaborators, 'المتعاونين');
  verifyIds(documents, 'خزينة المستندات');

  const snapshot = normalizeSnapshot({
    version: 3,
    exportedAt: rawSnapshot.exportedAt || envelope.exportedAt || new Date().toISOString(),
    profile: rawSnapshot.profile || DEFAULT_PROFILE,
    cases,
    sessions,
    forms,
    templates,
    collaborators,
    documents,
    legislationState: normalizeLegislationUserState(rawSnapshot.legislationState),
  });

  const counts = computeEntityCounts(snapshot);

  // Verify manifest counts match decoded records exactly
  if (envelope.manifest?.counts) {
    const mc = envelope.manifest.counts;
    if (
      mc.cases !== counts.cases ||
      mc.sessions !== counts.sessions ||
      mc.forms !== counts.forms ||
      mc.templates !== counts.templates ||
      mc.collaborators !== counts.collaborators
    ) {
      throw new Error('عدّاد السجلات داخل الملف لا يطابق المحتوى الفعلي — تم إيقاف الاستعادة لحماية بياناتك.');
    }
  }

  return {
    snapshot,
    version: envelope.version === 2 ? 2 : 1,
    exportedAt: envelope.exportedAt || snapshot.exportedAt,
    label: envelope.manifest?.label,
    checksumVerified,
    checksumSha256: actualChecksum,
    counts,
    warnings,
  };
}

export async function decryptVaultBackup(
  rawJson: string,
  password: string,
): Promise<VaultSnapshot> {
  const result = await decryptVaultBackupDetailed(rawJson, password);
  return result.snapshot;
}

export interface MergeRestoreResult {
  mergedSnapshot: VaultSnapshot;
  conflicts: SyncConflictRecord[];
  added: BackupEntityCounts;
  keptIdentical: number;
  skippedOrConflicted: number;
}

function stableEntitySignature(record: unknown): string {
  if (!record || typeof record !== 'object') return String(record);
  const copy = { ...(record as Record<string, unknown>) };
  delete copy.syncState;
  delete copy.lastSyncedUpdatedAt;
  return JSON.stringify(copy, Object.keys(copy).sort());
}

/**
 * Pure safe merge: keeps every existing local record, adds missing records from backup,
 * and surfaces divergent same-ID records as explicit conflicts instead of silently overwriting.
 */
export function mergeVaultSnapshots(
  current: VaultSnapshot,
  incoming: VaultSnapshot,
): MergeRestoreResult {
  const now = new Date().toISOString();
  const conflicts: SyncConflictRecord[] = [];
  let keptIdentical = 0;
  let skippedOrConflicted = 0;
  const added: BackupEntityCounts = {
    cases: 0,
    sessions: 0,
    forms: 0,
    templates: 0,
    collaborators: 0,
    documents: 0,
    legislationCustomLaws: 0,
    legislationNotes: 0,
  };

  function mergeList<T extends { id: string; updatedAt: string; revision?: number }>(
    entityType: 'case' | 'session' | 'form' | 'template' | 'collaborator',
    localList: T[],
    incomingList: T[],
    labelOf: (item: T) => string,
  ): T[] {
    const map = new Map<string, T>();
    for (const item of localList) map.set(item.id, item);

    for (const inc of incomingList) {
      const existing = map.get(inc.id);
      if (!existing) {
        map.set(inc.id, { ...inc, syncState: 'pending' } as T);
        if (entityType === 'case') added.cases++;
        else if (entityType === 'session') added.sessions++;
        else if (entityType === 'form') added.forms++;
        else if (entityType === 'template') added.templates++;
        else if (entityType === 'collaborator') added.collaborators++;
        continue;
      }

      if (stableEntitySignature(existing) === stableEntitySignature(inc)) {
        keptIdentical++;
        continue;
      }

      skippedOrConflicted++;
      conflicts.push({
        id: uid('conf'),
        entityType,
        entityId: inc.id,
        label: labelOf(existing),
        detectedAt: now,
        localUpdatedAt: existing.updatedAt,
        remoteUpdatedAt: inc.updatedAt,
        localRevision: existing.revision,
        remoteRevision: inc.revision,
        localData: existing as unknown as SyncConflictRecord['localData'],
        remoteData: inc as unknown as SyncConflictRecord['remoteData'],
        source: 'backup_restore',
      });
    }

    return Array.from(map.values());
  }

  const cases = mergeList(
    'case',
    current.cases,
    incoming.cases,
    (c) => `قضية ${c.caseNumber}/${c.caseYear}`,
  );
  const sessions = mergeList(
    'session',
    current.sessions,
    incoming.sessions,
    (s) => `جلسة ${s.date}`,
  );
  const forms = mergeList(
    'form',
    current.forms,
    incoming.forms,
    (f) => `مسودة: ${f.title}`,
  );
  const templates = mergeList(
    'template',
    current.templates,
    incoming.templates,
    (t) => `صيغة: ${t.title}`,
  );
  const collaborators = mergeList(
    'collaborator',
    current.collaborators,
    incoming.collaborators,
    (c) => `عضو: ${c.name}`,
  );

  // Merge profile conservatively: fill blank local fields from backup, flag conflict if both differ meaningfully
  const profileDiffers =
    current.profile.fullName !== incoming.profile.fullName ||
    current.profile.barNumber !== incoming.profile.barNumber ||
    current.profile.phone !== incoming.profile.phone ||
    current.profile.nationalId !== incoming.profile.nationalId;

  const mergedProfile = {
    ...current.profile,
    barNumber: current.profile.barNumber || incoming.profile.barNumber,
    phone: current.profile.phone || incoming.profile.phone,
    officeAddress: current.profile.officeAddress || incoming.profile.officeAddress,
    nationalId: current.profile.nationalId || incoming.profile.nationalId,
    poaNumberAndYear: current.profile.poaNumberAndYear || incoming.profile.poaNumberAndYear,
    poaTypeAndOffice: current.profile.poaTypeAndOffice || incoming.profile.poaTypeAndOffice,
    customHolidays: (() => {
      const seen = new Set(current.profile.customHolidays.map((h) => `${h.date}|${h.name}`));
      const extra = incoming.profile.customHolidays.filter((h) => !seen.has(`${h.date}|${h.name}`));
      return [...current.profile.customHolidays, ...extra].sort((a, b) => a.date.localeCompare(b.date));
    })(),
    customMisdemeanorTypes: Array.from(
      new Set([
        ...(current.profile.customMisdemeanorTypes || []),
        ...(incoming.profile.customMisdemeanorTypes || []),
      ]),
    ),
    customFelonyTypes: Array.from(
      new Set([
        ...(current.profile.customFelonyTypes || []),
        ...(incoming.profile.customFelonyTypes || []),
      ]),
    ),
    customViolationTypes: Array.from(
      new Set([
        ...(current.profile.customViolationTypes || []),
        ...(incoming.profile.customViolationTypes || []),
      ]),
    ),
  };

  if (profileDiffers && current.profile.barNumber && incoming.profile.barNumber && current.profile.barNumber !== incoming.profile.barNumber) {
    conflicts.push({
      id: uid('conf'),
      entityType: 'profile',
      entityId: 'lawyer',
      label: 'بيانات المحامي والمكتب',
      detectedAt: now,
      localUpdatedAt: current.profile.updatedAt,
      remoteUpdatedAt: incoming.profile.updatedAt,
      localRevision: current.profile.revision,
      remoteRevision: incoming.profile.revision,
      localData: current.profile,
      remoteData: incoming.profile,
      source: 'backup_restore',
    });
  }

  const documents: VaultDocumentRecord[] = (() => {
    const docMap = new Map<string, VaultDocumentRecord>();
    for (const d of current.documents || []) docMap.set(d.id, d);
    for (const inc of incoming.documents || []) {
      const existing = docMap.get(inc.id);
      if (!existing) {
        docMap.set(inc.id, { ...inc, syncState: 'local' });
        added.documents = (added.documents || 0) + 1;
      } else if (inc.updatedAt > existing.updatedAt) {
        // Merge versions safely without dropping older revisions
        const mergedVersionsMap = new Map(existing.versions.map((v) => [v.id, v]));
        for (const iv of inc.versions) {
          if (!mergedVersionsMap.has(iv.id)) mergedVersionsMap.set(iv.id, iv);
        }
        docMap.set(inc.id, {
          ...inc,
          versions: Array.from(mergedVersionsMap.values()).sort(
            (a, b) => b.versionNumber - a.versionNumber,
          ),
        });
      } else {
        keptIdentical++;
      }
    }
    return Array.from(docMap.values());
  })();

  const mergedLegislationState = mergeLegislationUserStates(
    normalizeLegislationUserState(current.legislationState),
    incoming.legislationState,
  );
  const localLeg = normalizeLegislationUserState(current.legislationState);
  added.legislationCustomLaws = Math.max(
    0,
    mergedLegislationState.customLaws.length - localLeg.customLaws.length,
  );
  added.legislationNotes = Math.max(
    0,
    Object.keys(mergedLegislationState.articleNotes).length -
      Object.keys(localLeg.articleNotes).length,
  );

  return {
    mergedSnapshot: {
      version: 3,
      exportedAt: now,
      profile: mergedProfile,
      cases,
      sessions,
      forms,
      templates,
      collaborators,
      documents,
      legislationState: mergedLegislationState,
    },
    conflicts,
    added,
    keptIdentical,
    skippedOrConflicted,
  };
}

export function getBackupReminderStatus(lastBackupAt: string | undefined, reminderDays = 7): {
  hasEverBackedUp: boolean;
  daysSinceLastBackup: number | null;
  daysRemaining: number;
  isOverdue: boolean;
} {
  if (!lastBackupAt) {
    return {
      hasEverBackedUp: false,
      daysSinceLastBackup: null,
      daysRemaining: 0,
      isOverdue: true,
    };
  }
  const lastMs = Date.parse(lastBackupAt);
  if (Number.isNaN(lastMs)) {
    return {
      hasEverBackedUp: false,
      daysSinceLastBackup: null,
      daysRemaining: 0,
      isOverdue: true,
    };
  }
  const diffDays = Math.max(0, Math.floor((Date.now() - lastMs) / (1000 * 60 * 60 * 24)));
  const remaining = Math.max(0, reminderDays - diffDays);
  return {
    hasEverBackedUp: true,
    daysSinceLastBackup: diffDays,
    daysRemaining: remaining,
    isOverdue: diffDays >= reminderDays,
  };
}

export function hasAnyLocalData(snapshot: VaultSnapshot): boolean {
  const leg = normalizeLegislationUserState(snapshot.legislationState);
  return (
    snapshot.cases.length > 0 ||
    snapshot.sessions.length > 0 ||
    snapshot.forms.length > 0 ||
    snapshot.templates.length > 0 ||
    snapshot.collaborators.length > 0 ||
    (snapshot.documents || []).length > 0 ||
    leg.customLaws.length > 0 ||
    Object.keys(leg.articleNotes).length > 0 ||
    leg.favoriteLawIds.length > 0
  );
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
