import type { CaseFile, ChecklistItem, CourtSession, LawyerProfile } from '../types/almizan';

export interface FormTemplateDef {
  id: string;
  title: string;
  category: 'محكمة' | 'نيابة' | 'محضرين' | 'إثبات';
  defaultOffice: string;
  defaultCopies: number;
  legalBasis: string;
  checklistDefaults: string[];
  buildBody: (ctx: {
    caseFile: CaseFile;
    lawyer: LawyerProfile;
    targetOffice: string;
    extra: Record<string, string>;
  }) => string;
}

function primaryClientName(c: CaseFile): string {
  const client =
    c.parties.find((p) => ['claimant', 'accused', 'complainant', 'defendant'].includes(p.role)) ||
    c.parties[0];
  return client?.name || '................................';
}

function opponentName(c: CaseFile): string {
  const opp = c.parties.find((p) => p.name && p.name !== primaryClientName(c));
  return opp?.name || '................................';
}

export const FORM_TEMPLATES: FormTemplateDef[] = [
  {
    id: 'copy_case_file',
    title: 'طلب تصوير ملف قضية',
    category: 'نيابة',
    defaultOffice: 'قلم كتاب المحكمة / سكرتارية النيابة المختصة',
    defaultCopies: 1,
    legalBasis: 'حق الاطلاع والتصوير للموكل أو وكيله القانوني (يُراجع الرسم المقرر بقلم المطالبة).',
    checklistDefaults: [
      'أصل التوكيل الرسمي العام/الخاص + صورة ضوئية منه',
      'كارنيه نقابة المحامين سارٍ',
      'دمغة محاماة / طوابع (يُراجع السعر الحالي بالجهة قبل الشراء)',
      'بطاقة الرقم القومي للمحامي أو المندوب المفوض',
      'تحديد الصفحات المطلوب تصويرها بدقة لتقليل الوقت',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ / رئيس ${extra.addressee || 'نيابة / قلم كتاب ' + (caseFile.courtName || '........................')}
تحية طيبة وبعد،،،

مقدمه لسيادتكم الأستاذ / ${lawyer.fullName || '........................'} المحامي، المقيد بنقابة المحامين برقم (${lawyer.barNumber || '........'}) — ${lawyer.barGrade || '........'}، بصفتي وكيلاً عن السيد / ${primaryClientName(caseFile)} (${caseFile.clientRole || 'صفة الموكل'}).

أتقدم لسيادتكم بهذا الطلب راجياً التكرم بالتصريح لي بتصوير ملف القضية رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}) — ${caseFile.courtName || '................'} — ${caseFile.circuit ? 'دائرة: ' + caseFile.circuit : ''}، وموضوعها: ${caseFile.subject || '................................'}.

وذلك للاطلاع وإعداد أوجه الدفاع وتقديم ما يلزم أمام الهيئة الموقرة، مع استعدادي لسداد كامل الرسوم المقررة قانوناً.

نطاق التصوير المطلوب: ${extra.scope || 'كامل أوراق الملف ومحاضره وتقاريره'}.

وتفضلوا بقبول فائق الاحترام والتقدير،،،`,
  },
  {
    id: 'inspect_file',
    title: 'طلب اطلاع على ملف القضية',
    category: 'محكمة',
    defaultOffice: 'قلم كتاب الدائرة المختصة',
    defaultCopies: 1,
    legalBasis: 'حق الخصوم ووكلائهم في الاطلاع على ملف الدعوى قبل الجلسة.',
    checklistDefaults: [
      'أصل التوكيل الرسمي + صورة',
      'كارنيه نقابة المحامين سارٍ',
      'دفتر ملاحظات لتدوين أرقام الصفحات والسطور للمرجعية',
      'التأكد من وجود الملف بقلم الكتاب قبل يوم الجلسة',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ / رئيس قلم كتاب ${caseFile.courtName || '........................'}
تحية طيبة وبعد،،،

مقدمه لسيادتكم الأستاذ / ${lawyer.fullName || '........................'} المحامي، برقم قيد (${lawyer.barNumber || '........'})، بصفتي وكيلاً عن السيد / ${primaryClientName(caseFile)}.

يرجى التكرم بتمكيني من الاطلاع على ملف القضية رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'})، المحدد لنظرها جلسة ${extra.sessionDate || '.... / .... / 202..'}، وذلك لبيان المستندات المقدمة وتحضير الدفاع اللازم.

وتفضلوا بقبول فائق الاحترام،،،`,
  },
  {
    id: 'official_certificate',
    title: 'طلب استخراج شهادة من الجدول / صورة رسمية',
    category: 'محكمة',
    defaultOffice: 'قلم الجدول والمحفوظات',
    defaultCopies: 2,
    legalBasis: 'ضوابط استخراج الشهادات والصور الرسمية من أقلام الجداول.',
    checklistDefaults: [
      'أصل التوكيل + صورة',
      'كارنيه المحاماة سارٍ',
      'طوابع/دمغات المحكمة (يُراجع الرسم الفعلي بقلم التقدير)',
      'بيان واضح لرقم القضية والسنة والمنطوق أو البيانات المطلوبة',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ / رئيس قلم جدول ${caseFile.courtName || '........................'}
تحية طيبة وبعد،،،

مقدمه لسيادتكم الأستاذ / ${lawyer.fullName || '........................'} المحامي (قيد رقم: ${lawyer.barNumber || '........'})، بصفتي وكيلاً عن السيد / ${primaryClientName(caseFile)}.

ألتمس من سيادتكم التكرم باستخراج: ${extra.certType || 'شهادة رسمية من الجدول ببيان ما تم في القضية وما انتهت إليه من قرارات أو أحكام'}، وذلك في القضية رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}).

