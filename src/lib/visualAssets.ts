import artAdminColumns from '../assets/images/art_admin_columns_1798741884850.jpg';
import artCalculatorsHourglass from '../assets/images/art_calculators_hourglass_1798741886350.jpg';
import artEnforcementGavel from '../assets/images/art_enforcement_gavel_1798741882504.jpg';
import artLaborIndustry from '../assets/images/art_labor_industry_1798741884291.jpg';
import artProceduralRequests from '../assets/images/art_procedural_requests_1798741884268.jpg';
import artVaultArchive from '../assets/images/art_vault_archive_1798741884347.jpg';
import catCivilImg from '../assets/images/claims_cat_civil_1798727070499.jpg';
import catCompaniesImg from '../assets/images/claims_cat_companies_1798727071474.jpg';
import catCriminalImg from '../assets/images/claims_cat_criminal_1798727070414.jpg';
import catFamilyImg from '../assets/images/claims_cat_family_1798727070913.jpg';
import type { LegislationSector } from '../types/legislation';

export type GoldMotifKey =
  | 'rent_real_estate'
  | 'tax_finance'
  | 'search_loupe'
  | 'cloud_sync'
  | 'team_seals'
  | 'experience_books'
  | 'profile_pen'
  | 'new_case_folio'
  | 'portfolio_binder'
  | 'checker_shield'
  | 'jurisdiction_scale'
  | 'deadlines_clock'
  | 'fees_stamp'
  | 'inheritance_tree'
  | 'environment'
  | 'health'
  | 'education'
  | 'banking'
  | 'telecom'
  | 'nationality'
  | 'customs'
  | 'ngos'
  | 'public_authorities'
  | 'criminal_fallback'
  | 'civil_fallback'
  | 'family_fallback'
  | 'companies_fallback'
  | 'procedural_fallback'
  | 'labor_fallback'
  | 'enforcement_fallback'
  | 'admin_fallback'
  | 'vault_fallback'
  | 'calculators_fallback';

export type ArtworkKey =
  | 'criminal'
  | 'civil'
  | 'family'
  | 'companies'
  | 'procedural'
  | 'labor'
  | 'enforcement'
  | 'admin'
  | 'vault'
  | 'calculators';

export interface VisualArtworkSpec {
  image?: string;
  motif: GoldMotifKey;
  alt: string;
}

export const ARTWORK_MAP: Record<ArtworkKey, VisualArtworkSpec> = {
  criminal: {
    image: catCriminalImg,
    motif: 'criminal_fallback',
    alt: 'منحوتة ذهبية مطفية تمثل القضاء الجنائي',
  },
  civil: {
    image: catCivilImg,
    motif: 'civil_fallback',
    alt: 'منحوتة ذهبية مطفية تمثل الدعاوى المدنية',
  },
  family: {
    image: catFamilyImg,
    motif: 'family_fallback',
    alt: 'منحوتة ذهبية مطفية تمثل الأحوال الشخصية',
  },
  companies: {
    image: catCompaniesImg,
    motif: 'companies_fallback',
    alt: 'منحوتة ذهبية مطفية تمثل الشركات والمنازعات التجارية',
  },
  procedural: {
    image: artProceduralRequests,
    motif: 'procedural_fallback',
    alt: 'منحوتة ذهبية مطفية لصحيفة وختم شمعي وقلم حبر',
  },
  labor: {
    image: artLaborIndustry,
    motif: 'labor_fallback',
    alt: 'منحوتة ذهبية مطفية تمثل قضايا العمل والصناعة',
  },
  enforcement: {
    image: artEnforcementGavel,
    motif: 'enforcement_fallback',
    alt: 'منحوتة ذهبية مطفية لمطرقة قاضٍ وختم تنفيذ',
  },
  admin: {
    image: artAdminColumns,
    motif: 'admin_fallback',
    alt: 'منحوتة ذهبية مطفية لأعمدة القضاء الإداري',
  },
  vault: {
    image: artVaultArchive,
    motif: 'vault_fallback',
    alt: 'منحوتة ذهبية مطفية لخزينة مستندات ومفتاح وأرشيف',
  },
  calculators: {
    image: artCalculatorsHourglass,
    motif: 'calculators_fallback',
    alt: 'منحوتة ذهبية مطفية لساعة رملية وفرجار لقياس المواعيد',
  },
};

