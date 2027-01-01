import { useMemo, useState } from 'react';
import { BookOpen, Briefcase, FolderOpen, Scale, Search, Users, X } from 'lucide-react';
import type { CaseFile, VaultDocumentRecord } from '../types/almizan';
import {
  LEGISLATION_SECTOR_LABELS,
  LEGISLATION_STATUS_SHORT,
  type LegislationUserState,
} from '../types/legislation';
import { CASE_TYPE_LABELS, DOCUMENT_CATEGORY_LABELS } from '../types/almizan';
import {
  ALL_CATALOG_ITEMS,
  LIBRARY_CATEGORY_LABELS,
  VERIFICATION_TIER_LABELS,
  normalizeVerificationTier,
} from '../lib/legalLibraryData';
import { FOUNDATIONAL_LEGISLATION_CATALOG } from '../lib/legislationCatalog';
import {
  mergeCatalogWithUserState,
  searchLegislationIndex,
} from '../lib/legislationEngine';

interface GlobalSearchModalProps {
  cases: CaseFile[];
  documents: VaultDocumentRecord[];
  legislationState: LegislationUserState;
  onClose: () => void;
  onSelectCase: (caseId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectLaw: (lawId: string) => void;
  onOpenVault: () => void;
}

export function GlobalSearchModal({
  cases,
  documents,
  legislationState,
  onClose,
  onSelectCase,
  onSelectTemplate,
  onSelectLaw,
  onOpenVault,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedCases = q
      ? cases.filter((c) => {
          const hay = `${c.caseNumber}/${c.caseYear} ${c.courtName} ${c.circuit} ${c.subject} ${c.parties.map((p) => p.name).join(' ')}`.toLowerCase();
          return hay.includes(q);
        })
      : cases.slice(0, 4);

    const matchedParties = q
      ? cases
          .flatMap((c) =>
            c.parties
              .filter((p) => p.name.toLowerCase().includes(q) || (p.phone || '').includes(q))
              .map((p) => ({ party: p, caseFile: c })),
          )
          .slice(0, 6)
      : [];

    const matchedDocs = q
      ? documents.filter((d) =>
          `${d.title} ${d.purpose} ${d.clientName} ${d.tags.join(' ')} ${DOCUMENT_CATEGORY_LABELS[d.category]}`
            .toLowerCase()
            .includes(q),
        )
      : documents.slice(0, 3);

    const matchedTemplates = q
      ? ALL_CATALOG_ITEMS.filter((t) =>
          `${t.title} ${t.summary} ${t.docKind} ${t.authority || ''} ${LIBRARY_CATEGORY_LABELS[t.category]}`
            .toLowerCase()
            .includes(q),
        )
      : ALL_CATALOG_ITEMS.slice(0, 4);

    const allLaws = mergeCatalogWithUserState(FOUNDATIONAL_LEGISLATION_CATALOG, legislationState);
    const matchedLaws = q
      ? searchLegislationIndex(allLaws, q).slice(0, 6)
      : searchLegislationIndex(allLaws.filter((l) => l.isFrequentlyUsed), '').slice(0, 4);

    return { matchedCases, matchedParties, matchedDocs, matchedTemplates, matchedLaws };
  }, [query, cases, documents, legislationState]);