الغرض من الشهادة: ${extra.purpose || 'تقديمها لجهة رسمية / لاستكمال إجراءات التقاضي'}.
وأتعهد بسداد الرسم القانوني المقرر.

وتفضلوا بقبول فائق الاحترام،،،`,
  },
  {
    id: 'permission_extract',
    title: 'طلب تصريح باستخراج مستند / إفادة رسمية',
    category: 'محكمة',
    defaultOffice: 'رئيس الدائرة المختصة',
    defaultCopies: 2,
    legalBasis: 'مبادئ الإثبات وتكليف الجهات الرسمية بتسليم صور أو إفادات ذات صلة بالنزاع.',
    checklistDefaults: [
      'صورة ضوئية من قرار المحكمة بالتصريح (بعد صدوره)',
      'أصل التوكيل + صورة',
      'الرسوم المقررة للجهة المطلوب منها الإفادات',
      'خطاب التغطية موجهاً للجهة الإدارية المختصة',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ المستشار / رئيس الدائرة ${caseFile.circuit || '........'} — ${caseFile.courtName || '........................'}
تحية طيبة وبعد،،،

في الدعوى رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}) المقامة بين:
الطرف الأول: ${primaryClientName(caseFile)}
الطرف الثاني: ${opponentName(caseFile)}

يلتمس الطالب — بصفته وكيلاً عن ${primaryClientName(caseFile)} — من الهيئة الموقرة التصريح له باستخراج:
${extra.targetDoc || '................................................................'}
من جهة: ${extra.targetAuthority || '................................'}، لكونه مستنداً جوهرياً مؤثراً في وجه الفصل في الدعوى، وذلك مع استعداد الطالب لسداد الرسوم المقررة.

وتفضلوا بقبول فائق الاحترام،،،`,
  },
  {
    id: 'bail_release',
    title: 'طلب إخلاء سبيل / استبدال حبس احتياطي / كفالة',
    category: 'نيابة',
    defaultOffice: 'النيابة المختصة / قاضي المعارضات',
    defaultCopies: 2,
    legalBasis: 'قانون الإجراءات الجنائية رقم 150 لسنة 1950 (تُراجع المواد الحاكمة لمبررات الحبس الاحتياطي ومدده بحسب الجريمة).',
    checklistDefaults: [
      'أصل التوكيل الجنائي الخاص أو العام',
      'كارنيه المحاماة سارٍ',
      'مستندات ضمان محل الإقامة (إيصال مرافق حديث/عقد إيجار)',
      'مستندات العمل أو الدراسة للمتهم لإثبات انتفاء خشية الهرب',
      'شهادة بالحالة الصحية إن كان الطلب لظرف مرضي',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ / ${extra.addressee || 'رئيس النيابة الكلية / قاضي المعارضات المختص'}
تحية طيبة وبعد،،،

مقدمه لسيادتكم الأستاذ / ${lawyer.fullName || '........................'} المحامي (قيد: ${lawyer.barNumber || '........'})، بصفتي وكيلاً عن المتهم / ${primaryClientName(caseFile)}، في القضية رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}) — ${caseFile.courtName || '................'}.