export const LEGISLATION_SECTOR_VISUALS: Record<LegislationSector, VisualArtworkSpec> = {
  criminal: ARTWORK_MAP.criminal,
  civil_procedural: ARTWORK_MAP.civil,
  family: ARTWORK_MAP.family,
  advocacy_judiciary_admin: ARTWORK_MAP.admin,
  commercial_economic: ARTWORK_MAP.companies,
  labor_insurance: ARTWORK_MAP.labor,
  tax_finance: {
    motif: 'tax_finance',
    alt: 'منحوتة ذهبية تمثل الضرائب والمالية العامة',
  },
  rent_real_estate: {
    motif: 'rent_real_estate',
    alt: 'منحوتة ذهبية تمثل الإيجارات والعقارات',
  },
  environment: {
    motif: 'environment',
    alt: 'منحوتة ذهبية تمثل تشريعات البيئة',
  },
  health: {
    motif: 'health',
    alt: 'منحوتة ذهبية تمثل التشريعات الصحية',
  },
  education: {
    motif: 'education',
    alt: 'منحوتة ذهبية تمثل تشريعات التعليم',
  },
  banking_insurance: {
    motif: 'banking',
    alt: 'منحوتة ذهبية تمثل البنوك والتأمين والرقابة المالية',
  },
  telecom_data: {
    motif: 'telecom',
    alt: 'منحوتة ذهبية تمثل الاتصالات وحماية البيانات',
  },
  nationality: {
    motif: 'nationality',
    alt: 'منحوتة ذهبية تمثل الجنسية والإقامة',
  },
  customs: {
    motif: 'customs',
    alt: 'منحوتة ذهبية تمثل الجمارك والتجارة الخارجية',
  },
  ngos_associations: {
    motif: 'ngos',
    alt: 'منحوتة ذهبية تمثل الجمعيات والعمل الأهلي',
  },
  public_authorities: {
    motif: 'public_authorities',
    alt: 'منحوتة ذهبية تمثل الهيئات العامة',
  },
};

export const DASHBOARD_ACTION_VISUALS: Record<string, VisualArtworkSpec> = {
  'new-case': {
    motif: 'new_case_folio',
    alt: 'ملف قضائي ذهبي لتسجيل قضية جديدة',
  },
  vault: ARTWORK_MAP.vault,
  library: ARTWORK_MAP.civil,
  legislation: ARTWORK_MAP.admin,
  'unified-form': ARTWORK_MAP.procedural,
  portfolio: {
    motif: 'portfolio_binder',
    alt: 'حافظة مستندات قضائية بفهرس ذهبي',
  },
  sessions: ARTWORK_MAP.calculators,
  calculators: {
    motif: 'checker_shield',
    alt: 'درع فحص إجرائي وميزان حسابات قانونية',
  },
  search: {
    motif: 'search_loupe',
    alt: 'عدسة بحث ذهبية داخل ملفات المكتب',
  },
};

export const CALCULATOR_TAB_VISUALS = {
  prefiling: { motif: 'checker_shield' as GoldMotifKey, alt: 'بوابة الفحص الإجرائي' },
  deadlines: { image: artCalculatorsHourglass, motif: 'deadlines_clock' as GoldMotifKey, alt: 'مواعيد الطعن والمدد' },
  jurisdiction: { image: artEnforcementGavel, motif: 'jurisdiction_scale' as GoldMotifKey, alt: 'الاختصاص القيمي' },
  fees: { motif: 'fees_stamp' as GoldMotifKey, alt: 'تقدير الرسوم القضائية' },
  inheritance: { motif: 'inheritance_tree' as GoldMotifKey, alt: 'المواريث المبسطة' },
};

export const TOOLS_TAB_VISUALS = {
  sync: { motif: 'cloud_sync' as GoldMotifKey, alt: 'المزامنة والتخزين' },
  library: { motif: 'experience_books' as GoldMotifKey, alt: 'مكتبة الخبرة' },
  backup: { image: artVaultArchive, motif: 'vault_fallback' as GoldMotifKey, alt: 'النسخ الاحتياطي المشفّر' },
  team: { motif: 'team_seals' as GoldMotifKey, alt: 'الشريك والمتدرب' },
  profile: { motif: 'profile_pen' as GoldMotifKey, alt: 'المحامي والإجازات والخطوط' },
};
