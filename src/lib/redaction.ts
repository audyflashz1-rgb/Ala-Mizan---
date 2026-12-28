import type { Party } from '../types/almizan';

export interface RedactionMapping {
  placeholder: string;
  original: string;
  category: 'national_id' | 'phone' | 'party_name' | 'address' | 'email';
}

export interface RedactionResult {
  redactedText: string;
  mappings: RedactionMapping[];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Deterministic client-side PII redaction before saving templates
 * or preparing any text for external cloud processing.
 */
export function redactSensitiveData(text: string, parties: Party[] = []): RedactionResult {
  let result = text;
  const mappings: RedactionMapping[] = [];
  let partyIdx = 1;
  let addrIdx = 1;
  let idIdx = 1;
  let phoneIdx = 1;
  let emailIdx = 1;

  const replaceToken = (
    original: string,
    placeholder: string,
    category: RedactionMapping['category'],
  ) => {
    const clean = original.trim();
    if (!clean || clean.length < 3) return;
    const regex = new RegExp(escapeRegExp(clean), 'g');
    if (regex.test(result)) {
      result = result.replace(regex, placeholder);
      mappings.push({ placeholder, original: clean, category });
    }
  };

  // 1. Registered party names, national IDs, phones, addresses (longest first)
  for (const party of parties) {
    if (party.nationalId) {
      replaceToken(party.nationalId, `[رقم قومي محجوب #${idIdx++}]`, 'national_id');
    }
    if (party.phone) {
      replaceToken(party.phone, `[هاتف محجوب #${phoneIdx++}]`, 'phone');
    }
    if (party.name) {
      replaceToken(party.name, `[الطرف #${partyIdx++} — محجوب]`, 'party_name');
    }
    if (party.address && party.address.trim().length >= 6) {
      replaceToken(party.address, `[عنوان محجوب #${addrIdx++}]`, 'address');
    }
  }

  // 2. Any Egyptian 14-digit National ID (starts with 2 or 3)
  result = result.replace(/\b[23]\d{13}\b/g, (match) => {
    const placeholder = `[رقم قومي محجوب #${idIdx++}]`;
    mappings.push({ placeholder, original: match, category: 'national_id' });
    return placeholder;
  });

  // 3. Any Egyptian mobile number
  result = result.replace(/(\+?20|0020|0)1[0125]\d{8}\b/g, (match) => {
    const placeholder = `[هاتف محجوب #${phoneIdx++}]`;
    mappings.push({ placeholder, original: match, category: 'phone' });
    return placeholder;
  });

  // 4. Email addresses
  result = result.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (match) => {
    const placeholder = `[بريد محجوب #${emailIdx++}]`;
    mappings.push({ placeholder, original: match, category: 'email' });
    return placeholder;
  });

  return { redactedText: result, mappings };
}

export function restoreRedactedData(redactedText: string, mappings: RedactionMapping[]): string {
  let restored = redactedText;
  for (const m of mappings) {
    restored = restored.split(m.placeholder).join(m.original);
  }
  return restored;
}