يلتمس الدفاع التكرم بإخلاء سبيل المتهم بأي ضمان مالي أو شخصي تراه سيادتكم مناسباً، أو استبدال الحبس الاحتياطي بتدبير مناسب، وذلك للأسباب الواقعية والقانونية الآتية:
1) ثبوت محل إقامة معلوم للمتهم وعدم وجود خشية من الهرب أو التأثير في مجريات التحقيق.
2) ${extra.reasons || 'انتفاء مبررات الحبس الاحتياطي وفق الأوراق (يُستكمل بعد فحص المحاضر بدقة).'}.

وتفضلوا بقبول فائق الاحترام والتقدير،،،`,
  },
  {
    id: 'summons_notice',
    title: 'طلب إعلان خصم / إعادة إعلان',
    category: 'محضرين',
    defaultOffice: 'قلم محضري المحكمة المختصة',
    defaultCopies: 3,
    legalBasis: 'قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968 — قواعد الإعلان الصحيح.',
    checklistDefaults: [
      'عدد نسخ الإعلان (أصل + صورة لكل مُعلَن إليه + صورة للملف)',
      'عنوان صحيح ومحدّث ومفصّل للمُعلَن إليه',
      'سداد رسم الإعلان بمحكمة الاختصاص',
      'الاحتفاظ بإيصال قيد المحضرين ورقم القيد للمتابعة بالجلسة',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `إنه في يوم ............ الموافق .... / .... / 202..
بناءً على طلب السيد / ${primaryClientName(caseFile)}، ومحله المختار مكتب الأستاذ / ${lawyer.fullName || '........................'} المحامي — ${lawyer.officeAddress || '........................'}.

أنا محضر محكمة ........................ قد انتقلت وأعلنت:
السيد / ${extra.recipientName || opponentName(caseFile)}، المقيم في: ${extra.recipientAddress || '................................'}.

بأنه في الدعوى رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}) أمام ${caseFile.courtName || '................'}، المحدد لنظرها جلسة ${extra.sessionDate || '.... / .... / 202..'}، نُعلنكم بالآتي:
${extra.noticeContent || 'بالمثول أمام الدائرة المختصة في الموعد المحدد لسماع الحكم / لإتمام إعادة الإعلان القانوني.'}

ولأجل العلم،،،`,
  },
  {
    id: 'submit_documents',
    title: 'حافظة وطلب ضم مستندات',
    category: 'إثبات',
    defaultOffice: 'الدائرة المختصة / قلم الكتاب',
    defaultCopies: 2,
    legalBasis: 'قانون الإثبات في المواد المدنية والتجارية رقم 25 لسنة 1968.',
    checklistDefaults: [
      'أصول المستندات للمطابقة + صور واضحة للحافظة',
      'فهرس مرقّم ومؤرّخ لكل مستند داخل الحافظة',
      'تدوين صفة كل مستند وموجه إثباته بدقة',
      'إثبات تاريخ الإيداع وختم الاستلام على صورة المكتب',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `محكمة: ${caseFile.courtName || '........................'} — دائرة: ${caseFile.circuit || '........'}
حافظة مستندات مقدمة من الأستاذ / ${lawyer.fullName || '........................'} المحامي، وكيلاً عن السيد / ${primaryClientName(caseFile)}.
في القضية رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'}) — جلسة: ${extra.sessionDate || '.... / .... / 202..'}.