  const totalCount =
    results.matchedCases.length +
    results.matchedParties.length +
    results.matchedDocs.length +
    results.matchedTemplates.length +
    results.matchedLaws.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث الشامل في آل ميزان"
      className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-12 sm:pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl gold-surface-card rounded-2xl border border-[#D4AF37]/40 overflow-hidden shadow-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[#D4AF37]/20 flex items-center gap-3">
          <Search className="w-5 h-5 text-[#F0CB68] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن قضية، موكل، مستند، نموذج، أو قانون مصري..."
            className="flex-1 bg-transparent text-sm sm:text-base text-[#F7F3E8] placeholder:text-[#8E8779] outline-none min-h-[40px]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="w-10 h-10 rounded-xl border border-[#D4AF37]/20 flex items-center justify-center text-[#C8BFA8] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5">
          {totalCount === 0 && (
            <p className="text-sm text-[#9E9788] py-8 text-center">
              لا توجد نتائج مطابقة لـ «{query}».
            </p>
          )}

          {results.matchedCases.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#F0CB68] flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5" />
                <span>القضايا ({results.matchedCases.length})</span>
              </p>
              <div className="space-y-1.5">
                {results.matchedCases.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCase(c.id);
                      onClose();
                    }}
                    className="w-full rounded-xl bg-[#0E0E12] hover:bg-[#191921] border border-[#D4AF37]/15 px-3.5 py-2.5 text-right space-y-0.5 min-h-[48px]"
                  >
                    <p className="text-xs font-bold text-[#F7F3E8] tabular-nums-ar">
                      قضية {c.caseNumber}/{c.caseYear} — {c.subject || CASE_TYPE_LABELS[c.caseType]}
                    </p>
                    <p className="text-[11px] text-[#9E9788]">{c.courtName || 'بدون محكمة'}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedParties.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#F0CB68] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>الموكلون والأطراف ({results.matchedParties.length})</span>
              </p>
              <div className="space-y-1.5">
                {results.matchedParties.map(({ party, caseFile }) => (
                  <button
                    key={party.id}
                    type="button"
                    onClick={() => {
                      onSelectCase(caseFile.id);
                      onClose();
                    }}
                    className="w-full rounded-xl bg-[#0E0E12] hover:bg-[#191921] border border-[#D4AF37]/15 px-3.5 py-2.5 text-right space-y-0.5 min-h-[48px]"
                  >
                    <p className="text-xs font-bold text-[#F7F3E8]">{party.name}</p>
                    <p className="text-[11px] text-[#9E9788] tabular-nums-ar">
                      قضية {caseFile.caseNumber}/{caseFile.caseYear} — {caseFile.courtName}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedDocs.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#F0CB68] flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>مستندات الخزينة ({results.matchedDocs.length})</span>
              </p>
              <div className="space-y-1.5">
                {results.matchedDocs.slice(0, 5).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      if (d.caseId) {
                        onSelectCase(d.caseId);
                      } else {
                        onOpenVault();
                      }
                      onClose();
                    }}
                    className="w-full rounded-xl bg-[#0E0E12] hover:bg-[#191921] border border-[#D4AF37]/15 px-3.5 py-2.5 text-right space-y-0.5 min-h-[48px]"
                  >
                    <p className="text-xs font-bold text-[#F7F3E8]">{d.title}</p>
                    <p className="text-[11px] text-[#9E9788] tabular-nums-ar">
                      {DOCUMENT_CATEGORY_LABELS[d.category]} · {d.versions.length} إصدار
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.matchedTemplates.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#F0CB68] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>نماذج الدعاوى ({results.matchedTemplates.length})</span>
              </p>
              <div className="space-y-1.5">
                {results.matchedTemplates.slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTemplate(t.id);
                      onClose();
                    }}
                    className="w-full rounded-xl bg-[#0E0E12] hover:bg-[#191921] border border-[#D4AF37]/15 px-3.5 py-2.5 text-right space-y-0.5 min-h-[48px]"
                  >
                    <p className="text-xs font-bold text-[#F7F3E8]">{t.title}</p>
                    <p className="text-[11px] text-[#9E9788]">
                      {LIBRARY_CATEGORY_LABELS[t.category]} · {t.docKind} ·{' '}
                      {VERIFICATION_TIER_LABELS[normalizeVerificationTier(t.verification)]}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
          {results.matchedLaws.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#F0CB68] flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5" />
                <span>التشريعات والقوانين المصرية ({results.matchedLaws.length})</span>
              </p>
              <div className="space-y-1.5">
                {results.matchedLaws.map(({ law, effectiveStatus, matchedArticles }) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => {
                      onSelectLaw(law.id);
                      onClose();
                    }}
                    className="w-full rounded-xl bg-[#0E0E12] hover:bg-[#191921] border border-[#D4AF37]/15 px-3.5 py-2.5 text-right space-y-0.5 min-h-[48px]"
                  >
                    <p className="text-xs font-bold text-[#F7F3E8] tabular-nums-ar">
                      {law.title}
                      {law.lawNumber && law.lawYear ? ` (${law.lawNumber}/${law.lawYear})` : ''}
                    </p>
                    <p className="text-[11px] text-[#9E9788]">
                      {LEGISLATION_STATUS_SHORT[effectiveStatus]} · {LEGISLATION_SECTOR_LABELS[law.sector]}
                      {matchedArticles.length > 0 ? ` · تطابق في ${matchedArticles.length} مادة` : ''}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
