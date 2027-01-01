import type {
  CaseFile,
  ChecklistItem,
  CourtSession,
  FormSourceStatus,
  LawyerProfile,
} from '../types/almizan';
import { stripLawyerHonorific } from './storage';

export const OFFICIAL_PROSECUTION_FORM_IMAGE =
  '/assets/aistudio/f8fb003db0340d49900ac3938d2f57b7_249a40b8.jpg';

export interface FormTemplateDef {
  id: string;
  title: string;
  category: 'محكمة' | 'نيابة' | 'محضرين' | 'إثبات';
  defaultOffice: string;
  defaultCopies: number;
  sourceStatus: FormSourceStatus;
  sourceRef: string;
  assumptions?: string[];
  legalBasis: string;
  checklistDefaults: string[];
  isStructuredProsecutionForm?: boolean;
  buildBody: (ctx: {
    caseFile: CaseFile;
    lawyer: LawyerProfile;
    targetOffice: string;
    extra: Record<string, string>;
  }) => string;
}

export const OFFICIAL_PROSECUTION_TEMPLATE: FormTemplateDef = {
  id: 'prosecution_citizens_official',
  title: 'نموذج تقديم طلبات مواطنين (النموذج الرسمي الموحّد للنيابة)',
  category: 'نيابة',
  defaultOffice: 'النيابة المختصة — مكتب تقديم طلبات المواطنين',
  defaultCopies: 1,
  sourceStatus: 'official_attached',
  sourceRef: 'صورة النموذج الورقي الرسمي المرفقة من المستخدم (تحريراً في / / ٢٠٢٣)',
  legalBasis:
    'المصدر الوحيد المعتمد للشكل والبنود: الصورة الرسمية المرفقة حرفياً من المستخدم دون أي إضافة أو اختراع.',
  isStructuredProsecutionForm: true,
  checklistDefaults: [
    'أصل التوكيل الرسمي العام/الخاص + صورة ضوئية منه (إذا كان مقدم الطلب محامياً)',
    'كارنيه نقابة المحامين سارٍ',
    'إثبات الشخصية (بطاقة رقم قومي / جواز سفر / شهادة ميلاد / رخصة قيادة)',
    'مراجعة الرسوم الفعلية والدمغات لدى الموظف المختص بالنيابة قبل السداد',
  ],
  buildBody: () => '',
};

export const FORM_TEMPLATES: FormTemplateDef[] = [OFFICIAL_PROSECUTION_TEMPLATE];

export function createChecklistFromTemplate(def: FormTemplateDef): ChecklistItem[] {
  return def.checklistDefaults.map((label, idx) => ({
    id: `chk_${def.id}_${idx}`,
    label,
    checked: false,
  }));
}

/**
 * Neutral, formal Arabic WhatsApp message for the client — zero internal notes or PII leaks.
 */
export function buildOfficialWhatsAppMessage(params: {
  caseFile: CaseFile;
  lawyer: LawyerProfile;
  session?: CourtSession;
  customNote?: string;
}): string {
  const { caseFile, lawyer, session, customNote } = params;
  const lines = [
    'تحية طيبة وبعد،،،',
    `مكتب الأستاذ ${stripLawyerHonorific(lawyer.fullName) || '........................'} — المحامي`,
    '',
    `تحديث رسمي بشأن القضية رقم (${caseFile.caseNumber}) لسنة (${caseFile.caseYear})`,
    `الجهة: ${caseFile.courtName}${caseFile.circuit ? ` — ${caseFile.circuit}` : ''}`,
    `الموضوع: ${caseFile.subject || 'وفق المسجل بالملف'}`,
  ];

  if (session) {
    lines.push('');
    lines.push(`تاريخ الجلسة: ${session.date}${session.time ? ` الساعة ${session.time}` : ''}`);
    if (session.decision) {
      lines.push(`القرار الصادر: ${session.decision}`);
    }
    if (session.nextDate) {
      lines.push(`تاريخ الجلسة القادمة: ${session.nextDate}`);
    }
    if (session.requiredAction) {
      lines.push(`المطلوب قبل الجلسة القادمة: ${session.requiredAction}`);
    }
    if (session.appealNote) {
      lines.push(`تنبيه مواعيد/طعون: ${session.appealNote}`);
    }
  }

  if (customNote?.trim()) {
    lines.push('');
    lines.push(customNote.trim());
  }

  lines.push('');
  lines.push(lawyer.whatsappSignature || 'هذا الإخطار للمتابعة الرسمية فقط ولا يغني عن التواصل مع المكتب عند الحاجة.');
  return lines.join('\n');
}

export function formatEgyptWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('01')) return `2${digits}`;
  return digits;
}
