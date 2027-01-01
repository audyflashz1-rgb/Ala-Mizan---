import type {
  ArticleRevision,
  ArticleStatus,
  LegislationArticle,
  LegislationInstrumentKind,
  LegislationRecord,
  LegislationSector,
  LegislationStatus,
  LegislationUserState,
} from '../types/legislation';

export function createEmptyLegislationUserState(): LegislationUserState {
  return {
    favoriteLawIds: [],
    bookmarkedArticles: [],
    articleNotes: {},
    recentlyRead: [],
    customLaws: [],
    customRevisions: {},
    approvedOverrides: {},
    updateLog: [],
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeLegislationUserState(
  input?: Partial<LegislationUserState> | null,
): LegislationUserState {
  const base = createEmptyLegislationUserState();
  if (!input || typeof input !== 'object') return base;
  return {
    favoriteLawIds: Array.isArray(input.favoriteLawIds)
      ? Array.from(new Set(input.favoriteLawIds.filter((x): x is string => typeof x === 'string')))
      : [],
    bookmarkedArticles: Array.isArray(input.bookmarkedArticles) ? input.bookmarkedArticles : [],
    articleNotes:
      input.articleNotes && typeof input.articleNotes === 'object' ? input.articleNotes : {},
    recentlyRead: Array.isArray(input.recentlyRead) ? input.recentlyRead.slice(0, 20) : [],
    customLaws: Array.isArray(input.customLaws) ? input.customLaws : [],
    customRevisions:
      input.customRevisions && typeof input.customRevisions === 'object'
        ? input.customRevisions
        : {},
    approvedOverrides:
      input.approvedOverrides && typeof input.approvedOverrides === 'object'
        ? input.approvedOverrides
        : {},
    updateLog: Array.isArray(input.updateLog) ? input.updateLog.slice(0, 120) : [],
    updatedAt: input.updatedAt || base.updatedAt,
  };
}

/**
 * Deterministic status calculation based on official dates without guessing.
 * Guarantees Law 174/2025 remains `upcoming` until 2027-10-01.
 */
export function resolveEffectiveStatus(
  law: LegislationRecord,
  todayIso = new Date().toISOString().slice(0, 10),
): LegislationStatus {
  if (law.baseStatus === 'needs_review') return 'needs_review';
  if (law.baseStatus === 'repealed') return 'repealed';
  if (law.repealDate && todayIso >= law.repealDate) return 'repealed';
  if (law.effectiveDate && todayIso < law.effectiveDate) return 'upcoming';
  if (law.baseStatus === 'upcoming' && !law.effectiveDate) return 'upcoming';
  if (law.baseStatus === 'active_deferred_repeal') return 'active_deferred_repeal';
  return 'active';
}

/**
 * Merges bundled catalog laws with user-imported custom laws, custom revisions,
 * and manual review approval overrides while NEVER deleting original texts.
 */
export function mergeCatalogWithUserState(
  catalog: LegislationRecord[],
  userState: LegislationUserState,
): LegislationRecord[] {
  const byId = new Map<string, LegislationRecord>();

  const applyOverlays = (law: LegislationRecord): LegislationRecord => {
    const revMap = userState.customRevisions[law.id];
    const override = userState.approvedOverrides[law.id];
    const articles = law.articles.map((art) => {
      const extraRevs = revMap?.[art.id] || [];
      if (extraRevs.length === 0) return art;
      const seenIds = new Set(art.revisions.map((r) => r.id));
      const mergedRevs = [
        ...art.revisions,
        ...extraRevs.filter((r) => !seenIds.has(r.id)),
      ].sort((a, b) => (a.effectiveDate || a.publishedDate).localeCompare(b.effectiveDate || b.publishedDate));
      return {
        ...art,
        revisions: mergedRevs,
      };
    });
    return {
      ...law,
      articles,
      contentStatus: override ? override.contentStatus : law.contentStatus,
      reviewMeta: override ? override.reviewMeta : law.reviewMeta,
      lastReviewedAt: override ? override.reviewMeta.approvedAt.slice(0, 10) : law.lastReviewedAt,
    };
  };

  for (const item of catalog) {
    byId.set(item.id, applyOverlays(item));
  }
  for (const custom of userState.customLaws) {
    const existing = byId.get(custom.id);
    if (!existing) {
      byId.set(custom.id, applyOverlays({ ...custom, isCustom: true }));
    } else {
      // Attach imported articles onto the indexed catalog record without erasing official metadata
      const mergedArticles = custom.articles.length > 0 ? custom.articles : existing.articles;
      byId.set(
        custom.id,
        applyOverlays({
          ...existing,
          contentStatus:
            custom.contentStatus === 'imported_approved'
              ? 'imported_approved'
              : 'imported_pending_review',
          articles: mergedArticles,
          reviewMeta: custom.reviewMeta || existing.reviewMeta,
          updatedAt: custom.updatedAt || existing.updatedAt,
        }),
      );
    }
  }
  return Array.from(byId.values());
}

export interface EffectiveArticleView {
  text: string;
  effectiveStatus: ArticleStatus;
  activeRevision: ArticleRevision | null;
  pendingRevisionsCount: number;
  upcomingRevisionsCount: number;
}

export function resolveEffectiveArticleText(
  article: LegislationArticle,
  todayIso = new Date().toISOString().slice(0, 10),
): EffectiveArticleView {
  let pendingRevisionsCount = 0;
  let upcomingRevisionsCount = 0;
  const applicable: ArticleRevision[] = [];

  for (const rev of article.revisions) {
    if (rev.reviewStatus === 'pending_review') {
      pendingRevisionsCount++;
      continue;
    }
    if (rev.effectiveDate && todayIso < rev.effectiveDate) {
      upcomingRevisionsCount++;
      continue;
    }
    applicable.push(rev);
  }

  if (applicable.length === 0) {
    return {
      text: article.originalText,
      effectiveStatus: article.status,
      activeRevision: null,
      pendingRevisionsCount,
      upcomingRevisionsCount,
    };
  }

  const sorted = [...applicable].sort((a, b) =>
    (a.effectiveDate || a.publishedDate).localeCompare(b.effectiveDate || b.publishedDate),
  );
  const latest = sorted[sorted.length - 1];
  let effectiveStatus: ArticleStatus = article.status;
  if (latest.action === 'amend') effectiveStatus = 'amended';
  else if (latest.action === 'replace') effectiveStatus = 'replaced';
  else if (latest.action === 'repeal') effectiveStatus = 'repealed';
  else if (latest.action === 'add') effectiveStatus = 'added';

  return {
    text: latest.newText || article.originalText,
    effectiveStatus,
    activeRevision: latest,
    pendingRevisionsCount,
    upcomingRevisionsCount,
  };
}

/**
 * Normalize Arabic digits & diacritics for accurate article / keyword search.
 */
export function normalizeArabicSearch(text: string): string {
  return (text || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

export function extractDirectArticleNumber(rawQuery: string): string | null {
  const norm = normalizeArabicSearch(rawQuery);
  if (!norm) return null;
  const m = norm.match(/^(?:ال)?ماد[هة]\s*(?:\()?\s*(\d+(?:\s*مكرر(?:ا|اً)?)?)\s*(?:\))?$/u);
  if (m) return m[1].replace(/\s+/g, ' ').trim();
  if (/^\d+(?:\s*مكرر(?:ا|اً)?)?$/u.test(norm)) return norm.replace(/\s+/g, ' ').trim();
  return null;
}

export interface SearchFilters {
  status?: LegislationStatus | 'all';
  sector?: LegislationSector | 'all';
  instrument?: LegislationInstrumentKind | 'all';
}

export interface LawSearchMatch {
  law: LegislationRecord;
  effectiveStatus: LegislationStatus;
  matchedArticles: LegislationArticle[];
  matchKind: 'metadata' | 'article_number' | 'article_text' | 'all';
}

export function searchLegislationIndex(
  laws: LegislationRecord[],
  rawQuery: string,
  filters: SearchFilters = {},
  todayIso = new Date().toISOString().slice(0, 10),
): LawSearchMatch[] {
  const qNorm = normalizeArabicSearch(rawQuery);
  const targetArt = extractDirectArticleNumber(rawQuery);
  const results: LawSearchMatch[] = [];

  for (const law of laws) {
    const effectiveStatus = resolveEffectiveStatus(law, todayIso);
    if (filters.status && filters.status !== 'all' && effectiveStatus !== filters.status) {
      continue;
    }
    if (filters.sector && filters.sector !== 'all' && law.sector !== filters.sector) {
      continue;
    }
    if (filters.instrument && filters.instrument !== 'all' && law.instrumentKind !== filters.instrument) {
      continue;
    }

    if (!qNorm) {
      results.push({ law, effectiveStatus, matchedArticles: [], matchKind: 'all' });
      continue;
    }

    const metaHay = normalizeArabicSearch(
      `${law.title} ${law.shortTitle || ''} ${law.lawNumber} ${law.lawYear} ${law.lawNumber}/${law.lawYear} ${law.summary} ${(law.tags || []).join(' ')} ${law.gazetteRef || ''}`,
    );
    const metaHit = metaHay.includes(qNorm);

    const matchedArticles = law.articles.filter((art) => {
      if (targetArt) {
        const artNumNorm = normalizeArabicSearch(art.number).replace(/[()]/g, '').trim();
        if (artNumNorm === targetArt || artNumNorm.startsWith(`${targetArt} `)) return true;
      }
      const artHay = normalizeArabicSearch(
        `${art.number} ${art.title || ''} ${art.chapter || ''} ${art.originalText} ${art.revisions.map((r) => r.newText).join(' ')}`,
      );
      return artHay.includes(qNorm);
    });

    if (metaHit || matchedArticles.length > 0) {
      results.push({
        law,
        effectiveStatus,
        matchedArticles,
        matchKind: targetArt && matchedArticles.length > 0
          ? 'article_number'
          : matchedArticles.length > 0
            ? 'article_text'
            : 'metadata',
      });
    }
  }

  return results;
}

/**
 * Parses pasted or uploaded official .txt / .md text into structured articles and chapters.
 * Supports lines like "الباب الأول", "الفصل الثاني", "مادة (1)", "المادة 2 مكرر", "(المادة الأولى)".
 */
export function parseOfficialLawText(rawText: string): LegislationArticle[] {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  let currentChapter = '';
  let currentSection = '';
  const articles: LegislationArticle[] = [];
  let current: LegislationArticle | null = null;
  let seq = 1;

  const chapterRe = /^\s*(?:الباب|الكتاب)\s+[^\n]{1,120}$/u;
  const sectionRe = /^\s*(?:الفصل|الفرع)\s+[^\n]{1,120}$/u;
  const articleRe = /^\s*[*#\-•>\s]*(?:\(\s*)?(?:ال)?ماد[هة]\s*(?:\()?\s*([0-9٠-٩]+(?:\s*مكرر(?:اً|ا)?(?:\s*[0-9٠-٩]+)?)?|الأول[ىي]|الثاني[ةه]|الثالث[ةه]|الرابع[ةه]|الخامس[ةه]|السادس[ةه]|السابع[ةه]|الثامن[ةه]|التاسع[ةه]|العاشر[ةه])\s*(?:\))?\s*[:\-–—]?\s*(.*)$/u;

  const flush = () => {
    if (current) {
      current.originalText = current.originalText.trim();
      if (current.originalText) articles.push(current);
      current = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (current) current.originalText += '\n';
      continue;
    }
    if (chapterRe.test(line)) {
      flush();
      currentChapter = line;
      currentSection = '';
      continue;
    }
    if (sectionRe.test(line)) {
      flush();
      currentSection = line;
      continue;
    }
    const artMatch = line.match(articleRe);
    if (artMatch) {
      flush();
      const num = artMatch[1].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
      const rest = (artMatch[2] || '').trim();
      current = {
        id: `imp_art_${seq++}_${num.replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '_')}`,
        number: num,
        chapter: currentChapter || undefined,
        section: currentSection || undefined,
        originalText: rest,
        revisions: [],
        status: 'original',
        sourceVerified: false,
      };
      continue;
    }
    if (current) {
      current.originalText += (current.originalText ? '\n' : '') + line;
    }
  }
  flush();
  return articles;
}

export function parseJsonLawImport(rawJson: string): {
  title: string;
  lawNumber: string;
  lawYear: string;
  sector?: LegislationSector;
  instrumentKind?: LegislationInstrumentKind;
  publishedDate?: string;
  effectiveDate?: string;
  gazetteRef?: string;
  articles: LegislationArticle[];
} {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('بنية ملف JSON غير صالحة.');
  }
  const title = typeof parsed.title === 'string' ? parsed.title.trim() : '';
  const lawNumber = String(parsed.lawNumber || '').trim();
  const lawYear = String(parsed.lawYear || '').trim();
  const rawArticles = Array.isArray(parsed.articles) ? parsed.articles : [];
  if (!title || rawArticles.length === 0) {
    throw new Error('يجب أن يحتوي ملف JSON على اسم القانون (title) وقائمة مواد غير فارغة (articles).');
  }
  const articles: LegislationArticle[] = rawArticles.map((item, idx) => {
    const rec = item as Record<string, unknown>;
    const num = String(rec.number || idx + 1).trim();
    const text = String(rec.originalText || rec.text || '').trim();
    if (!text) {
      throw new Error(`المادة رقم «${num}» فارغة داخل الملف.`);
    }
    return {
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `imp_${idx + 1}_${num}`,
      number: num,
      title: typeof rec.title === 'string' ? rec.title.trim() : undefined,
      chapter: typeof rec.chapter === 'string' ? rec.chapter.trim() : undefined,
      section: typeof rec.section === 'string' ? rec.section.trim() : undefined,
      isIssuanceArticle: Boolean(rec.isIssuanceArticle),
      originalText: text,
      revisions: Array.isArray(rec.revisions) ? (rec.revisions as ArticleRevision[]) : [],
      status: 'original',
      sourceVerified: false,
    };
  });
  return {
    title,
    lawNumber,
    lawYear,
    sector: typeof parsed.sector === 'string' ? (parsed.sector as LegislationSector) : undefined,
    instrumentKind:
      typeof parsed.instrumentKind === 'string'
        ? (parsed.instrumentKind as LegislationInstrumentKind)
        : undefined,
    publishedDate: typeof parsed.publishedDate === 'string' ? parsed.publishedDate : undefined,
    effectiveDate: typeof parsed.effectiveDate === 'string' ? parsed.effectiveDate : undefined,
    gazetteRef: typeof parsed.gazetteRef === 'string' ? parsed.gazetteRef : undefined,
    articles,
  };
}

/**
 * Non-destructive merge for AES-GCM backup restore:
 * keeps every existing note, favorite, bookmark, custom law, and revision without ever deleting history.
 */
export function mergeLegislationUserStates(
  local: LegislationUserState,
  incoming?: Partial<LegislationUserState> | null,
): LegislationUserState {
  if (!incoming) return normalizeLegislationUserState(local);
  const inc = normalizeLegislationUserState(incoming);

  const favs = Array.from(new Set([...local.favoriteLawIds, ...inc.favoriteLawIds]));

  const bmMap = new Map(local.bookmarkedArticles.map((b) => [b.key, b]));
  for (const b of inc.bookmarkedArticles) {
    if (!bmMap.has(b.key)) bmMap.set(b.key, b);
  }

  const notes = { ...local.articleNotes };
  for (const [k, note] of Object.entries(inc.articleNotes)) {
    const existing = notes[k];
    if (!existing || note.updatedAt > existing.updatedAt) {
      notes[k] = note;
    }
  }

  const recentMap = new Map<string, typeof local.recentlyRead[number]>();
  for (const r of [...local.recentlyRead, ...inc.recentlyRead]) {
    const prev = recentMap.get(r.lawId);
    if (!prev || r.readAt > prev.readAt) recentMap.set(r.lawId, r);
  }
  const recentlyRead = Array.from(recentMap.values())
    .sort((a, b) => b.readAt.localeCompare(a.readAt))
    .slice(0, 20);

  const lawMap = new Map(local.customLaws.map((l) => [l.id, l]));
  for (const l of inc.customLaws) {
    const existing = lawMap.get(l.id);
    if (!existing || (l.updatedAt || '') > (existing.updatedAt || '')) {
      lawMap.set(l.id, l);
    }
  }

  const customRevisions: LegislationUserState['customRevisions'] = { ...local.customRevisions };
  for (const [lawId, artMap] of Object.entries(inc.customRevisions)) {
    const targetLawMap = { ...(customRevisions[lawId] || {}) };
    for (const [artId, revs] of Object.entries(artMap)) {
      const existingRevs = targetLawMap[artId] || [];
      const seen = new Set(existingRevs.map((r) => r.id));
      targetLawMap[artId] = [...existingRevs, ...revs.filter((r) => !seen.has(r.id))];
    }
    customRevisions[lawId] = targetLawMap;
  }

  const approvedOverrides = { ...local.approvedOverrides };
  for (const [lawId, ov] of Object.entries(inc.approvedOverrides)) {
    const existing = approvedOverrides[lawId];
    if (!existing || ov.reviewMeta.approvedAt > existing.reviewMeta.approvedAt) {
      approvedOverrides[lawId] = ov;
    }
  }

  const logMap = new Map(local.updateLog.map((e) => [e.id, e]));
  for (const e of inc.updateLog) {
    if (!logMap.has(e.id)) logMap.set(e.id, e);
  }
  const updateLog = Array.from(logMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 120);

  return {
    favoriteLawIds: favs,
    bookmarkedArticles: Array.from(bmMap.values()),
    articleNotes: notes,
    recentlyRead,
    customLaws: Array.from(lawMap.values()),
    customRevisions,
    approvedOverrides,
    updateLog,
    updatedAt: new Date().toISOString(),
  };
}

export function formatArticleCitation(law: LegislationRecord, articleNumber: string): string {
  const lawLabel = law.lawNumber && law.lawYear
    ? `${law.shortTitle || law.title} رقم ${law.lawNumber} لسنة ${law.lawYear}`
    : law.title;
  return `مادة (${articleNumber}) من ${lawLabel}`;
}
