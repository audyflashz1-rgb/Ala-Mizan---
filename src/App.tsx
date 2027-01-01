import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarDays,
  FileText,
  Home,
  Scale,
  Search,
  Shield,
  WifiOff,
} from 'lucide-react';
import type {
  BackupRecord,
  CaseFile,
  CaseType,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  StorageHealth,
  SyncConflictRecord,
  SyncEntityPayload,
  SyncLogEntry,
  SyncQueueItem,
  VaultDocumentRecord,
  VaultMeta,
  VaultSnapshot,
} from './types/almizan';
import type { LegislationUserState } from './types/legislation';
import {
  createEmptyLegislationUserState,
  normalizeLegislationUserState,
} from './lib/legislationEngine';
import { FOUNDATIONAL_LEGISLATION_CATALOG } from './lib/legislationCatalog';
import {
  DEFAULT_VAULT_META,
  addBackupRecord,
  appendSyncLog,
  buildSampleData,
  checkStorageHealth,
  clearAllLocalDataSafely,
  createInitialSnapshot,
  deleteDocumentBlobsForDocument,
  loadLocalState,
  requestPersistentStorage,
  saveLocalState,
  savePreRestoreSafetySnapshot,
  stripLawyerHonorific,
  uid,
} from './lib/storage';
import {
  type DecryptedBackupInspection,
  computeEntityCounts,

  mergeVaultSnapshots,
} from './lib/crypto';
import {
  auth,
  computeDriftReport,
  pullAllCloudData,
  pushSyncItem,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from './lib/firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { getOffenseFieldConfig, mergeCustomOffenseTypes } from './lib/caseRules';
import { ErrorBoundary } from './components/ErrorBoundary';
import { APP_BACKGROUND_SRC, AlaMizanWordmark, ScaleEmblem } from './components/GoldScaleBrand';
import { WelcomeScreen } from './components/WelcomeScreen';
import { DashboardView } from './components/DashboardView';
import { CasesView } from './components/CasesView';
import { CaseWorkspace } from './components/CaseWorkspace';
import { FormsView } from './components/FormsView';
import {
  DocumentPortfolioView,
  type PortfolioDocRow,
} from './components/DocumentPortfolioView';
import { DocumentVaultView } from './components/DocumentVaultView';
import { LegalLibraryView } from './components/LegalLibraryView';
import { LegislationLibraryView } from './components/LegislationLibraryView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { SessionsView } from './components/SessionsView';
import { CalculatorsView } from './components/CalculatorsView';
import { ToolsView } from './components/ToolsView';
import { type ConflictChoice, ConflictResolutionModal } from './components/SafetyDialogs';

type AppTab =
  | 'dashboard'
  | 'cases'
  | 'sessions'
  | 'forms'
  | 'portfolio'
  | 'vault'
  | 'library'
  | 'legislation'
  | 'calculators'
  | 'tools';

function AlaMizanApp() {
  const isOnline = useOnlineStatus();
  const prevOnlineRef = useRef(isOnline);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  // شاشة الترحيب تظهر أول مرة فقط لفتح أسرع (مع بقاء زر إعادة عرضها في الإعدادات)
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ala_mizan_welcome_seen_v1') !== '1';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [toolsInitialTab, setToolsInitialTab] = useState<'sync' | 'library' | 'backup' | 'team' | 'profile'>('sync');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [showCreateCaseModal, setShowCreateCaseModal] = useState(false);
  const [formsPreselectedCaseId, setFormsPreselectedCaseId] = useState<string | null>(null);
  const [libraryPreselectId, setLibraryPreselectId] = useState<string | null>(null);
  const [legislationPreselectId, setLegislationPreselectId] = useState<string | null>(null);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [portfolioPreload, setPortfolioPreload] = useState<{
    rows: PortfolioDocRow[];
    caseId?: string;
  } | null>(null);

  // Domain state (Offline-First Vault v2)
  const [snapshot, setSnapshot] = useState<VaultSnapshot>(createInitialSnapshot());
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);
  const [meta, setMeta] = useState<VaultMeta>(DEFAULT_VAULT_META);

  // Storage Health & Error visibility (zero fake success)
  const [storageHealth, setStorageHealth] = useState<StorageHealth>({
    supported: true,
    persisted: false,
    usageBytes: 0,
    quotaBytes: 0,
    usagePercent: 0,
    status: 'unknown',
    lastCheckedAt: new Date().toISOString(),
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  // Active Conflict Resolution Modal
  const [activeConflict, setActiveConflict] = useState<SyncConflictRecord | null>(null);

  // Auth & Cloud Sync state
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone?: 'normal' | 'error' } | null>(null);

  const notify = useCallback((msg: string, tone: 'normal' | 'error' = 'normal') => {
    setToast({ msg, tone });
  }, []);

  const logEvent = useCallback((entry: Omit<SyncLogEntry, 'id' | 'timestamp'>) => {
    setSyncLog((prev) => appendSyncLog(prev, entry));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === 'error' ? 5500 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Boot local IndexedDB v2 store + request persist + check storage quota
  useEffect(() => {
    let active = true;
    (async () => {
      const loaded = await loadLocalState();
      if (!active) return;
      setSnapshot(loaded.state.snapshot);
      setSyncQueue(loaded.state.syncQueue);
      setSyncLog(loaded.state.syncLog);
      setConflicts(loaded.state.conflicts);
      setMeta(loaded.state.meta);
      if (loaded.loadError) {
        setSaveError(loaded.loadError);
      }
      if (loaded.migratedFrom === 'v1_idb') {
        notify('تمت ترقية الخزنة المحلية بأمان إلى الإصدار الأحدث مع حفظ نسخة أمان داخلية.');
      } else if (loaded.migratedFrom === 'legacy_localstorage') {
        notify('تم استرداد بيانات قديمة وترحيلها بأمان إلى قاعدة البيانات المحلية.');
      }
      setHydrated(true);

      // Request durable persistent storage & check quota health
      await requestPersistentStorage();
      const health = await checkStorageHealth(loaded.loadError);
      if (active) setStorageHealth(health);
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  // Persist every local state change atomically with explicit error reporting (never silent)
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    isSavingRef.current = true;
    saveLocalState({ snapshot, syncQueue, syncLog, conflicts, meta }).then((res) => {
      isSavingRef.current = false;
      if (cancelled) return;
      if (!res.ok) {
        const msg = res.error || 'فشل الحفظ المحلي — لم يُحفظ آخر تعديل.';
        setSaveError(msg);
        notify(msg, 'error');
        checkStorageHealth(msg).then((h) => {
          if (!cancelled) setStorageHealth(h);
        });
      } else if (saveError) {
        setSaveError(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [snapshot, syncQueue, syncLog, conflicts, meta, hydrated]);

  // Warn before closing tab/app if a local write is in flight or critical save error exists
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isSavingRef.current || saveError) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveError]);

  // Monitor Firebase Auth & validate connection only when signed in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      if (fbUser && (typeof navigator === 'undefined' || navigator.onLine)) {
        void testConnection();
      }
    });
    return unsub;
  }, []);

  const refreshStorageHealth = useCallback(async () => {
    const h = await checkStorageHealth(saveError || undefined);
    setStorageHealth(h);
    notify(
      h.status === 'critical'
        ? 'تحذير: مساحة التخزين في وضع حرج!'
        : h.persisted
          ? 'التخزين المحلي ثابت وسليم.'
          : 'تم تحديث فحص مساحة التخزين.',
    );
  }, [saveError, notify]);

  const handleRequestPersist = useCallback(async () => {
    const res = await requestPersistentStorage();
    const h = await checkStorageHealth(saveError || undefined);
    setStorageHealth(h);
    notify(
      res.persisted
        ? 'تم تفعيل التثبيت الدائم للتخزين المحلي بنجاح.'
        : 'لم يمنح المتصفح صلاحية التثبيت الدائم حالياً — احرص على حفظ نسخ مشفّرة دورية.',
    );
  }, [saveError, notify]);

  const enqueueSync = useCallback(
    (
      entityType: SyncQueueItem['entityType'],
      entityId: string,
      operation: SyncQueueItem['operation'],
      label: string,
      baseUpdatedAt?: string,
      baseRevision?: number,
    ) => {
      const now = new Date().toISOString();
      setSyncQueue((prev) => {
        const filtered = prev.filter(
          (i) => !(i.entityType === entityType && i.entityId === entityId && i.status === 'pending'),
        );
        return [
          {
            id: uid('sq'),
            entityType,
            entityId,
            operation,
            label,
            status: 'pending' as const,
            retryCount: 0,
            baseUpdatedAt,
            baseRevision,
            createdAt: now,
            updatedAt: now,
          },
          ...filtered,
        ].slice(0, 300);
      });
    },
    [],
  );

  // Domain mutators (all increment revision & enqueue sync cleanly)
  const handleSaveCase = (caseFile: CaseFile) => {
    const existing = snapshot.cases.find((c) => c.id === caseFile.id);
    const nextCase: CaseFile = {
      ...caseFile,
      revision: Math.max(caseFile.revision || 0, (existing?.revision || 0) + (existing ? 1 : 1)),
      lastSyncedUpdatedAt: existing?.lastSyncedUpdatedAt || caseFile.lastSyncedUpdatedAt,
      syncState: 'pending',
    };
    setSnapshot((prev) => {
      const exists = prev.cases.some((c) => c.id === nextCase.id);
      return {
        ...prev,
        cases: exists
          ? prev.cases.map((c) => (c.id === nextCase.id ? nextCase : c))
          : [nextCase, ...prev.cases],
      };
    });
    enqueueSync(
      'case',
      nextCase.id,
      'upsert',
      `قضية ${nextCase.caseNumber}/${nextCase.caseYear}`,
      nextCase.lastSyncedUpdatedAt,
      existing?.revision,
    );
    notify(
      saveError
        ? 'تحذير: تعذّر التأكد من الحفظ المحلي — راجع شريط التحذير.'
        : 'تم إدراج ملف القضية للحفظ المحلي والمزامنة.',
      saveError ? 'error' : 'normal',
    );
  };

  const handleDeleteCase = (caseId: string) => {
    const target = snapshot.cases.find((c) => c.id === caseId);
    const linkedSessions = snapshot.sessions.filter((s) => s.caseId === caseId);
    setSnapshot((prev) => ({
      ...prev,
      cases: prev.cases.filter((c) => c.id !== caseId),
      sessions: prev.sessions.filter((s) => s.caseId !== caseId),
    }));
    if (selectedCaseId === caseId) setSelectedCaseId(null);
    if (target) {
      enqueueSync('case', caseId, 'delete', `حذف قضية ${target.caseNumber}/${target.caseYear}`);
      for (const s of linkedSessions) {
        enqueueSync('session', s.id, 'delete', `حذف جلسة مرتبطة ${s.date}`);
      }
      logEvent({
        level: 'warning',
        action: 'delete_case',
        entityType: 'case',
        entityId: caseId,
        message: `تم حذف قضية ${target.caseNumber}/${target.caseYear} و${linkedSessions.length} جلسة مرتبطة.`,
      });
    }
    notify('تم حذف القضية وإدراج الحذف في صندوق المزامنة.');
  };

  const handleSaveSession = (session: CourtSession) => {
    const existing = snapshot.sessions.find((s) => s.id === session.id);
    const nextSession: CourtSession = {
      ...session,
      revision: (existing?.revision || 0) + 1,
      lastSyncedUpdatedAt: existing?.lastSyncedUpdatedAt || session.lastSyncedUpdatedAt,
      syncState: 'pending',
    };
    setSnapshot((prev) => {
      const exists = prev.sessions.some((s) => s.id === nextSession.id);
      return {
        ...prev,
        sessions: exists
          ? prev.sessions.map((s) => (s.id === nextSession.id ? nextSession : s))
          : [nextSession, ...prev.sessions],
      };
    });
    enqueueSync(
      'session',
      nextSession.id,
      'upsert',
      `جلسة بتاريخ ${nextSession.date}`,
      nextSession.lastSyncedUpdatedAt,
      existing?.revision,
    );
  };

  const handleUpdateLegislationState = useCallback(
    (updater: (prev: LegislationUserState) => LegislationUserState) => {
      setSnapshot((prev) => ({
        ...prev,
        legislationState: updater(normalizeLegislationUserState(prev.legislationState)),
      }));
    },
    [],
  );

  const handleSaveDocument = useCallback((doc: VaultDocumentRecord) => {
    setSnapshot((prev) => {
      const list = prev.documents || [];
      const exists = list.some((d) => d.id === doc.id);
      return {
        ...prev,
        documents: exists ? list.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...list],
      };
    });
  }, []);

  const handleDeleteDocument = useCallback(
    (docId: string) => {
      setSnapshot((prev) => ({
        ...prev,
        documents: (prev.documents || []).filter((d) => d.id !== docId),
      }));
      deleteDocumentBlobsForDocument(docId).catch(() => {
        // local blob cleanup best effort
      });
      notify('تم حذف المستند وجميع إصداراته المحلية.');
    },
    [notify],
  );

  const handleBuildPortfolioFromVault = useCallback((rows: PortfolioDocRow[], caseId?: string) => {
    setPortfolioPreload({ rows, caseId });
    setSelectedCaseId(null);
    setActiveTab('portfolio');
  }, []);

  const handleDeleteSession = (sessionId: string) => {
    const target = snapshot.sessions.find((s) => s.id === sessionId);
    setSnapshot((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }));
    enqueueSync('session', sessionId, 'delete', `حذف جلسة ${target?.date || ''}`);
    logEvent({
      level: 'warning',
      action: 'delete_session',
      entityType: 'session',
      entityId: sessionId,
      message: `تم حذف جلسة بتاريخ ${target?.date || sessionId}.`,
    });
    notify('تم حذف الجلسة وإدراج الحذف في المزامنة.');
  };

  const handleSaveForm = (form: LegalFormDraft) => {
    const existing = snapshot.forms.find((f) => f.id === form.id);
    const nextForm: LegalFormDraft = {
      ...form,
      revision: (existing?.revision || 0) + 1,
      lastSyncedUpdatedAt: existing?.lastSyncedUpdatedAt || form.lastSyncedUpdatedAt,
      syncState: 'pending',
    };
    setSnapshot((prev) => {
      const exists = prev.forms.some((f) => f.id === nextForm.id);
      return {
        ...prev,
        forms: exists
          ? prev.forms.map((f) => (f.id === nextForm.id ? nextForm : f))
          : [nextForm, ...prev.forms],
      };
    });
    enqueueSync(
      'form',
      nextForm.id,
      'upsert',
      `مسودة نموذج: ${nextForm.title}`,
      nextForm.lastSyncedUpdatedAt,
      existing?.revision,
    );
  };

  const handleSaveTemplate = (tpl: ExperienceTemplate) => {
    const existing = snapshot.templates.find((t) => t.id === tpl.id);
    const nextTpl: ExperienceTemplate = {
      ...tpl,
      revision: (existing?.revision || 0) + 1,
      lastSyncedUpdatedAt: existing?.lastSyncedUpdatedAt || tpl.lastSyncedUpdatedAt,
      syncState: 'pending',
    };
    setSnapshot((prev) => {
      const exists = prev.templates.some((t) => t.id === nextTpl.id);
      return {
        ...prev,
        templates: exists
          ? prev.templates.map((t) => (t.id === nextTpl.id ? nextTpl : t))
          : [nextTpl, ...prev.templates],
      };
    });
    enqueueSync(
      'template',
      nextTpl.id,
      'upsert',
      `صيغة: ${nextTpl.title}`,
      nextTpl.lastSyncedUpdatedAt,
      existing?.revision,
    );
  };

  const handleDeleteTemplate = (id: string) => {
    const target = snapshot.templates.find((t) => t.id === id);
    setSnapshot((prev) => ({
      ...prev,
      templates: prev.templates.filter((t) => t.id !== id),
    }));
    enqueueSync('template', id, 'delete', `حذف صيغة: ${target?.title || ''}`);
    logEvent({
      level: 'warning',
      action: 'delete_template',
      entityType: 'template',
      entityId: id,
      message: `تم حذف صيغة «${target?.title || id}» من مكتبة الخبرة.`,
    });
    notify('تم حذف الصيغة وإدراج الحذف في صندوق المزامنة.');
  };

  const handleUpdateProfile = (nextProfile: LawyerProfile) => {
    const updated: LawyerProfile = {
      ...nextProfile,
      revision: (snapshot.profile.revision || 0) + 1,
      lastSyncedUpdatedAt: snapshot.profile.lastSyncedUpdatedAt,
    };
    setSnapshot((prev) => ({ ...prev, profile: updated }));
    enqueueSync(
      'profile',
      'lawyer',
      'upsert',
      'تحديث بيانات المحامي والعطلات',
      updated.lastSyncedUpdatedAt,
      snapshot.profile.revision,
    );
  };

  const handleAddCustomOffenseType = (caseType: CaseType, rawType: string) => {
    const cfg = getOffenseFieldConfig(caseType);
    const clean = rawType.trim();
    if (!cfg || !clean) return;
    const existingList = Array.isArray(snapshot.profile[cfg.profileKey])
      ? snapshot.profile[cfg.profileKey]!
      : [];
    const merged = mergeCustomOffenseTypes(existingList, [clean]);
    if (merged.length === existingList.length) return;
    handleUpdateProfile({
      ...snapshot.profile,
      [cfg.profileKey]: merged.slice(0, 120),
      updatedAt: new Date().toISOString(),
    });
    notify(`تم حفظ «${clean}» في قائمة ${cfg.label} للاستخدام المستقبلي.`);
  };

  const handleAddCollaborator = (collab: CollaboratorRecord) => {
    const nextCollab: CollaboratorRecord = {
      ...collab,
      revision: 1,
      syncState: 'pending',
    };
    setSnapshot((prev) => ({
      ...prev,
      collaborators: [nextCollab, ...prev.collaborators],
    }));
    enqueueSync('collaborator', nextCollab.id, 'upsert', `عضو فريق: ${nextCollab.name}`);
  };

  const handleToggleCollaborator = (id: string) => {
    const existing = snapshot.collaborators.find((c) => c.id === id);
    setSnapshot((prev) => ({
      ...prev,
      collaborators: prev.collaborators.map((c) =>
        c.id === id
          ? {
              ...c,
              status: c.status === 'active' ? 'revoked' : 'active',
              revision: (c.revision || 0) + 1,
              updatedAt: new Date().toISOString(),
              syncState: 'pending',
            }
          : c,
      ),
    }));
    enqueueSync(
      'collaborator',
      id,
      'upsert',
      'تحديث صلاحية عضو',
      existing?.lastSyncedUpdatedAt,
      existing?.revision,
    );
  };

  const handleLoadSampleData = () => {
    const { sampleCase, sampleSession, sampleTemplate } = buildSampleData();
    setSnapshot((prev) => ({
      ...prev,
      cases: prev.cases.some((c) => c.id === sampleCase.id)
        ? prev.cases
        : [sampleCase, ...prev.cases],
      sessions: prev.sessions.some((s) => s.id === sampleSession.id)
        ? prev.sessions
        : [sampleSession, ...prev.sessions],
      templates: prev.templates.some((t) => t.id === sampleTemplate.id)
        ? prev.templates
        : [sampleTemplate, ...prev.templates],
    }));
    notify('تم تحميل ملف تدريبي موسوم بوضوح للعرض فقط.');
  };

  // Backup Export History Tracker
  const handleRecordBackupCreated = useCallback(
    (record: BackupRecord) => {
      setMeta((prev) => ({
        ...prev,
        lastBackupAt: record.createdAt,
        backupHistory: addBackupRecord(prev.backupHistory, record),
      }));
      logEvent({
        level: 'success',
        action: 'backup_export',
        message: `تم إنشاء نسخة احتياطية مشفّرة v${record.version} (${record.counts.cases} قضية، ${record.counts.sessions} جلسة، ${record.counts.forms} نموذج).`,
      });
    },
    [logEvent],
  );

  // Backup Restore: Safe Merge (keeps existing, adds new, surfaces conflicts)
  const handleMergeBackupSnapshot = useCallback(
    async (inspection: DecryptedBackupInspection) => {
      const safety = await savePreRestoreSafetySnapshot({
        snapshot,
        syncQueue,
        syncLog,
        conflicts,
        meta,
      });
      if (!safety.ok) {
        notify(safety.error || 'تعذّر حفظ لقطة الأمان قبل الدمج — تم إلغاء العملية.', 'error');
        return;
      }

      const mergeResult = mergeVaultSnapshots(snapshot, inspection.snapshot);
      setSnapshot(mergeResult.mergedSnapshot);
      if (mergeResult.conflicts.length > 0) {
        setConflicts((prev) => {
          const existingKeys = new Set(prev.map((x) => `${x.entityType}:${x.entityId}`));
          const fresh = mergeResult.conflicts.filter(
            (c) => !existingKeys.has(`${c.entityType}:${c.entityId}`),
          );
          return [...fresh, ...prev];
        });
      }

      // Enqueue newly added items for cloud sync
      const addedCases = mergeResult.mergedSnapshot.cases.filter(
        (c) => !snapshot.cases.some((lc) => lc.id === c.id),
      );
      for (const c of addedCases) {
        enqueueSync('case', c.id, 'upsert', `استعادة قضية ${c.caseNumber}/${c.caseYear}`);
      }
      const addedSessions = mergeResult.mergedSnapshot.sessions.filter(
        (s) => !snapshot.sessions.some((ls) => ls.id === s.id),
      );
      for (const s of addedSessions) {
        enqueueSync('session', s.id, 'upsert', `استعادة جلسة ${s.date}`);
      }
      const addedForms = mergeResult.mergedSnapshot.forms.filter(
        (f) => !snapshot.forms.some((lf) => lf.id === f.id),
      );
      for (const f of addedForms) {
        enqueueSync('form', f.id, 'upsert', `استعادة نموذج ${f.title}`);
      }

      logEvent({
        level: mergeResult.conflicts.length > 0 ? 'conflict' : 'success',
        action: 'backup_merge',
        message: `دمج آمن: أُضيف ${mergeResult.added.cases} قضية، ${mergeResult.added.sessions} جلسة، ${mergeResult.added.forms} نموذج، ${mergeResult.added.templates} صيغة؛ وتعارض ${mergeResult.conflicts.length}.`,
      });

      if (mergeResult.conflicts.length > 0) {
        setActiveConflict(mergeResult.conflicts[0]);
      }
      notify(
        `تم الدمج الآمن بنجاح (أُضيف ${mergeResult.added.cases} قضية).${
          mergeResult.conflicts.length > 0 ? ` راجع ${mergeResult.conflicts.length} تعارضاً.` : ''
        }`,
      );
    },
    [snapshot, syncQueue, syncLog, conflicts, meta, enqueueSync, logEvent, notify],
  );

  // Backup Restore: Full Replace with automatic pre-restore safety snapshot
  const handleReplaceBackupSnapshot = useCallback(
    async (inspection: DecryptedBackupInspection) => {
      const safety = await savePreRestoreSafetySnapshot({
        snapshot,
        syncQueue,
        syncLog,
        conflicts,
        meta,
      });
      if (!safety.ok) {
        notify(safety.error || 'تعذّر حفظ نسخة الأمان التلقائية — تم إلغاء الاستبدال لحماية بياناتك.', 'error');
        return;
      }

      setSnapshot({
        ...inspection.snapshot,
        cases: inspection.snapshot.cases.map((c) => ({ ...c, syncState: 'pending' })),
        sessions: inspection.snapshot.sessions.map((s) => ({ ...s, syncState: 'pending' })),
        forms: inspection.snapshot.forms.map((f) => ({ ...f, syncState: 'pending' })),
        templates: inspection.snapshot.templates.map((t) => ({ ...t, syncState: 'pending' })),
        collaborators: inspection.snapshot.collaborators.map((c) => ({ ...c, syncState: 'pending' })),
      });
      setSelectedCaseId(null);
      setConflicts([]);
      const c = computeEntityCounts(inspection.snapshot);
      logEvent({
        level: 'warning',
        action: 'backup_replace',
        message: `تم الاستبدال الكامل بعد حفظ لقطة أمان داخلية (${c.cases} قضية، ${c.sessions} جلسة، ${c.forms} نموذج).`,
      });
      notify(`تمت الاستعادة الكاملة (${c.cases} قضية) بعد حفظ لقطة أمان من بياناتك السابقة.`);
    },
    [snapshot, syncQueue, syncLog, conflicts, meta, logEvent, notify],
  );

  const handleClearLocalVault = useCallback(async () => {
    await savePreRestoreSafetySnapshot({ snapshot, syncQueue, syncLog, conflicts, meta });
    const res = await clearAllLocalDataSafely();
    if (!res.ok) {
      notify(res.error || 'فشل مسح التخزين المحلي.', 'error');
      return;
    }
    setSnapshot(createInitialSnapshot());
    setSyncQueue([]);
    setConflicts([]);
    setSelectedCaseId(null);
    setMeta((prev) => ({ ...DEFAULT_VAULT_META, lastBackupAt: prev.lastBackupAt, backupHistory: prev.backupHistory }));
    logEvent({
      level: 'warning',
      action: 'clear_local_vault',
      message: 'تم مسح التخزين المحلي بعد تأكيد المستخدم (مع حفظ لقطة أمان داخلية).',
    });
    notify('تم مسح البيانات المحلية على هذا الجهاز؛ السحابة لم تُمس.');
  }, [snapshot, syncQueue, syncLog, conflicts, meta, logEvent, notify]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      logEvent({
        level: 'info',
        action: 'auth_signin',
        message: 'تم تسجيل الدخول بالحساب السحابي بنجاح.',
      });
      notify('تم تسجيل الدخول بنجاح — أصبحت المزامنة الكاملة متاحة.');
    } catch (err) {
      notify(err instanceof Error ? 'تعذّر تسجيل الدخول في هذه اللحظة.' : 'خطأ في المصادقة.', 'error');
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    notify('تم تسجيل الخروج؛ كافة البيانات المحلية محفوظة على جهازك.');
  };

  // Mark individual entity as synced strictly after confirmed server ack
  const markEntitySynced = useCallback(
    (entityType: SyncQueueItem['entityType'], entityId: string, newRevision: number, syncedUpdatedAt: string) => {
      setSnapshot((prev) => {
        if (entityType === 'profile') {
          return {
            ...prev,
            profile: {
              ...prev.profile,
              revision: newRevision,
              lastSyncedUpdatedAt: syncedUpdatedAt,
            },
          };
        }
        if (entityType === 'case') {
          return {
            ...prev,
            cases: prev.cases.map((c) =>
              c.id === entityId
                ? { ...c, syncState: 'synced', revision: newRevision, lastSyncedUpdatedAt: syncedUpdatedAt }
                : c,
            ),
          };
        }
        if (entityType === 'session') {
          return {
            ...prev,
            sessions: prev.sessions.map((s) =>
              s.id === entityId
                ? { ...s, syncState: 'synced', revision: newRevision, lastSyncedUpdatedAt: syncedUpdatedAt }
                : s,
            ),
          };
        }
        if (entityType === 'form') {
          return {
            ...prev,
            forms: prev.forms.map((f) =>
              f.id === entityId
                ? { ...f, syncState: 'synced', revision: newRevision, lastSyncedUpdatedAt: syncedUpdatedAt }
                : f,
            ),
          };
        }
        if (entityType === 'template') {
          return {
            ...prev,
            templates: prev.templates.map((t) =>
              t.id === entityId
                ? { ...t, syncState: 'synced', revision: newRevision, lastSyncedUpdatedAt: syncedUpdatedAt }
                : t,
            ),
          };
        }
        return {
          ...prev,
          collaborators: prev.collaborators.map((c) =>
            c.id === entityId
              ? { ...c, syncState: 'synced', revision: newRevision, lastSyncedUpdatedAt: syncedUpdatedAt }
              : c,
          ),
        };
      });
    },
    [],
  );

  // Full bidirectional sync (ALL entities + pagination + conflict detection + drift check)
  const handleRunSync = useCallback(
    async (opts?: { isAuto?: boolean; forceRetryAll?: boolean }) => {
      if (!user || !isOnline || isSyncing) return;
      const nowMs = Date.now();
      const pendingItems = syncQueue.filter((i) => {
        if (i.status === 'pending') return true;
        if (i.status === 'failed') {
          if (opts?.forceRetryAll || !opts?.isAuto) return true;
          if (!i.nextRetryAt) return true;
          return Date.parse(i.nextRetryAt) <= nowMs;
        }
        return false;
      });

      setIsSyncing(true);
      let syncedCount = 0;
      let failedCount = 0;
      let conflictCount = 0;

      try {
        const updatedQueue = [...syncQueue];
        const newConflicts: SyncConflictRecord[] = [];

        for (const item of pendingItems) {
          try {
            const outcome = await pushSyncItem(user.uid, item, snapshot);
            const idx = updatedQueue.findIndex((x) => x.id === item.id);
            if (outcome.status === 'synced') {
              markEntitySynced(item.entityType, item.entityId, outcome.newRevision, outcome.syncedLocalUpdatedAt);
              if (idx >= 0) {
                updatedQueue[idx] = {
                  ...updatedQueue[idx],
                  status: 'synced',
                  errorMessage: undefined,
                  nextRetryAt: undefined,
                  updatedAt: new Date().toISOString(),
                };
              }
              syncedCount++;
            } else if (outcome.status === 'deleted' || outcome.status === 'skipped') {
              if (idx >= 0) {
                updatedQueue[idx] = {
                  ...updatedQueue[idx],
                  status: 'synced',
                  errorMessage: undefined,
                  updatedAt: new Date().toISOString(),
                };
              }
              syncedCount++;
            } else if (outcome.status === 'conflict') {
              conflictCount++;
              newConflicts.push(outcome.conflict);
              if (idx >= 0) {
                updatedQueue[idx] = {
                  ...updatedQueue[idx],
                  status: 'conflict',
                  errorMessage: 'تم اكتشاف تعديل متزامن على جهاز آخر — يحتاج قرارك.',
                  updatedAt: new Date().toISOString(),
                };
              }
            }
          } catch (err) {
            failedCount++;
            const retries = (item.retryCount || 0) + 1;
            const backoffMs = Math.min(30 * 60 * 1000, 15000 * Math.pow(2, retries - 1));
            const idx = updatedQueue.findIndex((x) => x.id === item.id);
            if (idx >= 0) {
              updatedQueue[idx] = {
                ...updatedQueue[idx],
                status: 'failed',
                retryCount: retries,
                nextRetryAt: new Date(Date.now() + backoffMs).toISOString(),
                errorMessage: err instanceof Error ? err.message.slice(0, 180) : 'خطأ في المزامنة',
                updatedAt: new Date().toISOString(),
              };
            }
          }
        }

        setSyncQueue(updatedQueue);

        if (newConflicts.length > 0) {
          setConflicts((prev) => {
            const keys = new Set(prev.map((c) => `${c.entityType}:${c.entityId}`));
            const fresh = newConflicts.filter((c) => !keys.has(`${c.entityType}:${c.entityId}`));
            return [...fresh, ...prev];
          });
          setActiveConflict((cur) => cur || newConflicts[0]);
        }

        // Pull ALL cloud collections (paginated, zero 50-case truncation!)
        const remote = await pullAllCloudData(user.uid);
        const mergedConflicts: SyncConflictRecord[] = [];

        setSnapshot((prev) => {
          function mergeEntityList<T extends { id: string; updatedAt: string; syncState: string; revision?: number; lastSyncedUpdatedAt?: string }>(
            entityType: 'case' | 'session' | 'form' | 'template' | 'collaborator',
            localList: T[],
            remoteList: T[],
            labelOf: (item: T) => string,
          ): T[] {
            const map = new Map<string, T>();
            for (const lc of localList) map.set(lc.id, lc);
            for (const rc of remoteList) {
              const lc = map.get(rc.id);
              if (!lc) {
                map.set(rc.id, rc);
                continue;
              }
              if (lc.syncState === 'pending' || lc.syncState === 'conflict') {
                if (lc.updatedAt !== rc.updatedAt && lc.lastSyncedUpdatedAt !== rc.updatedAt) {
                  mergedConflicts.push({
                    id: uid('conf'),
                    entityType,
                    entityId: rc.id,
                    label: labelOf(lc),
                    detectedAt: new Date().toISOString(),
                    localUpdatedAt: lc.updatedAt,
                    remoteUpdatedAt: rc.updatedAt,
                    localRevision: lc.revision,
                    remoteRevision: rc.revision,
                    localData: lc as unknown as SyncEntityPayload,
                    remoteData: rc as unknown as SyncEntityPayload,
                    source: 'cloud_sync',
                  });
                }
                continue;
              }
              // Clean fast-forward from cloud when local has no pending edits
              if (rc.updatedAt >= lc.updatedAt || (rc.revision || 0) > (lc.revision || 0)) {
                map.set(rc.id, rc);
              }
            }
            return Array.from(map.values());
          }

          return {
            ...prev,
            profile:
              remote.profile &&
              (!prev.profile.lastSyncedUpdatedAt || prev.profile.updatedAt === prev.profile.lastSyncedUpdatedAt) &&
              remote.profile.updatedAt >= prev.profile.updatedAt
                ? remote.profile
                : prev.profile,
            cases: mergeEntityList(
              'case',
              prev.cases,
              remote.cases,
              (c) => `قضية ${c.caseNumber}/${c.caseYear}`,
            ),
            sessions: mergeEntityList(
              'session',
              prev.sessions,
              remote.sessions,
              (s) => `جلسة ${s.date}`,
            ),
            forms: mergeEntityList(
              'form',
              prev.forms,
              remote.forms,
              (f) => `مسودة: ${f.title}`,
            ),
            templates: mergeEntityList(
              'template',
              prev.templates,
              remote.templates,
              (t) => `صيغة: ${t.title}`,
            ),
            collaborators: mergeEntityList(
              'collaborator',
              prev.collaborators,
              remote.collaborators,
              (c) => `عضو: ${c.name}`,
            ),
          };
        });

        if (mergedConflicts.length > 0) {
          setConflicts((prev) => {
            const keys = new Set(prev.map((c) => `${c.entityType}:${c.entityId}`));
            const fresh = mergedConflicts.filter((c) => !keys.has(`${c.entityType}:${c.entityId}`));
            return [...fresh, ...prev];
          });
        }

        const driftReport = computeDriftReport(snapshot, remote);
        setMeta((prev) => ({
          ...prev,
          lastFullSyncAt: new Date().toISOString(),
          lastDriftReport: driftReport,
        }));

        const totalConflicts = conflictCount + mergedConflicts.length;
        logEvent({
          level: failedCount > 0 ? 'error' : totalConflicts > 0 ? 'conflict' : 'success',
          action: opts?.isAuto ? 'auto_sync' : 'manual_sync',
          message: `مزامنة شاملة: نجح ${syncedCount} · فشل ${failedCount} · تعارض ${totalConflicts} · السحابة (${remote.cases.length} قضية، ${remote.sessions.length} جلسة، ${remote.forms.length} نموذج).`,
        });

        if (!opts?.isAuto || failedCount > 0 || totalConflicts > 0 || syncedCount > 0) {
          notify(
            totalConflicts > 0
              ? `اكتُشف ${totalConflicts} تعارضاً يحتاج قرارك — راجع نافذة المقارنة.`
              : failedCount > 0
                ? `تمت مزامنة ${syncedCount} وفشل ${failedCount}. راجع الصندوق.`
                : syncedCount > 0
                  ? `تمت مزامنة ${syncedCount} عنصراً سحابياً وتحديث تقرير المطابقة.`
                  : 'تم فحص السحابة بالكامل — لا توجد تغييرات جديدة.',
            failedCount > 0 ? 'error' : 'normal',
          );
        }
      } catch (err) {
        logEvent({
          level: 'error',
          action: 'sync_error',
          message: err instanceof Error ? err.message.slice(0, 180) : 'تعذّرت المزامنة الشاملة.',
        });
        if (!opts?.isAuto) {
          notify('تعذّر إتمام المزامنة السحابية — راجع الاتصال أو الصلاحيات.', 'error');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [user, isOnline, isSyncing, syncQueue, snapshot, markEntitySynced, logEvent, notify],
  );

  // Auto-sync immediately on reconnect (offline -> online)
  useEffect(() => {
    const wentOnline = !prevOnlineRef.current && isOnline;
    prevOnlineRef.current = isOnline;
    if (wentOnline && user && hydrated) {
      logEvent({ level: 'info', action: 'reconnect', message: 'عادت خدمة الإنترنت — بدء المزامنة التلقائية.' });
      handleRunSync({ isAuto: true });
    }
  }, [isOnline, user, hydrated, handleRunSync, logEvent]);

  // Debounced auto-sync when new pending items are queued while online
  useEffect(() => {
    if (!hydrated || !user || !isOnline || isSyncing) return;
    const hasPending = syncQueue.some((i) => i.status === 'pending');
    if (!hasPending) return;
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    autoSyncTimerRef.current = setTimeout(() => {
      handleRunSync({ isAuto: true });
    }, 2500);
    return () => {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    };
  }, [syncQueue, hydrated, user, isOnline, isSyncing, handleRunSync]);

  // Conflict resolution handler (keep_local | take_remote | keep_both)
  const handleResolveConflict = useCallback(
    async (conflict: SyncConflictRecord, choice: ConflictChoice) => {
      const now = new Date().toISOString();
      const nextRev = Math.max(conflict.localRevision || 0, conflict.remoteRevision || 0) + 1;

      if (choice === 'keep_local') {
        if (conflict.source === 'cloud_sync' && user && isOnline) {
          try {
            const tempItem: SyncQueueItem = {
              id: uid('sq'),
              entityType: conflict.entityType,
              entityId: conflict.entityId,
              operation: 'upsert',
              label: conflict.label,
              status: 'pending',
              createdAt: now,
              updatedAt: now,
            };
            const res = await pushSyncItem(user.uid, tempItem, snapshot, { forceOverwrite: true });
            if (res.status === 'synced') {
              markEntitySynced(conflict.entityType, conflict.entityId, res.newRevision, res.syncedLocalUpdatedAt);
            }
          } catch (err) {
            notify('تعذّر رفع النسخة المحلية للسحابة الآن — ستبقى في الصندوق.', 'error');
            enqueueSync(conflict.entityType, conflict.entityId, 'upsert', conflict.label);
          }
        } else {
          enqueueSync(conflict.entityType, conflict.entityId, 'upsert', conflict.label);
        }
        logEvent({
          level: 'success',
          action: 'conflict_keep_local',
          entityType: conflict.entityType,
          entityId: conflict.entityId,
          message: `تم حسم التعارض باعتماد النسخة المحلية: ${conflict.label}.`,
        });
      } else if (choice === 'take_remote') {
        await savePreRestoreSafetySnapshot({ snapshot, syncQueue, syncLog, conflicts, meta });
        const remoteRecord = conflict.remoteData;
        setSnapshot((prev) => {
          if (conflict.entityType === 'profile') {
            return {
              ...prev,
              profile: { ...(remoteRecord as LawyerProfile), revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt },
            };
          }
          if (conflict.entityType === 'case') {
            const rc = { ...(remoteRecord as CaseFile), syncState: 'synced' as const, revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt };
            return { ...prev, cases: prev.cases.map((c) => (c.id === conflict.entityId ? rc : c)) };
          }
          if (conflict.entityType === 'session') {
            const rs = { ...(remoteRecord as CourtSession), syncState: 'synced' as const, revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt };
            return { ...prev, sessions: prev.sessions.map((s) => (s.id === conflict.entityId ? rs : s)) };
          }
          if (conflict.entityType === 'form') {
            const rf = { ...(remoteRecord as LegalFormDraft), syncState: 'synced' as const, revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt };
            return { ...prev, forms: prev.forms.map((f) => (f.id === conflict.entityId ? rf : f)) };
          }
          if (conflict.entityType === 'template') {
            const rt = { ...(remoteRecord as ExperienceTemplate), syncState: 'synced' as const, revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt };
            return { ...prev, templates: prev.templates.map((t) => (t.id === conflict.entityId ? rt : t)) };
          }
          const rcol = { ...(remoteRecord as CollaboratorRecord), syncState: 'synced' as const, revision: nextRev, lastSyncedUpdatedAt: remoteRecord.updatedAt };
          return { ...prev, collaborators: prev.collaborators.map((c) => (c.id === conflict.entityId ? rcol : c)) };
        });
        logEvent({
          level: 'success',
          action: 'conflict_take_remote',
          entityType: conflict.entityType,
          entityId: conflict.entityId,
          message: `تم حسم التعارض باعتماد النسخة السحابية/الاحتياطية: ${conflict.label} (مع لقطة أمان داخلية).`,
        });
      } else if (choice === 'keep_both' && conflict.entityType !== 'profile') {
        const dupId = uid(`${conflict.entityType}_copy`);
        if (conflict.entityType === 'case') {
          const dup: CaseFile = {
            ...(conflict.remoteData as CaseFile),
            id: dupId,
            subject: `[نسخة متعارضة] ${(conflict.remoteData as CaseFile).subject || ''}`.trim(),
            syncState: 'pending',
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          setSnapshot((prev) => ({ ...prev, cases: [dup, ...prev.cases] }));
          enqueueSync('case', dup.id, 'upsert', `نسخة منفصلة: ${conflict.label}`);
        } else if (conflict.entityType === 'session') {
          const dup: CourtSession = {
            ...(conflict.remoteData as CourtSession),
            id: dupId,
            decision: `[نسخة متعارضة] ${(conflict.remoteData as CourtSession).decision || ''}`.trim(),
            syncState: 'pending',
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          setSnapshot((prev) => ({ ...prev, sessions: [dup, ...prev.sessions] }));
          enqueueSync('session', dup.id, 'upsert', `نسخة منفصلة: ${conflict.label}`);
        } else if (conflict.entityType === 'form') {
          const dup: LegalFormDraft = {
            ...(conflict.remoteData as LegalFormDraft),
            id: dupId,
            title: `[نسخة متعارضة] ${(conflict.remoteData as LegalFormDraft).title}`,
            syncState: 'pending',
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          setSnapshot((prev) => ({ ...prev, forms: [dup, ...prev.forms] }));
          enqueueSync('form', dup.id, 'upsert', `نسخة منفصلة: ${conflict.label}`);
        } else if (conflict.entityType === 'template') {
          const dup: ExperienceTemplate = {
            ...(conflict.remoteData as ExperienceTemplate),
            id: dupId,
            title: `[نسخة متعارضة] ${(conflict.remoteData as ExperienceTemplate).title}`,
            syncState: 'pending',
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          setSnapshot((prev) => ({ ...prev, templates: [dup, ...prev.templates] }));
          enqueueSync('template', dup.id, 'upsert', `نسخة منفصلة: ${conflict.label}`);
        } else if (conflict.entityType === 'collaborator') {
          const dup: CollaboratorRecord = {
            ...(conflict.remoteData as CollaboratorRecord),
            id: dupId,
            name: `[نسخة متعارضة] ${(conflict.remoteData as CollaboratorRecord).name}`,
            syncState: 'pending',
            revision: 1,
            createdAt: now,
            updatedAt: now,
          };
          setSnapshot((prev) => ({ ...prev, collaborators: [dup, ...prev.collaborators] }));
          enqueueSync('collaborator', dup.id, 'upsert', `نسخة منفصلة: ${conflict.label}`);
        }
        logEvent({
          level: 'success',
          action: 'conflict_keep_both',
          entityType: conflict.entityType,
          entityId: dupId,
          message: `تم الاحتفاظ بالنسختين كسجلّين منفصلين لـ: ${conflict.label}.`,
        });
      }

      setConflicts((prev) => {
        const next = prev.filter((c) => c.id !== conflict.id);
        setActiveConflict(next[0] || null);
        return next;
      });
      setSyncQueue((prev) =>
        prev.map((i) =>
          i.entityType === conflict.entityType && i.entityId === conflict.entityId && i.status === 'conflict'
            ? { ...i, status: 'synced', errorMessage: undefined, updatedAt: now }
            : i,
        ),
      );
      notify('تم حسم التعارض وحفظ اختيارك بأمان.');
    },
    [user, isOnline, snapshot, syncQueue, syncLog, conflicts, meta, markEntitySynced, enqueueSync, logEvent, notify],
  );

  const activeCase = selectedCaseId
    ? snapshot.cases.find((c) => c.id === selectedCaseId) || null
    : null;

  const handleDismissWelcome = () => {
    try {
      localStorage.setItem('ala_mizan_welcome_seen_v1', '1');
    } catch {
      // ignore storage errors
    }
    setShowWelcome(false);
    setActiveTab('dashboard');
    setSelectedCaseId(null);
  };

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'الرئيسية', icon: <Home className="w-5 h-5" /> },
    { id: 'cases', label: 'القضايا', icon: <Briefcase className="w-5 h-5" /> },
    { id: 'sessions', label: 'الجلسات', icon: <CalendarDays className="w-5 h-5" /> },
    { id: 'library', label: 'الدعاوى', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'legislation', label: 'التشريعات', icon: <Scale className="w-5 h-5" /> },
    { id: 'tools', label: 'المزيد', icon: <Shield className="w-5 h-5" /> },
  ];

  const desktopNavItems: { id: AppTab; label: string }[] = [
    { id: 'cases', label: 'القضايا' },
    { id: 'sessions', label: 'الجلسات' },
    { id: 'forms', label: 'الطلب الموحّد' },
    { id: 'library', label: 'نماذج الدعاوى' },
    { id: 'legislation', label: 'التشريعات' },
    { id: 'calculators', label: 'الحاسبات' },
    { id: 'tools', label: 'الأدوات' },
  ];

  const handleNavClick = (tab: AppTab) => {
    setActiveTab(tab);
    setSelectedCaseId(null);
  };

  if (!hydrated) {
    return (
      <div className="relative min-h-dvh bg-[#0B0B0D] flex flex-col items-center justify-center gap-5 overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0B0D]">
          <img
            src={APP_BACKGROUND_SRC}
            alt=""
            className="w-full h-full object-cover object-center opacity-80 select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/40 via-[#0B0B0D]/20 to-[#0B0B0D]/55" />
        </div>
        <div className="relative z-10 flex flex-col items-center gap-4">
          <ScaleEmblem size="md" className="ring-[#D4AF37]/50 shadow-[0_12px_40px_-8px_rgba(212,175,55,0.4)]" />
          <AlaMizanWordmark size="hero" />
          <p className="text-xs text-[#B8B1A1]">جارٍ فتح الخزنة المحلية الآمنة...</p>
        </div>
      </div>
    );
  }

  if (showWelcome) {
    return <WelcomeScreen onEnter={handleDismissWelcome} durationSeconds={5} />;
  }

  return (
    <div className="relative min-h-dvh text-[#F7F3E8] flex flex-col">
      {/* Unified App-Wide Background Layer (excluded from A4 printing) */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0B0D]"
      >
        <img
          src={APP_BACKGROUND_SRC}
          alt=""
          className="w-full h-full object-cover object-center opacity-85 select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0B0D]/38 via-[#0B0B0D]/15 to-[#0B0B0D]/48" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(11,11,13,0.45)_100%)]" />
      </div>

      {/* Clean 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 h-16 md:h-[70px] border-b border-[#D4AF37]/20 bg-[#0B0B0D]/82 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-[#F0CB68]"
            aria-label="آل ميزان — الصفحة الرئيسية"
          >
            <ScaleEmblem size="sm" />
            <AlaMizanWordmark size="sm" />
          </button>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#C8BFA8]">
            {desktopNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b transition-colors ${
                  activeTab === item.id && !selectedCaseId
                    ? 'text-[#F8E39A] border-[#D4AF37]'
                    : 'border-transparent hover:text-[#F7F3E8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGlobalSearch(true)}
              aria-label="بحث شامل"
              className="w-10 h-10 rounded-xl border border-[#D4AF37]/25 bg-[#0E0E12]/70 flex items-center justify-center text-[#F0CB68] hover:border-[#D4AF37]/55 transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('cases');
                setSelectedCaseId(null);
                setShowCreateCaseModal(true);
              }}
              className="gold-btn-metallic px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 min-h-[38px]"
            >
              قضية جديدة
            </button>
          </div>
        </div>
      </header>

      {/* Critical Local Save Error Banner (zero fake success) */}
      {saveError && (
        <div
          role="alert"
          className="no-print relative z-20 bg-red-950/95 border-b border-red-500/60 px-4 py-2.5 text-xs text-red-100"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setToolsInitialTab('backup');
                handleNavClick('tools');
              }}
              className="underline font-bold whitespace-nowrap"
            >
              حفظ نسخة مشفّرة الآن
            </button>
          </div>
        </div>
      )}



      {/* Main Content Canvas — no z-index here so fixed modals escape above header (z-30) and mobile nav (z-40) */}
      <main className="relative flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        {activeCase ? (
          <CaseWorkspace
            profile={snapshot.profile}
            caseFile={activeCase}
            sessions={snapshot.sessions}
            forms={snapshot.forms}
            documents={snapshot.documents || []}
            onBack={() => setSelectedCaseId(null)}
            onUpdateCase={handleSaveCase}
            onAddSessionForCase={handleSaveSession}
            onOpenFormsForCase={(cid) => {
              setFormsPreselectedCaseId(cid);
              setSelectedCaseId(null);
              setActiveTab('forms');
            }}
            onSaveDocument={handleSaveDocument}
            onDeleteDocument={handleDeleteDocument}
            onBuildPortfolio={handleBuildPortfolioFromVault}
            onAddCustomOffenseType={handleAddCustomOffenseType}
            onNotify={notify}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            profile={snapshot.profile}
            cases={snapshot.cases}
            sessions={snapshot.sessions}
            formsCount={snapshot.forms.length}
            documentsCount={(snapshot.documents || []).length}
            legislationCount={
              FOUNDATIONAL_LEGISLATION_CATALOG.length +
              (snapshot.legislationState?.customLaws.filter(
                (cl) => !FOUNDATIONAL_LEGISLATION_CATALOG.some((b) => b.id === cl.id),
              ).length || 0)
            }
            onNavigate={handleNavClick}
            onOpenNewCase={() => {
              setActiveTab('cases');
              setShowCreateCaseModal(true);
            }}
            onOpenSearch={() => setShowGlobalSearch(true)}
            onSelectCase={(cid) => setSelectedCaseId(cid)}
            onLoadSampleData={handleLoadSampleData}
          />
        ) : activeTab === 'cases' ? (
          <CasesView
            profile={snapshot.profile}
            cases={snapshot.cases}
            showCreateModal={showCreateCaseModal}
            onCloseCreateModal={() => setShowCreateCaseModal(false)}
            onOpenCreateModal={() => setShowCreateCaseModal(true)}
            onSaveCase={handleSaveCase}
            onDeleteCase={handleDeleteCase}
            onSelectCase={(cid) => setSelectedCaseId(cid)}
            onAddCustomOffenseType={handleAddCustomOffenseType}
          />
        ) : activeTab === 'sessions' ? (
          <SessionsView
            profile={snapshot.profile}
            cases={snapshot.cases}
            sessions={snapshot.sessions}
            onSaveSession={handleSaveSession}
            onDeleteSession={handleDeleteSession}
            onSelectCase={(cid) => setSelectedCaseId(cid)}
            onNotify={notify}
          />
        ) : activeTab === 'forms' ? (
          <FormsView
            profile={snapshot.profile}
            cases={snapshot.cases}
            forms={snapshot.forms}
            preselectedCaseId={formsPreselectedCaseId}
            onSaveForm={handleSaveForm}
            onSaveTemplate={handleSaveTemplate}
            onOpenPortfolio={() => setActiveTab('portfolio')}
            onNotify={notify}
          />
        ) : activeTab === 'portfolio' ? (
          <DocumentPortfolioView
            profile={snapshot.profile}
            cases={snapshot.cases}
            forms={snapshot.forms}
            preloadedRows={portfolioPreload?.rows || null}
            preloadedCaseId={portfolioPreload?.caseId || null}
            onClearPreload={() => setPortfolioPreload(null)}
            onSaveForm={handleSaveForm}
            onBack={() => setActiveTab('dashboard')}
            onNotify={notify}
          />
        ) : activeTab === 'vault' ? (
          <DocumentVaultView
            cases={snapshot.cases}
            documents={snapshot.documents || []}
            onSaveDocument={handleSaveDocument}
            onDeleteDocument={handleDeleteDocument}
            onBuildPortfolio={handleBuildPortfolioFromVault}
            onBack={() => setActiveTab('dashboard')}
            onNotify={notify}
          />
        ) : activeTab === 'library' ? (
          <LegalLibraryView
            profile={snapshot.profile}
            cases={snapshot.cases}
            forms={snapshot.forms}
            experienceTemplates={snapshot.templates}
            vaultDocuments={snapshot.documents || []}
            preselectedTemplateId={libraryPreselectId}
            onClearPreselect={() => setLibraryPreselectId(null)}
            onSaveForm={handleSaveForm}
            onOpenSavedTemplates={() => {
              setToolsInitialTab('library');
              setActiveTab('tools');
            }}
            onBack={() => setActiveTab('dashboard')}
            onNotify={notify}
          />
        ) : activeTab === 'legislation' ? (
          <LegislationLibraryView
            lawyerName={stripLawyerHonorific(snapshot.profile.fullName)}
            legislationState={
              snapshot.legislationState || createEmptyLegislationUserState()
            }
            preselectedLawId={legislationPreselectId}
            onClearPreselect={() => setLegislationPreselectId(null)}
            onUpdateState={handleUpdateLegislationState}
            onBack={() => setActiveTab('dashboard')}
            onNotify={notify}
          />
        ) : activeTab === 'calculators' ? (
          <CalculatorsView holidays={snapshot.profile.customHolidays} />
        ) : (
          <ToolsView
            initialTab={toolsInitialTab}
            profile={snapshot.profile}
            cases={snapshot.cases}
            templates={snapshot.templates}
            collaborators={snapshot.collaborators}
            syncQueue={syncQueue}
            syncLog={syncLog}
            conflicts={conflicts}
            vaultSnapshot={snapshot}
            meta={meta}
            storageHealth={storageHealth}
            isOnline={isOnline}
            user={user}
            isSyncing={isSyncing}
            onUpdateProfile={handleUpdateProfile}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onAddCollaborator={handleAddCollaborator}
            onToggleCollaborator={handleToggleCollaborator}
            onMergeBackupSnapshot={handleMergeBackupSnapshot}
            onReplaceBackupSnapshot={handleReplaceBackupSnapshot}
            onRecordBackupCreated={handleRecordBackupCreated}
            onRequestPersist={handleRequestPersist}
            onRefreshStorageHealth={refreshStorageHealth}
            onOpenConflict={(c) => setActiveConflict(c)}
            onRetryFailedSync={() => handleRunSync({ forceRetryAll: true })}
            onClearLocalVault={handleClearLocalVault}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onRunSync={() => handleRunSync({ forceRetryAll: true })}
            onOpenWelcome={() => setShowWelcome(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="no-print relative z-10 hidden md:block border-t border-[#D4AF37]/15 bg-[#0B0B0D]/60 backdrop-blur-sm py-5">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4 text-xs text-[#918A7C]">
          <span>آل ميزان · Ala Mizan — أهلُ الميزان؛ نضعُ كلَّ روايةٍ في كفّةِ دليلها</span>
          <span>
            {stripLawyerHonorific(snapshot.profile.fullName)
              ? `مكتب الأستاذ ${stripLawyerHonorific(snapshot.profile.fullName)}`
              : 'منصة محاماة مصرية — أوفلاين أولاً'}
          </span>
        </div>
      </footer>

      {/* Mobile Thumb Bottom Navigation Bar */}
      <nav
        aria-label="التنقل الرئيسي"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#0B0B0D]/95 backdrop-blur-md border-t border-[#D4AF37]/22 grid grid-cols-6 items-center"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id && !selectedCaseId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 h-full min-h-[44px] transition-colors ${
                active ? 'text-[#F5D982]' : 'text-[#9E9788]'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive Offline Connectivity Notice */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-950/95 border border-amber-500/45 px-3.5 py-2 text-xs text-amber-200 shadow-lg">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>وضع عدم الاتصال — ستُزامَن التعديلات تلقائياً عند عودة الشبكة</span>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-20 md:bottom-5 right-4 z-50 max-w-sm rounded-xl px-4 py-3 text-xs shadow-2xl border ${
            toast.tone === 'error'
              ? 'bg-red-950/95 border-red-500/60 text-red-100'
              : 'bg-[#1C1A12] border-[#D4AF37]/50 text-[#F7F3E8]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Conflict Resolution Modal */}
      {activeConflict && (
        <ConflictResolutionModal
          conflict={activeConflict}
          remainingCount={conflicts.length}
          onResolve={handleResolveConflict}
          onClose={() => setActiveConflict(null)}
        />
      )}

      {/* Global Search Modal */}
      {showGlobalSearch && (
        <GlobalSearchModal
          cases={snapshot.cases}
          documents={snapshot.documents || []}
          legislationState={
            snapshot.legislationState || createEmptyLegislationUserState()
          }
          onClose={() => setShowGlobalSearch(false)}
          onSelectCase={(cid) => {
            setSelectedCaseId(cid);
            setActiveTab('cases');
          }}
          onSelectTemplate={(tplId) => {
            setLibraryPreselectId(tplId);
            setSelectedCaseId(null);
            setActiveTab('library');
          }}
          onSelectLaw={(lawId) => {
            setLegislationPreselectId(lawId);
            setSelectedCaseId(null);
            setActiveTab('legislation');
          }}
          onOpenVault={() => {
            setSelectedCaseId(null);
            setActiveTab('vault');
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AlaMizanApp />
    </ErrorBoundary>
  );
}
