import type { ProsecutionFormData } from '../types/almizan';

/**
 * Pure deterministic state & validation rules for the smart interactive
 * unified prosecution request form ("نموذج تقديم طلبات مواطنين").
 * Shared by the guided UI, A4 print preview, saved draft loader, and tests.
 */

export type ApplicantCapacity = '' | 'محامي' | 'بشخصه';
export type RegisterType = '' | 'اداري' | 'جنح';
export type StationKind = '' | 'قسم' | 'مركز';
export type TotalNumberAnswer = '' | 'yes' | 'no';
export type TotalKind = '' | 'جنح مستأنف' | 'جنايات كلي';

export function applyApplicantCapacity(
  data: ProsecutionFormData,
  capacity: ApplicantCapacity,
): ProsecutionFormData {
  const nextApplicantName =
    capacity === 'محامي'
      ? data.lawyerFullName || data.applicantFullName
      : capacity === 'بشخصه'
        ? data.ownerFullName || data.applicantFullName
        : data.applicantFullName;

  return {
    ...data,
    applicantCapacity: capacity,
    applicantFullName: nextApplicantName,
  };
}

export function applyHasTotalNumber(
  data: ProsecutionFormData,
  answer: TotalNumberAnswer,
): ProsecutionFormData {
  if (answer === 'no') {
    return {
      ...data,
      hasTotalNumber: 'no',
      totalNumber: '',
      totalYear: '',
      totalKind: '',
      totalCourtName: '',
    };
  }
  return {
    ...data,
    hasTotalNumber: answer,
  };
}

export function applyRequestOtherToggle(
  data: ProsecutionFormData,
  checked: boolean,
): ProsecutionFormData {
  return {
    ...data,
    requestOther: checked,
    requestOtherText: checked ? data.requestOtherText : '',
  };
}

export function normalizeLoadedProsecutionForm(
  raw: Partial<ProsecutionFormData>,
  fallback: ProsecutionFormData,
): ProsecutionFormData {
  const merged: ProsecutionFormData = {
    ...fallback,
    ...raw,
  };
  if (!merged.hasTotalNumber) {
    const hasAnyTotalData = Boolean(
      (merged.totalNumber || '').trim() ||
        (merged.totalYear || '').trim() ||
        (merged.totalKind || '').trim() ||
        (merged.totalCourtName || '').trim(),
    );
    merged.hasTotalNumber = hasAnyTotalData ? 'yes' : '';
  }
  if (!merged.requestOther) {
    merged.requestOtherText = '';
  }
  return merged;
}

export function getSelectedDocumentsList(data: ProsecutionFormData): string[] {
  const docs: string[] = [];
  if (data.requestCertFromTable) docs.push('شهادة من الجدول');
  if (data.requestPoliceReportCopy) docs.push('صورة من محضر');
  if (data.requestJudgmentCopy) docs.push('صورة من حكم');
  if (data.requestSessionMinutesCopy) docs.push('صورة من محضر جلسة');
  if (data.requestOther) {
    const extra = (data.requestOtherText || '').trim();
    docs.push(extra ? `أخرى: ${extra}` : 'أخرى');
  }
  return docs;
}

export function formatOfficeContextLabel(data: ProsecutionFormData): string {
  const parts: string[] = [];
  if (data.registerType) {
    parts.push(data.registerType === 'اداري' ? 'إداري' : 'جنح');
  }
  if (data.stationKind) {
    parts.push(
      data.stationName.trim() ? `${data.stationKind} ${data.stationName.trim()}` : data.stationKind,
    );
  } else if (data.stationName.trim()) {
    parts.push(data.stationName.trim());
  }
  return parts.join(' ');
}

export interface ProsecutionValidationResult {
  isComplete: boolean;
  missingItems: string[];
}

/**
 * Validates ONLY the fields applicable to the user's selected path.
 * Never forces total number fields when hasTotalNumber === 'no'.
 * Never forces lawyer/POA fields when applicantCapacity === 'بشخصه'.
 */