بيان المستندات المودعة بالحافظة:
${extra.docsList || '1) مستند رقم (1) — تاريخ: ..../..../202.. — وجه الاستدلال: ..............\n2) مستند رقم (2) — تاريخ: ..../..../202.. — وجه الاستدلال: ..............'}

إجمالي عدد المستندات بالحافظة: ${extra.docsCount || '....'} مستنداً.`,
  },
  {
    id: 'adjourn_witnesses',
    title: 'طلب تأجيل وسماع شهود / إحالة للتحقيق',
    category: 'إثبات',
    defaultOffice: 'هيئة المحكمة الموقرة',
    defaultCopies: 1,
    legalBasis: 'سلطة محكمة الموضوع في إجابة طلب التحقيق وسماع شهود الإثبات والنفي.',
    checklistDefaults: [
      'بيان واضح للوقائع المراد إثباتها بشهادة الشهود',
      'أسماء وعناوين الشهود المطلوب سماعهم أو إعلانهم',
      'مراجعة ما إذا كان الإثبات بالبينة جائزاً قانوناً في موضوع الدعوى',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `السيد الأستاذ المستشار / رئيس الدائرة ${caseFile.circuit || '........'} — ${caseFile.courtName || '........................'}
تحية طيبة وبعد،،،

في الدعوى رقم (${caseFile.caseNumber || '....'}) لسنة (${caseFile.caseYear || '....'})، يلتمس الأستاذ / ${lawyer.fullName || '........................'} المحامي — وكيلاً عن ${primaryClientName(caseFile)} — التكرم بالتصريح بتأجيل نظر الدعوى وإحالتها للتحقيق لسماع شهادة شهود الواقعة، وذلك لإثبات:
${extra.factsToProve || '................................................................'}

بيانات الشهود المقترحين: ${extra.witnessNames || '................................'}.

وتفضلوا بقبول فائق الاحترام،،،`,
  },
  {
    id: 'formal_warning',
    title: 'إنذار رسمي على يد محضر',
    category: 'محضرين',
    defaultOffice: 'قلم محضري محل إقامة المُنذَر إليه',
    defaultCopies: 3,
    legalBasis: 'قانون المرافعات المدنية والتجارية رقم 13 لسنة 1968 — الإعذار والتنبيه الرسمي.',
    checklistDefaults: [
      'أصل الإنذار + صورتان للمحضرين + صورة لإرفاقها بملف القضية',
      'عنوان دقيق ومُتحقَّق منه للمُنذَر إليه',
      'صياغة واضحة للمطلوب والمهلة القانونية الممنوحة قبل رفع الدعوى',
      'سداد رسم الإعلان والحصول على رقم القيد وتاريخ التسليم',
    ],
    buildBody: ({ caseFile, lawyer, extra }) =>
      `إنذار رسمي على يد محضر
إنه في يوم ............ الموافق .... / .... / 202..
بناءً على طلب السيد / ${primaryClientName(caseFile)}، ومحله المختار مكتب الأستاذ / ${lawyer.fullName || '........................'} المحامي — ${lawyer.officeAddress || '........................'}.

أنا محضر محكمة ........................ قد انتقلت وأعلنت:
السيد / ${extra.recipientName || opponentName(caseFile)}، المقيم في: ${extra.recipientAddress || '................................'}.

الموضوع:
${extra.warningBody || caseFile.subject || '................................................................'}

بناءً عليه،،،
يُنذركم الطالب بضرورة تنفيذ المطلوب المبيَّن أعلاه خلال مهلة (${extra.graceDays || '7 أيام'}) من تاريخ استلام هذا الإنذار، وإلا سيضطر الطالب لاتخاذ كافة الإجراءات القانونية والقضائية اللازمة مع حفظ كافة الحقوق الأخرى.

ولأجل العلم،،،`,
  },
];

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
    `مكتب الأستاذ ${lawyer.fullName || '........................'} — المحامي`,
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
