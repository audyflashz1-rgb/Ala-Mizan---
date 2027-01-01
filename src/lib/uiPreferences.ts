export type UiFontChoice = 'ibm_plex' | 'cairo' | 'noto' | 'amiri';

const STORAGE_KEY = 'ala_mizan_ui_font_v1';

export interface UiFontOption {
  id: UiFontChoice;
  label: string;
  description: string;
  sampleFamily: string;
}

export const UI_FONT_OPTIONS: UiFontOption[] = [
  {
    id: 'ibm_plex',
    label: 'IBM Plex Sans Arabic (المُوصى به)',
    description: 'الأوضح والأكثر اتزاناً في تطبيقات المحاماة والقانون والشاشات الصغيرة.',
    sampleFamily: '"IBM Plex Sans Arabic", sans-serif',
  },
  {
    id: 'cairo',
    label: 'Cairo — كايرو',
    description: 'خط أعرض وأثقل بصرياً ومنتشر جداً على هواتف أندرويد في مصر.',
    sampleFamily: '"Cairo", sans-serif',
  },
  {
    id: 'noto',
    label: 'Noto Sans Arabic',
    description: 'محايد وهادئ ومريح جداً لقراءة المواد القانونية والنصوص الطويلة.',
    sampleFamily: '"Noto Sans Arabic", sans-serif',
  },
  {
    id: 'amiri',
    label: 'Amiri — نسخ كلاسيكي',
    description: 'طابع الورق القضائي التقليدي (يُعرض بوزن أثقل للوضوح على الشاشة).',
    sampleFamily: '"Amiri", Georgia, serif',
  },
];

export function getStoredUiFont(): UiFontChoice {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'ibm_plex' || val === 'cairo' || val === 'noto' || val === 'amiri') {
      return val;
    }
  } catch {
    // ignore storage access issues
  }
  return 'ibm_plex';
}

export function applyUiFont(choice: UiFontChoice): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.uiFont = choice;
  }
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // ignore storage access issues
  }
}

export function initStoredUiFont(): void {
  const choice = getStoredUiFont();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.uiFont = choice;
  }
}
