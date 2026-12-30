import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  CreditCard,
  FileText,
  Home,
  Menu,
  MessageSquare,
  Settings,
  Smartphone,
  Sparkles,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AndroidDownloadModal } from './components/AndroidDownloadModal';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { QuizRunnerModal } from './components/QuizRunnerModal';
import { AiStudioView } from './components/views/AiStudioView';
import { CalendarView } from './components/views/CalendarView';
import { ChallengesView } from './components/views/ChallengesView';
import { CommunicationView } from './components/views/CommunicationView';
import { HomeView } from './components/views/HomeView';
import { NotesView } from './components/views/NotesView';
import { PlansSponsorsView } from './components/views/PlansSponsorsView';
import { ProfileView } from './components/views/ProfileView';
import { SettingsView } from './components/views/SettingsView';
import { SubjectsView } from './components/views/SubjectsView';
import { TasksView } from './components/views/TasksView';
import {
  DEFAULT_ANDROID_APK_URL,
  INITIAL_ACHIEVEMENTS,
  INITIAL_CHALLENGES,
  INITIAL_EVENTS,
  INITIAL_NOTES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROFILE,
  INITIAL_TASKS,
  INITIAL_THREADS,
  MASCOT_ASSETS,
  SUBJECTS_DATA,
} from './data/seedData';
import {
  auth,
  deleteNoteFromCloud,
  loadCloudNotes,
  signInWithGoogle,
  signOutFirebase,
  syncEventToCloud,
  syncNoteToCloud,
  syncProfileToCloud,
  syncTaskToCloud,
  testConnection,
} from './lib/firebase';
import type {
  AchievementItem,
  AppSettings,
  CalendarEventItem,
  ChallengeItem,
  ChatAttachment,
  ConversationThread,
  MascotAccessory,
  MascotTint,
  NavSection,
  NotificationItem,
  PlanId,
  QuizAttempt,
  QuizQuestion,
  StudyNote,
  StudyTask,
  SubjectData,
  UserProfile,
} from './types/piu';
import { isMobileUserAgent } from './utils/academicLogic';

const STORAGE_PREFIX = 'piuapunts_v1_';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'clar',
  fontSize: 'normal',
  reducedMotion: false,
  highContrast: false,
  notifyHomework: true,
  notifyExams: true,
  notifyStreak: true,
  notifyChallenges: true,
  androidDownloadUrl: DEFAULT_ANDROID_APK_URL,
};

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'inici', label: 'Inici', icon: Home },
  { id: 'assignatures', label: 'Assignatures', icon: BookOpen },
  { id: 'apunts', label: 'Apunts', icon: FileText },
  { id: 'tasques', label: 'Tasques', icon: CheckSquare },
  { id: 'calendari', label: 'Calendari', icon: Calendar },
  { id: 'estudi-ia', label: 'Estudi IA', icon: Sparkles },
  { id: 'comunicacio', label: 'Comunicació', icon: MessageSquare },
  { id: 'reptes', label: 'Reptes', icon: Trophy },
  { id: 'plans', label: 'Plans', icon: CreditCard },
  { id: 'perfil', label: 'Perfil', icon: UserIcon },
  { id: 'configuracio', label: 'Configuració', icon: Settings },
];

const MOBILE_TABS: NavSection[] = ['inici', 'assignatures', 'tasques', 'estudi-ia', 'perfil'];

interface ActiveQuizState {
  title: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  questions: QuizQuestion[];
}

