import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Briefcase,
  Calculator,
  CalendarDays,
  FileText,
  Home,
  Shield,
  WifiOff,
} from 'lucide-react';
import type {
  CaseFile,
  CollaboratorRecord,
  CourtSession,
  ExperienceTemplate,
  LawyerProfile,
  LegalFormDraft,
  SyncQueueItem,
  VaultSnapshot,
} from './types/almizan';
import {
  buildSampleData,
  createInitialSnapshot,
  loadLocalState,
  saveLocalState,
  uid,
} from './lib/storage';
import {
  auth,
  pullCloudCases,
  pushSyncItem,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from './lib/firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AlaMizanWordmark } from './components/GoldScaleBrand';
import { DashboardView } from './components/DashboardView';
import { CasesView } from './components/CasesView';
import { CaseWorkspace } from './components/CaseWorkspace';
import { FormsView } from './components/FormsView';
import { SessionsView } from './components/SessionsView';
import { CalculatorsView } from './components/CalculatorsView';
import { ToolsView } from './components/ToolsView';

type AppTab = 'dashboard' | 'cases' | 'sessions' | 'forms' | 'calculators' | 'tools';

function AlaMizanApp() {
  const isOnline = useOnlineStatus();
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [showCreateCaseModal, setShowCreateCaseModal] = useState(false);
  const [formsPreselectedCaseId, setFormsPreselectedCaseId] = useState<string | null>(null);

  // Domain state (Offline-First Vault)
  const [snapshot, setSnapshot] = useState<VaultSnapshot>(createInitialSnapshot());
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);

  // Auth & Cloud Sync state
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Boot local IndexedDB store immediately
  useEffect(() => {
    let active = true;
    loadLocalState().then((data) => {
      if (!active) return;
      setSnapshot(data.snapshot);
      setSyncQueue(data.syncQueue);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist every local state change safely to IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    saveLocalState({ snapshot, syncQueue });
  }, [snapshot, syncQueue, hydrated]);

  // Monitor Firebase Auth & validate connection
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
    });
    return unsub;
  }, []);

  const enqueueSync = useCallback(
    (
      entityType: SyncQueueItem['entityType'],
      entityId: string,
      operation: SyncQueueItem['operation'],
      label: string,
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
            createdAt: now,
            updatedAt: now,
          },
          ...filtered,
        ].slice(0, 120);
      });
    },
    [],
  );

  // Domain mutators
  const handleSaveCase = (caseFile: CaseFile) => {
    setSnapshot((prev) => {
      const exists = prev.cases.some((c) => c.id === caseFile.id);
      return {
        ...prev,
        cases: exists
          ? prev.cases.map((c) => (c.id === caseFile.id ? caseFile : c))
          : [caseFile, ...prev.cases],
      };
    });
    enqueueSync('case', caseFile.id, 'upsert', `قضية ${caseFile.caseNumber}/${caseFile.caseYear}`);
    notify('تم حفظ ملف القضية محلياً وإدراجه في صندوق المزامنة.');
  };

  const handleDeleteCase = (caseId: string) => {
    const target = snapshot.cases.find((c) => c.id === caseId);
    setSnapshot((prev) => ({
      ...prev,
      cases: prev.cases.filter((c) => c.id !== caseId),
      sessions: prev.sessions.filter((s) => s.caseId !== caseId),
    }));
    if (selectedCaseId === caseId) setSelectedCaseId(null);
    if (target) {
      enqueueSync('case', caseId, 'delete', `حذف قضية ${target.caseNumber}/${target.caseYear}`);
    }
    notify('تم حذف القضية من الجهاز وإدراج التحديث في الصندوق.');
  };

  const handleSaveSession = (session: CourtSession) => {
    setSnapshot((prev) => {
      const exists = prev.sessions.some((s) => s.id === session.id);
      return {
        ...prev,
        sessions: exists
          ? prev.sessions.map((s) => (s.id === session.id ? session : s))
          : [session, ...prev.sessions],
      };
    });
    enqueueSync('session', session.id, 'upsert', `جلسة بتاريخ ${session.date}`);
  };

  const handleDeleteSession = (sessionId: string) => {
    setSnapshot((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== sessionId),
    }));
    enqueueSync('session', sessionId, 'delete', 'حذف جلسة');
    notify('تم حذف الجلسة.');
  };

  const handleSaveForm = (form: LegalFormDraft) => {
    setSnapshot((prev) => ({
      ...prev,
      forms: [form, ...prev.forms],
    }));
  };

  const handleSaveTemplate = (tpl: ExperienceTemplate) => {
    setSnapshot((prev) => ({
      ...prev,
      templates: [tpl, ...prev.templates],
    }));
    enqueueSync('template', tpl.id, 'upsert', `صيغة: ${tpl.title}`);
  };

  const handleDeleteTemplate = (id: string) => {
    setSnapshot((prev) => ({
      ...prev,
      templates: prev.templates.filter((t) => t.id !== id),
    }));
    enqueueSync('template', id, 'delete', 'حذف صيغة من المكتبة');
  };

  const handleUpdateProfile = (nextProfile: LawyerProfile) => {
    setSnapshot((prev) => ({ ...prev, profile: nextProfile }));
    enqueueSync('profile', 'lawyer', 'upsert', 'تحديث بيانات المحامي');
  };

  const handleAddCollaborator = (collab: CollaboratorRecord) => {
    setSnapshot((prev) => ({
      ...prev,
      collaborators: [collab, ...prev.collaborators],
    }));
    enqueueSync('collaborator', collab.id, 'upsert', `عضو فريق: ${collab.name}`);
  };

  const handleToggleCollaborator = (id: string) => {
    setSnapshot((prev) => ({
      ...prev,
      collaborators: prev.collaborators.map((c) =>
        c.id === id
          ? {
              ...c,
              status: c.status === 'active' ? 'revoked' : 'active',
              updatedAt: new Date().toISOString(),
              syncState: 'pending',
            }
          : c,
      ),
    }));
    enqueueSync('collaborator', id, 'upsert', 'تحديث صلاحية عضو');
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

  const handleImportSnapshot = (restored: VaultSnapshot) => {
    setSnapshot(restored);
    setSelectedCaseId(null);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify('تم تسجيل الدخول بنجاح — أصبحت المزامنة السحابية متاحة.');
    } catch (err) {
      notify(err instanceof Error ? 'تعذّر تسجيل الدخول في هذه اللحظة.' : 'خطأ في المصادقة.');
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    notify('تم تسجيل الخروج؛ البيانات المحلية محفوظة على جهازك.');
  };

  const handleRunSync = useCallback(async () => {
    if (!user || !isOnline || isSyncing) return;
    const pendingItems = syncQueue.filter((i) => i.status === 'pending' || i.status === 'failed');
    setIsSyncing(true);
    let syncedCount = 0;
    let failedCount = 0;

    try {
      const updatedQueue = [...syncQueue];
      for (const item of pendingItems) {
        try {
          await pushSyncItem(user.uid, item, {
            profile: snapshot.profile,
            cases: snapshot.cases,
            sessions: snapshot.sessions,
            templates: snapshot.templates,
            collaborators: snapshot.collaborators,
          });
          const idx = updatedQueue.findIndex((x) => x.id === item.id);
          if (idx >= 0) {
            updatedQueue[idx] = {
              ...updatedQueue[idx],
              status: 'synced',
              errorMessage: undefined,
              updatedAt: new Date().toISOString(),
            };
          }
          syncedCount++;
        } catch (err) {
          failedCount++;
          const idx = updatedQueue.findIndex((x) => x.id === item.id);
          if (idx >= 0) {
            updatedQueue[idx] = {
              ...updatedQueue[idx],
              status: 'failed',
              errorMessage: err instanceof Error ? err.message.slice(0, 140) : 'خطأ في المزامنة',
              updatedAt: new Date().toISOString(),
            };
          }
        }
      }

      setSyncQueue(updatedQueue);

      // Pull any remote cases created on another device
      const remoteCases = await pullCloudCases(user.uid);
      if (remoteCases.length > 0) {
        setSnapshot((prev) => {
          const map = new Map<string, CaseFile>();
          for (const rc of remoteCases) map.set(rc.id, rc);
          for (const lc of prev.cases) {
            const existing = map.get(lc.id);
            if (!existing || lc.updatedAt >= existing.updatedAt) {
              map.set(lc.id, syncedCount > 0 && lc.syncState === 'pending' ? { ...lc, syncState: 'synced' } : lc);
            }
          }
          return { ...prev, cases: Array.from(map.values()) };
        });
      } else if (syncedCount > 0) {
        setSnapshot((prev) => ({
          ...prev,
          cases: prev.cases.map((c) => (c.syncState === 'pending' ? { ...c, syncState: 'synced' } : c)),
          sessions: prev.sessions.map((s) =>
            s.syncState === 'pending' ? { ...s, syncState: 'synced' } : s,
          ),
        }));
      }

      notify(
        failedCount > 0
          ? `تمت مزامنة ${syncedCount} عناصر وفشل ${failedCount}. راجع الصندوق.`
          : syncedCount > 0
            ? `تمت مزامنة ${syncedCount} عنصراً سحابياً بأمان.`
            : 'كل السجلات المحلية محدّثة مع السحابة.',
      );
    } finally {
      setIsSyncing(false);
    }
  }, [user, isOnline, isSyncing, syncQueue, snapshot, notify]);

  const activeCase = selectedCaseId
    ? snapshot.cases.find((c) => c.id === selectedCaseId) || null
    : null;

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'الرئيسية', icon: <Home className="w-5 h-5" /> },
    { id: 'cases', label: 'القضايا', icon: <Briefcase className="w-5 h-5" /> },
    { id: 'sessions', label: 'الجلسات', icon: <CalendarDays className="w-5 h-5" /> },
    { id: 'forms', label: 'النماذج', icon: <FileText className="w-5 h-5" /> },
    { id: 'calculators', label: 'الحاسبات', icon: <Calculator className="w-5 h-5" /> },
    { id: 'tools', label: 'الأدوات', icon: <Shield className="w-5 h-5" /> },
  ];

  const handleNavClick = (tab: AppTab) => {
    setActiveTab(tab);
    setSelectedCaseId(null);
  };

  if (!hydrated) {
    return (
      <div className="min-h-dvh bg-[#0B0B0D] flex flex-col items-center justify-center gap-4">
        <AlaMizanWordmark size="hero" />
        <p className="text-xs text-[#B8B1A1]">جارٍ فتح الخزنة المحلية الآمنة...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0B0B0D] text-[#F7F3E8] arabic-watermark flex flex-col">
      {/* Clean 3-Zone Top Bar Contract (Desktop & Mobile compact header) */}
      <header className="no-print sticky top-0 z-30 h-14 md:h-16 border-b border-[#D4AF37]/20 bg-[#0B0B0D]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="whitespace-nowrap shrink-0 focus-visible:outline-[#F0CB68]"
            aria-label="آل ميزان — الصفحة الرئيسية"
          >
            <AlaMizanWordmark size="sm" />
          </button>

          {/* Zone 2: Concise single-line navigation links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#C8BFA8]">
            {navItems.slice(1).map((item) => (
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

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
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

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        {activeCase ? (
          <CaseWorkspace
            caseFile={activeCase}
            sessions={snapshot.sessions}
            forms={snapshot.forms}
            onBack={() => setSelectedCaseId(null)}
            onUpdateCase={handleSaveCase}
            onAddSessionForCase={handleSaveSession}
            onOpenFormsForCase={(cid) => {
              setFormsPreselectedCaseId(cid);
              setSelectedCaseId(null);
              setActiveTab('forms');
            }}
            onNotify={notify}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            profile={snapshot.profile}
            cases={snapshot.cases}
            sessions={snapshot.sessions}
            syncQueue={syncQueue}
            onNavigate={handleNavClick}
            onOpenNewCase={() => {
              setActiveTab('cases');
              setShowCreateCaseModal(true);
            }}
            onSelectCase={(cid) => setSelectedCaseId(cid)}
            onLoadSampleData={handleLoadSampleData}
          />
        ) : activeTab === 'cases' ? (
          <CasesView
            cases={snapshot.cases}
            showCreateModal={showCreateCaseModal}
            onCloseCreateModal={() => setShowCreateCaseModal(false)}
            onOpenCreateModal={() => setShowCreateCaseModal(true)}
            onSaveCase={handleSaveCase}
            onDeleteCase={handleDeleteCase}
            onSelectCase={(cid) => setSelectedCaseId(cid)}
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
            onNotify={notify}
          />
        ) : activeTab === 'calculators' ? (
          <CalculatorsView holidays={snapshot.profile.customHolidays} />
        ) : (
          <ToolsView
            profile={snapshot.profile}
            cases={snapshot.cases}
            templates={snapshot.templates}
            collaborators={snapshot.collaborators}
            syncQueue={syncQueue}
            vaultSnapshot={snapshot}
            isOnline={isOnline}
            user={user}
            isSyncing={isSyncing}
            onUpdateProfile={handleUpdateProfile}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onAddCollaborator={handleAddCollaborator}
            onToggleCollaborator={handleToggleCollaborator}
            onImportSnapshot={handleImportSnapshot}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onRunSync={handleRunSync}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="no-print hidden md:block border-t border-[#D4AF37]/15 py-5">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4 text-xs text-[#918A7C]">
          <span>آل ميزان · Ala Mizan — أهلُ الميزان؛ نضعُ كلَّ روايةٍ في كفّةِ دليلها</span>
          <span>الأستاذ محمد زكريا السيد — المحامي</span>
        </div>
      </footer>

      {/* Mobile Thumb Bottom Navigation Bar (6 destinations, compact height >= 44px targets) */}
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
          <span>وضع عدم الاتصال — التعديلات محفوظة محلياً</span>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 max-w-sm rounded-xl bg-[#1C1A12] border border-[#D4AF37]/50 px-4 py-3 text-xs text-[#F7F3E8] shadow-2xl"
        >
          {toast}
        </div>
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