export function validateProsecutionForm(
  data: ProsecutionFormData,
): ProsecutionValidationResult {
  const missing: string[] = [];

  if (!data.applicantCapacity) {
    missing.push('تحديد صفة مقدم الطلب (بشخصه أو محامٍ)');
  } else if (data.applicantCapacity === 'بشخصه') {
    if (!data.ownerFullName.trim() && !data.applicantFullName.trim()) {
      missing.push('الاسم الرباعي لصاحب الطلب');
    }
  } else if (data.applicantCapacity === 'محامي') {
    if (!data.lawyerFullName.trim() && !data.applicantFullName.trim()) {
      missing.push('الاسم الرباعي للمحامي');
    }
    if (!data.ownerFullName.trim()) {
      missing.push('الاسم الرباعي لصاحب الطلب (الموكل)');
    }
  }

  if (!data.caseNumber.trim() || !data.caseYear.trim()) {
    missing.push('رقم القضية والسنة');
  }
  if (!data.registerType) {
    missing.push('نوع الجدول (إداري أو جنح)');
  }
  if (!data.stationKind) {
    missing.push('جهة القيد (قسم أو مركز)');
  }
  if (!data.hasTotalNumber) {
    missing.push('الإجابة على سؤال: هل يوجد رقم كلي؟');
  } else if (data.hasTotalNumber === 'yes') {
    if (!data.totalKind) {
      missing.push('نوع الرقم الكلي (جنح مستأنف أو جنايات كلي)');
    }
    if (!data.totalNumber.trim() || !data.totalYear.trim()) {
      missing.push('الرقم الكلي والسنة');
    }
  }
  if (!data.copiesCount.trim() || Number(data.copiesCount) <= 0) {
    missing.push('عدد النسخ');
  }

  const docs = getSelectedDocumentsList(data);
  if (docs.length === 0) {
    missing.push('تحديد مستند مطلوب واحد على الأقل');
  }
  if (data.requestOther && !data.requestOtherText.trim()) {
    missing.push('كتابة اسم المستند الإضافي في خانة «أخرى»');
  }

  return {
    isComplete: missing.length === 0,
    missingItems: missing,
  };
}

export function serializeProsecutionSummary(data: ProsecutionFormData): string {
  const docs = getSelectedDocumentsList(data);
  const lines = [
    'نموذج تقديم طلبات مواطنين (النموذج الرسمي الموحّد للنيابة)',
    `مقدم الطلب: ${data.applicantFullName || (data.applicantCapacity === 'بشخصه' ? data.ownerFullName : data.lawyerFullName) || '—'} (${data.applicantCapacity || '—'})`,
    `صاحب الطلب: ${data.ownerFullName || '—'} | الصفة: ${data.ownerRole || '—'}`,
  ];

  if (data.applicantCapacity === 'محامي' || data.lawyerFullName.trim()) {
    lines.push(
      `المحامي: ${data.lawyerFullName || '—'} | الكارنيه: ${data.lawyerCardNumber || '—'} | التوكيل: ${data.poaNumberAndYear || '—'}`,
    );
  }

  lines.push(`رقم القضية: ${data.caseNumber || '—'} لسنة ${data.caseYear || '—'}`);
  lines.push(
    `نوع الجدول: ${data.registerType === 'اداري' ? 'إداري' : data.registerType === 'جنح' ? 'جنح' : '—'} | جهة القيد: ${data.stationKind || '—'}${data.stationName.trim() ? ` ${data.stationName.trim()}` : ''}`,
  );

  if (data.hasTotalNumber === 'yes') {
    lines.push(
      `الرقم الكلي: ${data.totalNumber || '—'} لسنة ${data.totalYear || '—'} (${data.totalKind || '—'})${data.totalCourtName.trim() ? ` — ${data.totalCourtName.trim()}` : ''}`,
    );
  } else if (data.hasTotalNumber === 'no') {
    lines.push('الرقم الكلي: لا يوجد رقم كلي');
  }

  lines.push(
    `عدد النسخ: ${data.copiesCount || '—'} | عدد الورق: ${data.pagesCount || '—'} | عدد سنوات البحث: ${data.researchYears || '—'}`,
  );
  lines.push(`المستندات المطلوبة: ${docs.length > 0 ? docs.join(' / ') : '—'}`);

  return lines.join('\n');
}