function PiuApuntsShell() {
  const [section, setSection] = useState<NavSection>('inici');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [notesFilterSubject, setNotesFilterSubject] = useState<string>('totes');
  const [aiInitialSubjectId, setAiInitialSubjectId] = useState<string | undefined>(undefined);
  const [aiInitialNoteId, setAiInitialNoteId] = useState<string | undefined>(undefined);
  const [chatInitialThreadId, setChatInitialThreadId] = useState<string | null>(null);
  const [challengeFriend, setChallengeFriend] = useState<string | null>(null);

  // Auth state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [enteredApp, setEnteredApp] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    return loadJson<boolean>('entered', false);
  });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Persisted domain state
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadJson<UserProfile>('profile', INITIAL_PROFILE),
  );
  const [localAccounts, setLocalAccounts] = useState<Record<string, UserProfile>>(() =>
    loadJson<Record<string, UserProfile>>('accounts', {}),
  );
  const [notes, setNotes] = useState<StudyNote[]>(() =>
    loadJson<StudyNote[]>('notes', INITIAL_NOTES),
  );
  const [tasks, setTasks] = useState<StudyTask[]>(() =>
    loadJson<StudyTask[]>('tasks', INITIAL_TASKS),
  );
  const [events, setEvents] = useState<CalendarEventItem[]>(() =>
    loadJson<CalendarEventItem[]>('events', INITIAL_EVENTS),
  );
  const [challenges, setChallenges] = useState<ChallengeItem[]>(() =>
    loadJson<ChallengeItem[]>('challenges', INITIAL_CHALLENGES),
  );
  const [achievements, setAchievements] = useState<AchievementItem[]>(() =>
    loadJson<AchievementItem[]>('achievements', INITIAL_ACHIEVEMENTS),
  );
  const [threads, setThreads] = useState<ConversationThread[]>(() =>
    loadJson<ConversationThread[]>('threads', INITIAL_THREADS),
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadJson<NotificationItem[]>('notifications', INITIAL_NOTIFICATIONS),
  );
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = loadJson<AppSettings>('settings', DEFAULT_SETTINGS);
    if (!saved.androidDownloadUrl || !saved.androidDownloadUrl.trim()) {
      return { ...DEFAULT_SETTINGS, ...saved, androidDownloadUrl: DEFAULT_ANDROID_APK_URL };
    }
    return { ...DEFAULT_SETTINGS, ...saved };
  });
  const [quizHistory, setQuizHistory] = useState<QuizAttempt[]>(() =>
    loadJson<QuizAttempt[]>('quizHistory', []),
  );

  // UI overlays
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [androidModalOpen, setAndroidModalOpen] = useState(false);
  const [androidPromptIsMobile, setAndroidPromptIsMobile] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizState | null>(null);

  // Touch swipe state for mobile 5-tab navigation
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Persist to localStorage
  useEffect(() => saveJson('entered', enteredApp), [enteredApp]);
  useEffect(() => saveJson('profile', profile), [profile]);
  useEffect(() => saveJson('accounts', localAccounts), [localAccounts]);
  useEffect(() => saveJson('notes', notes), [notes]);
  useEffect(() => saveJson('tasks', tasks), [tasks]);
  useEffect(() => saveJson('events', events), [events]);
  useEffect(() => saveJson('challenges', challenges), [challenges]);
  useEffect(() => saveJson('achievements', achievements), [achievements]);
  useEffect(() => saveJson('threads', threads), [threads]);
  useEffect(() => saveJson('notifications', notifications), [notifications]);
  useEffect(() => saveJson('settings', settings), [settings]);
  useEffect(() => saveJson('quizHistory', quizHistory), [quizHistory]);

  // Apply theme and accessibility settings to documentElement
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldDark =
        settings.theme === 'fosc' || (settings.theme === 'sistema' && prefersDark);
      root.classList.toggle('dark', shouldDark);
    };
    applyTheme();
    root.classList.toggle('piu-contrast', settings.highContrast);
    root.classList.toggle('piu-reduced-motion', settings.reducedMotion);
    root.classList.toggle('piu-text-lg', settings.fontSize === 'gran');
    root.classList.toggle('piu-text-xl', settings.fontSize === 'molt-gran');

    if (settings.theme === 'sistema') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [settings]);

  // Firebase Auth listener & connection check
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCloudUser(user);
      if (user) {
        setProfile((prev) => ({
          ...prev,
          fullName: user.displayName || prev.fullName,
          email: user.email || prev.email,
          isDemoData: false,
        }));
        if (user.emailVerified) {
          try {
            const cloudNotes = await loadCloudNotes(user.uid);
            if (cloudNotes.length > 0) {
              setNotes((prev) => {
                const map = new Map(prev.map((n) => [n.id, n]));
                cloudNotes.forEach((cn) => map.set(cn.id, cn));
                return Array.from(map.values());
              });
            }
          } catch {
            // Silently keep local notes if cloud read isn't populated yet
          }
        }
      }
    });
    return () => unsub();
  }, []);

  // Show Android download prompt once on mobile viewports
  useEffect(() => {
    const alreadyDismissed = sessionStorage.getItem('piu_android_dismissed') === '1';
    const isNarrow = window.innerWidth < 768 || isMobileUserAgent(navigator.userAgent);
    if (isNarrow && !alreadyDismissed) {
      setAndroidPromptIsMobile(true);
      setAndroidModalOpen(true);
    }
  }, []);

  const canSyncCloud = Boolean(cloudUser && cloudUser.emailVerified);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        const nextProfile: UserProfile = {
          ...profile,
          fullName: cred.user.displayName || profile.fullName,
          email: cred.user.email || profile.email,
          isDemoData: false,
        };
        setProfile(nextProfile);
        setEnteredApp(true);
        if (cred.user.emailVerified) {
          syncProfileToCloud(cred.user.uid, nextProfile).catch(() => {});
        }
      }
    } catch {
      setAuthError(
        "No s'ha pogut completar l'accés amb Google. Pots provar el registre amb correu o entrar a la vista de mostra.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterLocal = (newProfile: UserProfile) => {
    setLocalAccounts((prev) => ({
      ...prev,
      [newProfile.email.toLowerCase()]: newProfile,
    }));
    setProfile(newProfile);
    setEnteredApp(true);
  };

  const handleLoginLocal = (email: string): boolean => {
    const found = localAccounts[email.toLowerCase()];
    if (found) {
      setProfile(found);
      setEnteredApp(true);
      return true;
    }
    if (email.toLowerCase() === INITIAL_PROFILE.email.toLowerCase()) {
      setProfile(INITIAL_PROFILE);
      setEnteredApp(true);
      return true;
    }
    return false;
  };

  const handleSignOut = async () => {
    if (cloudUser) {
      await signOutFirebase().catch(() => {});
    }
    setEnteredApp(false);
    setSection('inici');
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    if (next !== 'assignatures') setSelectedSubjectId(null);
  };

  const handleUpdateProfile = (next: UserProfile) => {
    setProfile(next);
    setLocalAccounts((prev) => ({ ...prev, [next.email.toLowerCase()]: next }));
    if (canSyncCloud && cloudUser) {
      syncProfileToCloud(cloudUser.uid, next).catch(() => {});
    }
  };

  const handleAddNote = (note: StudyNote) => {
    setNotes((prev) => [note, ...prev]);
    if (canSyncCloud && cloudUser) {
      syncNoteToCloud(cloudUser.uid, note).catch(() => {});
    }
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (canSyncCloud && cloudUser) {
      deleteNoteFromCloud(cloudUser.uid, id).catch(() => {});
    }
  };

  const handleToggleNoteBookmark = (id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, bookmarked: !n.bookmarked } : n)));
  };

  const handleAddTask = (task: StudyTask) => {
    setTasks((prev) => [task, ...prev]);
    if (canSyncCloud && cloudUser) {
      syncTaskToCloud(cloudUser.uid, task).catch(() => {});
    }
  };

  const handleUpdateTask = (updated: StudyTask) => {
    const previous = tasks.find((t) => t.id === updated.id);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (canSyncCloud && cloudUser) {
      syncTaskToCloud(cloudUser.uid, updated).catch(() => {});
    }
    if (previous && previous.status !== 'completada' && updated.status === 'completada') {
      setChallenges((prev) =>
        prev.map((c) =>
          c.id === 'ch-daily-3' || c.id === 'ch-week-1'
            ? { ...c, progress: Math.min(c.goal, c.progress + 1) }
            : c,
        ),
      );
      setProfile((prev) => ({ ...prev, points: prev.points + 15 }));
    }
  };

  const handleToggleTaskStatus = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    handleUpdateTask({
      ...task,
      status: task.status === 'completada' ? 'pendent' : 'completada',
    });
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddEvent = (ev: CalendarEventItem) => {
    setEvents((prev) => [...prev, ev]);
    if (canSyncCloud && cloudUser) {
      syncEventToCloud(cloudUser.uid, ev).catch(() => {});
    }
  };

  const handleDeleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const handleClaimChallenge = (id: string) => {
    const found = challenges.find((c) => c.id === id);
    if (!found || found.claimed || found.progress < found.goal) return;
    setChallenges((prev) => prev.map((c) => (c.id === id ? { ...c, claimed: true } : c)));
    handleUpdateProfile({ ...profile, points: profile.points + found.rewardPoints });
  };

  const handleUpdateMascot = (updates: {
    mascotName?: string;
    mascotTint?: MascotTint;
    mascotAccessory?: MascotAccessory;
  }) => {
    handleUpdateProfile({ ...profile, ...updates });
  };

  const handleSendMessage = (threadId: string, text: string, attachment?: ChatAttachment) => {
    const timeLabel = new Date().toLocaleTimeString('ca-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              unread: 0,
              messages: [
                ...t.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender: 'me',
                  senderName: 'Tu',
                  text,
                  timestamp: `Avui, ${timeLabel}`,
                  attachment,
                },
              ],
            }
          : t,
      ),
    );
  };

  const handleStartSubjectQuiz = (subj: SubjectData) => {
    setActiveQuiz({
      title: `Test: ${subj.name}`,
      subjectId: subj.id,
      subjectName: subj.name,
      topic: subj.topics[0]?.title || 'Repàs general',
      questions: subj.quiz,
    });
  };

  const handleQuizComplete = (result: {
    subjectId: string;
    topic: string;
    correct: number;
    total: number;
    durationSec: number;
    mastered: string[];
    toReview: string[];
  }) => {
    const attempt: QuizAttempt = {
      id: `qa-${Date.now()}`,
      ...result,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [attempt, ...quizHistory];
    setQuizHistory(nextHistory);
    const earned = result.correct * 10 + 15;
    handleUpdateProfile({ ...profile, points: profile.points + earned });
    setChallenges((prev) =>
      prev.map((c) =>
        c.id === 'ch-daily-1'
          ? { ...c, progress: Math.min(c.goal, c.progress + 1) }
          : c,
      ),
    );
    if (nextHistory.length >= 3) {
      setAchievements((prev) =>
        prev.map((a) => (a.id === 'ach-4' ? { ...a, unlocked: true } : a)),
      );
    }
  };

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const handleCloseAndroidModal = () => {
    sessionStorage.setItem('piu_android_dismissed', '1');
    setAndroidModalOpen(false);
  };

  // Horizontal touch swipe between 5 mobile primary tabs
  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select, [role="dialog"]')) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || window.innerWidth >= 768) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 75 || Math.abs(dy) > 55) return;
    const idx = MOBILE_TABS.indexOf(section);
    if (idx < 0) return;
    if (dx < 0 && idx < MOBILE_TABS.length - 1) setSection(MOBILE_TABS[idx + 1]);
    if (dx > 0 && idx > 0) setSection(MOBILE_TABS[idx - 1]);
  };

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === section)?.label || 'PiuApunts';

  if (!enteredApp) {
    return (
      <>
        <AuthGate
          onGoogleLogin={handleGoogleLogin}
          onRegisterLocal={handleRegisterLocal}
          onLoginLocal={handleLoginLocal}
          onEnterDemo={() => {
            setProfile(INITIAL_PROFILE);
            setEnteredApp(true);
          }}
          onOpenAndroidModal={() => {
            setAndroidPromptIsMobile(false);
            setAndroidModalOpen(true);
          }}
          authBusy={authBusy}
          authError={authError}
        />
        <AndroidDownloadModal
          open={androidModalOpen}
          downloadUrl={settings.androidDownloadUrl}
          isMobilePrompt={androidPromptIsMobile}
          onClose={handleCloseAndroidModal}
          onContinueWeb={handleCloseAndroidModal}
        />
      </>
    );
  }

  return (
    <div
      className="min-h-screen bg-[var(--piu-canvas)] text-[var(--piu-text)] flex"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-[248px] flex-col border-r border-[var(--piu-border)] bg-[var(--piu-surface)] z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-[var(--piu-border)] shrink-0">
          <img
            src={MASCOT_ASSETS.icon}
            alt="Logotip de PiuApunts"
            className="w-9 h-9 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="text-base font-extrabold text-[var(--piu-navy)] leading-none tracking-tight">
              PiuApunts
            </p>
            <p className="text-[10px] text-[var(--piu-text-muted)] mt-1 truncate">
              Estudia, avança i guanya
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto piu-scroll p-3 space-y-0.5" aria-label="Navegació principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B]'
                    : 'text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)] hover:text-[var(--piu-navy)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--piu-border)] shrink-0">
          <button
            type="button"
            onClick={() => {
              setAndroidPromptIsMobile(false);
              setAndroidModalOpen(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] py-2 px-3 text-xs font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
            App per a Android
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[var(--piu-surface)] border-r border-[var(--piu-border)] flex flex-col h-full z-10 shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--piu-border)]">
              <div className="flex items-center gap-2.5">
                <img
                  src={MASCOT_ASSETS.icon}
                  alt="PiuApunts"
                  className="w-8 h-8 rounded-lg object-cover"
                />
                <span className="font-extrabold text-[var(--piu-navy)]">PiuApunts</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tanca el menú"
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B]'
                        : 'text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[var(--piu-border)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAndroidPromptIsMobile(true);
                  setAndroidModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs py-2.5 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                Descarrega l&apos;app Android
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:ml-[248px] flex flex-col min-w-0 min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 md:h-16 bg-[var(--piu-surface)]/95 backdrop-blur-sm border-b border-[var(--piu-border)] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Obre el menú de seccions"
              className="md:hidden p-2 -ml-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 text-[var(--piu-navy)]" />
            </button>
            <img
              src={MASCOT_ASSETS.icon}
              alt="PiuApunts"
              className="md:hidden w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="text-sm sm:text-base font-bold text-[var(--piu-navy)] truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => {
                setAndroidPromptIsMobile(false);
                setAndroidModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#55B8A7]" />
              Android
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notificacions"
              className="relative p-2 rounded-xl hover:bg-[var(--piu-surface-muted)] cursor-pointer"
            >
              <Bell className="w-5 h-5 text-[var(--piu-navy)]" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D97706]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('perfil')}
              aria-label="Obre el perfil"
              className="inline-flex items-center gap-2 rounded-xl hover:bg-[var(--piu-surface-muted)] pl-2 pr-2.5 py-1.5 cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-[#F5C84C] text-[#1E2B3B] font-extrabold text-xs flex items-center justify-center shrink-0">
                {(profile.fullName || 'P').charAt(0).toUpperCase()}
              </span>
              <span className="hidden lg:inline text-xs font-semibold text-[var(--piu-navy)] max-w-[110px] truncate">
                {profile.fullName.split(' ')[0]}
              </span>
            </button>

            {/* Notification Popover */}
            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] shadow-xl p-4 z-40 piu-enter">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-[var(--piu-navy)]">Notificacions</p>
                  <button
                    type="button"
                    onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                    className="text-[11px] font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                  >
                    Marca llegides
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)),
                        );
                        navigate(n.targetSection);
                      }}
                      className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                        n.read
                          ? 'border-transparent hover:bg-[var(--piu-surface-muted)]'
                          : 'border-[#F5C84C]/60 bg-[var(--piu-yellow-soft)]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[var(--piu-navy)]">{n.title}</p>
                      <p className="text-[11px] text-[var(--piu-text-muted)] mt-0.5">{n.body}</p>
                      <p className="text-[10px] text-[var(--piu-text-muted)] mt-1">{n.time}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-7xl w-full mx-auto min-w-0">
          {section === 'inici' && (
            <HomeView
              profile={profile}
              subjects={SUBJECTS_DATA}
              tasks={tasks}
              events={events}
              challenges={challenges}
              onNavigate={navigate}
              onSelectSubject={(id) => {
                setSelectedSubjectId(id);
                setSection('assignatures');
              }}
              onStartDailyChallenge={() => navigate('reptes')}
              onToggleTaskStatus={handleToggleTaskStatus}
            />
          )}

          {section === 'assignatures' && (
            <SubjectsView
              subjects={SUBJECTS_DATA}
              notes={notes}
              tasks={tasks}
              selectedSubjectId={selectedSubjectId}
              onSelectSubject={setSelectedSubjectId}
              onStartQuiz={handleStartSubjectQuiz}
              onOpenAiWithSubject={(id) => {
                setAiInitialSubjectId(id);
                setSection('estudi-ia');
              }}
              onOpenTeacherChat={(subjId) => {
                const match = threads.find((t) => t.kind === 'professor' && t.subjectId === subjId);
                setChatInitialThreadId(match?.id || null);
                setSection('comunicacio');
              }}
              onOpenNotesForSubject={(id) => {
                setNotesFilterSubject(id);
                setSection('apunts');
              }}
              onToggleTaskStatus={handleToggleTaskStatus}
            />
          )}

          {section === 'apunts' && (
            <NotesView
              notes={notes}
              subjects={SUBJECTS_DATA}
              initialSubjectFilter={notesFilterSubject}
              onAddNote={handleAddNote}
              onDeleteNote={handleDeleteNote}
              onToggleBookmark={handleToggleNoteBookmark}
              onOpenInAi={(noteId) => {
                setAiInitialNoteId(noteId);
                setSection('estudi-ia');
              }}
            />
          )}

          {section === 'tasques' && (
            <TasksView
              tasks={tasks}
              subjects={SUBJECTS_DATA}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {section === 'calendari' && (
            <CalendarView
              events={events}
              subjects={SUBJECTS_DATA}
              onAddEvent={handleAddEvent}
              onDeleteEvent={handleDeleteEvent}
            />
          )}

          {section === 'estudi-ia' && (
            <AiStudioView
              profile={profile}
              subjects={SUBJECTS_DATA}
              notes={notes}
              initialSubjectId={aiInitialSubjectId}
              initialNoteId={aiInitialNoteId}
              onSaveGeneratedNote={handleAddNote}
              onLaunchGeneratedQuiz={(params) => setActiveQuiz(params)}
            />
          )}

          {section === 'comunicacio' && (
            <CommunicationView
              threads={threads}
              initialThreadId={chatInitialThreadId}
              onSendMessage={handleSendMessage}
              onChallengeFriend={(friendName) => {
                setChallengeFriend(friendName);
                setSection('reptes');
              }}
            />
          )}

          {section === 'reptes' && (
            <ChallengesView
              profile={profile}
              subjects={SUBJECTS_DATA}
              challenges={challenges}
              achievements={achievements}
              preselectedFriend={challengeFriend}
              onClaimChallenge={handleClaimChallenge}
              onUpdateMascot={handleUpdateMascot}
              onLaunchDailyQuiz={(params) => setActiveQuiz(params)}
              onAddPoints={(pts) => handleUpdateProfile({ ...profile, points: profile.points + pts })}
            />
          )}

          {section === 'plans' && (
            <PlansSponsorsView
              currentPlanId={profile.planId}
              onSelectPlan={(planId: PlanId) => handleUpdateProfile({ ...profile, planId })}
            />
          )}

          {section === 'perfil' && (
            <ProfileView
              profile={profile}
              subjects={SUBJECTS_DATA}
              notesCount={notes.length}
              completedTasksCount={tasks.filter((t) => t.status === 'completada').length}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {section === 'configuracio' && (
            <SettingsView
              settings={settings}
              userEmail={profile.email}
              isCloudUser={canSyncCloud}
              onUpdateSettings={setSettings}
              onOpenAndroidModal={() => {
                setAndroidPromptIsMobile(false);
                setAndroidModalOpen(true);
              }}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 primary tabs) */}
      <nav
        aria-label="Navegació mòbil"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[var(--piu-surface)]/95 backdrop-blur-sm border-t border-[var(--piu-border)] grid grid-cols-5"
      >
        {MOBILE_TABS.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[#D97706] dark:text-[#F5C84C]' : 'text-[var(--piu-text-muted)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <AndroidDownloadModal
        open={androidModalOpen}
        downloadUrl={settings.androidDownloadUrl}
        isMobilePrompt={androidPromptIsMobile}
        onClose={handleCloseAndroidModal}
        onContinueWeb={handleCloseAndroidModal}
      />

      <QuizRunnerModal
        open={Boolean(activeQuiz)}
        title={activeQuiz?.title || ''}
        subjectName={activeQuiz?.subjectName || ''}
        subjectId={activeQuiz?.subjectId || ''}
        topic={activeQuiz?.topic || ''}
        questions={activeQuiz?.questions || []}
        mascotTint={profile.mascotTint}
        mascotAccessory={profile.mascotAccessory}
        onClose={() => setActiveQuiz(null)}
        onComplete={handleQuizComplete}
        onOpenNotes={() => {
          if (activeQuiz?.subjectId) setNotesFilterSubject(activeQuiz.subjectId);
          setSection('apunts');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PiuApuntsShell />
    </ErrorBoundary>
  );
}
