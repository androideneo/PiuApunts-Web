import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  CreditCard,
  FileText,
  Globe,
  Home,
  Loader2,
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
import { MascotAvatar } from './components/MascotAvatar';
import { QuizRunnerModal } from './components/QuizRunnerModal';
import { AiStudioView, type AiStudioSharedState } from './components/views/AiStudioView';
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
import { getMascotDef } from './data/mascots';
import {
  ADMIN_EMAIL,
  auth,
  changeFirebasePassword,
  deleteAiChatFromCloud,
  deleteEventFromCloud,
  deleteNoteFromCloud,
  deleteTaskFromCloud,
  fetchRemoteAndroidApkUrl,
  getAuthProviderFlags,
  loadCloudAiChats,
  loadCloudEvents,
  loadCloudNotes,
  loadCloudProfile,
  loadCloudProfileStatus,
  loadCloudTasks,
  loadSharedChallengeFromCloud,
  mapAuthErrorMessage,
  registerWithEmail,
  saveRemoteAndroidApkUrl,
  saveSharedChallengeToCloud,
  sendDirectChatMessageToCloud,
  sendFirebasePasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutFirebase,
  syncAiChatToCloud,
  syncEventToCloud,
  syncNoteToCloud,
  syncProfileToCloud,
  syncTaskToCloud,
  testConnection,
} from './lib/firebase';
import { getLanguageMeta, getTranslations, SUPPORTED_LANGUAGES } from './i18n/translations';
import type {
  AchievementItem,
  AiBackgroundJob,
  AiChatMessage,
  AiChatThread,
  AiStudioTab,
  AppLanguage,
  AppSettings,
  CalendarEventItem,
  ChallengeItem,
  ChatAttachment,
  ChatMessage,
  ConversationThread,
  MascotAccessory,
  MascotId,
  MascotTint,
  NavSection,
  NoteFileType,
  NotificationItem,
  OrganizedNoteRef,
  PlanId,
  QuizAttempt,
  QuizQuestion,
  ShareableChallenge,
  StudyNote,
  StudyTask,
  SubjectData,
  UserProfile,
} from './types/piu';
import { isMobileUserAgent } from './utils/academicLogic';
import {
  applyPointsReward,
  buyStreakFreeze,
  claimDailyBonus,
  decodeShareableChallenge,
  detectSubjectAndTopicHeuristic,
  makeEmailChatId,
  unlockMascotWithPoints,
} from './utils/gamification';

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
  language: 'ca',
  fontSize: 'normal',
  reducedMotion: false,
  highContrast: false,
  notifyHomework: true,
  notifyExams: true,
  notifyStreak: true,
  notifyChallenges: true,
  notifyAiComplete: true,
  browserNotifications: false,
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
    const saved = loadJson<Partial<AppSettings>>('settings', DEFAULT_SETTINGS);
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      language: saved.language || 'ca',
      androidDownloadUrl:
        saved.androidDownloadUrl && saved.androidDownloadUrl.trim()
          ? saved.androidDownloadUrl
          : DEFAULT_ANDROID_APK_URL,
    };
    return merged;
  });
  const [aiChats, setAiChats] = useState<AiChatThread[]>(() =>
    loadJson<AiChatThread[]>('aiChats', []),
  );
  const [quizHistory, setQuizHistory] = useState<QuizAttempt[]>(() =>
    loadJson<QuizAttempt[]>('quizHistory', []),
  );
  const [sharedChallenges, setSharedChallenges] = useState<ShareableChallenge[]>(() =>
    loadJson<ShareableChallenge[]>('sharedChallenges', []),
  );
  const [pendingInvitedChallenge, setPendingInvitedChallenge] =
    useState<ShareableChallenge | null>(null);

  // UI overlays & auth provider refresh counter
  const [authVersion, setAuthVersion] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [androidModalOpen, setAndroidModalOpen] = useState(false);
  const [androidPromptIsMobile, setAndroidPromptIsMobile] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizState | null>(null);
  const [toastNotif, setToastNotif] = useState<NotificationItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persistent background AI state (lives in shell so switching views never cancels jobs)
  const [aiSharedState, setAiSharedState] = useState<AiStudioSharedState>(() => ({
    activeTab: 'xat',
    activeThreadId: loadJson<AiChatThread[]>('aiChats', [])[0]?.id || null,
    busyChatThreadIds: [],
    toolBusy: null,
    toolError: '',
    generatedTitle: '',
    generatedText: '',
    generatedCards: [],
    pendingQuiz: null,
    researchBusy: false,
    researchError: '',
    researchReport: '',
    researchCitations: [],
    researchModeNote: '',
    fileBusy: false,
    fileError: '',
    fileResult: '',
    fileResultName: '',
    activeJobs: [],
  }));

  // Refs for fresh values inside async background AI callbacks
  const sectionRef = useRef<NavSection>(section);
  const settingsRef = useRef<AppSettings>(settings);
  const profileRef = useRef<UserProfile>(profile);
  const cloudUserRef = useRef<User | null>(cloudUser);
  const aiTabRef = useRef<AiStudioTab>(aiSharedState.activeTab);
  const aiThreadRef = useRef<string | null>(aiSharedState.activeThreadId);
  const aiChatsRef = useRef<AiChatThread[]>(aiChats);

  useEffect(() => {
    sectionRef.current = section;
  }, [section]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    cloudUserRef.current = cloudUser;
  }, [cloudUser]);
  useEffect(() => {
    aiChatsRef.current = aiChats;
  }, [aiChats]);
  useEffect(() => {
    aiTabRef.current = aiSharedState.activeTab;
    aiThreadRef.current = aiSharedState.activeThreadId;
  }, [aiSharedState.activeTab, aiSharedState.activeThreadId]);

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
  useEffect(() => saveJson('aiChats', aiChats), [aiChats]);
  useEffect(() => saveJson('quizHistory', quizHistory), [quizHistory]);
  useEffect(() => saveJson('sharedChallenges', sharedChallenges), [sharedChallenges]);

  const langMeta = getLanguageMeta(settings.language);
  const t = getTranslations(settings.language);
  const isRtl = langMeta.dir === 'rtl';

  // Apply language & text direction (RTL for Arabic)
  useEffect(() => {
    document.documentElement.lang = settings.language;
    document.documentElement.dir = langMeta.dir;
  }, [settings.language, langMeta.dir]);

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

  // Fetch public APK download link from Firestore on boot
  useEffect(() => {
    fetchRemoteAndroidApkUrl().then((remoteUrl) => {
      if (remoteUrl) {
        setSettings((prev) => ({ ...prev, androidDownloadUrl: remoteUrl }));
      }
    });
  }, []);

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
            const [cloudProfile, cloudNotes, cloudTasks, cloudEvents, cloudChats] =
              await Promise.all([
                loadCloudProfile(user.uid).catch(() => null),
                loadCloudNotes(user.uid).catch(() => []),
                loadCloudTasks(user.uid).catch(() => []),
                loadCloudEvents(user.uid).catch(() => []),
                loadCloudAiChats(user.uid).catch(() => []),
              ]);

            if (cloudProfile) {
              setProfile((prev) => ({
                ...prev,
                ...cloudProfile,
                fullName: cloudProfile.fullName || user.displayName || prev.fullName,
                email: user.email || cloudProfile.email || prev.email,
                isDemoData: false,
              }));
              if (cloudProfile.language) {
                setSettings((prev) => ({ ...prev, language: cloudProfile.language! }));
              }
            }
            if (cloudNotes.length > 0) {
              setNotes((prev) => {
                const map = new Map(prev.map((n) => [n.id, n]));
                cloudNotes.forEach((cn) => map.set(cn.id, cn));
                return Array.from(map.values());
              });
            }
            if (cloudTasks.length > 0) {
              setTasks((prev) => {
                const map = new Map(prev.map((tk) => [tk.id, tk]));
                cloudTasks.forEach((ct) => map.set(ct.id, ct));
                return Array.from(map.values());
              });
            }
            if (cloudEvents.length > 0) {
              setEvents((prev) => {
                const map = new Map(prev.map((ev) => [ev.id, ev]));
                cloudEvents.forEach((ce) => map.set(ce.id, ce));
                return Array.from(map.values());
              });
            }
            if (cloudChats.length > 0) {
              setAiChats((prev) => {
                const map = new Map(prev.map((ch) => [ch.id, ch]));
                cloudChats.forEach((cc) => map.set(cc.id, cc));
                return Array.from(map.values()).sort((a, b) =>
                  b.updatedAt.localeCompare(a.updatedAt),
                );
              });
            }
          } catch {
            // Silently keep local state if cloud read isn't populated yet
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

  // Load shareable challenge invite from URL (?challenge=ID#chdata=TOKEN)
  const openChallengeFromLocation = async (rawUrl: string) => {
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      const challengeId = parsed.searchParams.get('challenge');
      const hashMatch = parsed.hash.match(/chdata=([^&]+)/);
      const token = hashMatch?.[1] || '';

      if (!challengeId && !token) return;

      let loaded: ShareableChallenge | null = null;
      if (challengeId) {
        loaded = await loadSharedChallengeFromCloud(challengeId).catch(() => null);
      }
      if (!loaded && token) {
        loaded = decodeShareableChallenge(token);
      }
      if (loaded) {
        setPendingInvitedChallenge(loaded);
        setSharedChallenges((prev) => {
          const rest = prev.filter((item) => item.id !== loaded!.id);
          return [loaded!, ...rest].slice(0, 30);
        });
        setEnteredApp(true);
        setSection('reptes');
      }
    } catch {
      // Ignore malformed challenge invite URLs cleanly
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('challenge') || window.location.hash.includes('chdata=')) {
      void openChallengeFromLocation(window.location.href);
    }
  }, []);

  const canSyncCloud = Boolean(cloudUser && cloudUser.emailVerified);
  const hasCloudSession = Boolean(cloudUser);
  const providerFlags = getAuthProviderFlags(cloudUser);
  // authVersion ensures UI updates right after linking a password on a Google-only session
  void authVersion;
  const isAdmin = Boolean(
    cloudUser &&
      cloudUser.emailVerified &&
      cloudUser.email?.toLowerCase() === ADMIN_EMAIL,
  );

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        const cleanBase: UserProfile = {
          ...INITIAL_PROFILE,
          fullName: cred.user.displayName || 'Estudiant',
          email: cred.user.email || '',
          language: settings.language,
          streak: 1,
          points: 0,
          isDemoData: false,
        };

        if (cred.user.emailVerified) {
          const result = await loadCloudProfileStatus(cred.user.uid).catch(() => ({
            status: 'error' as const,
            profile: null,
          }));
          if (result.status === 'found' && result.profile) {
            const cloudProfile = result.profile;
            const mergedProfile: UserProfile = {
              ...cleanBase,
              ...cloudProfile,
              fullName: cloudProfile.fullName || cred.user.displayName || 'Estudiant',
              email: cred.user.email || cloudProfile.email || '',
              streak: cloudProfile.streak ?? 0,
              points: cloudProfile.points ?? 0,
              isDemoData: false,
            };
            setProfile(mergedProfile);
            if (cloudProfile.language) {
              setSettings((prev) => ({ ...prev, language: cloudProfile.language! }));
            }
          } else {
            setProfile(cleanBase);
            if (result.status === 'missing') {
              syncProfileToCloud(cred.user.uid, cleanBase).catch(() => {});
            }
          }
        } else {
          setProfile(cleanBase);
        }
        setEnteredApp(true);
      }
    } catch {
      setAuthError(
        "No s'ha pogut completar l'accés amb Google. Pots provar el registre amb correu o entrar a la vista de mostra.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailLogin = async (
    email: string,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    setAuthError('');
    try {
      const cred = await signInWithEmail(email, password);
      const cleanBase: UserProfile = {
        ...INITIAL_PROFILE,
        fullName: cred.user.displayName || email.split('@')[0] || 'Estudiant',
        email: cred.user.email || email,
        language: settings.language,
        streak: 1,
        points: 0,
        isDemoData: false,
      };
      const result = await loadCloudProfileStatus(cred.user.uid).catch(() => ({
        status: 'error' as const,
        profile: null,
      }));
      if (result.status === 'found' && result.profile) {
        const cloudProfile = result.profile;
        setProfile({
          ...cleanBase,
          ...cloudProfile,
          fullName: cloudProfile.fullName || cleanBase.fullName,
          email: cred.user.email || cloudProfile.email || email,
          streak: cloudProfile.streak ?? 0,
          points: cloudProfile.points ?? 0,
          isDemoData: false,
        });
        if (cloudProfile.language) {
          setSettings((prev) => ({ ...prev, language: cloudProfile.language! }));
        }
      } else {
        setProfile(cleanBase);
      }
      setEnteredApp(true);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthErrorMessage(error) };
    }
  };

  const handleEmailRegister = async (
    newProfile: UserProfile,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    setAuthError('');
    try {
      const cred = await registerWithEmail(newProfile.email, password);
      const finalProfile: UserProfile = {
        ...newProfile,
        email: cred.user.email || newProfile.email,
        isDemoData: false,
      };
      setProfile(finalProfile);
      setLocalAccounts((prev) => ({
        ...prev,
        [finalProfile.email.toLowerCase()]: finalProfile,
      }));
      syncProfileToCloud(cred.user.uid, finalProfile).catch(() => {});
      setEnteredApp(true);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthErrorMessage(error) };
    }
  };

  const handleSendPasswordReset = async (
    email: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      await sendFirebasePasswordReset(email);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapAuthErrorMessage(error) };
    }
  };

  const handleChangePassword = async (params: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ ok: boolean; mode?: 'updated' | 'linked'; error?: string }> => {
    try {
      const mode = await changeFirebasePassword(params);
      setAuthVersion((v) => v + 1);
      return { ok: true, mode };
    } catch (error) {
      return { ok: false, error: mapAuthErrorMessage(error) };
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

  const updateProfileSafely = (updater: (curr: UserProfile) => UserProfile) => {
    setProfile((curr) => {
      const next = updater(curr);
      profileRef.current = next;
      setLocalAccounts((prev) => ({ ...prev, [next.email.toLowerCase()]: next }));
      const cu = cloudUserRef.current;
      if (cu && cu.emailVerified) {
        syncProfileToCloud(cu.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleUpdateProfile = (next: UserProfile) => {
    updateProfileSafely(() => next);
  };

  const handleRewardPoints = (basePoints: number, label: string) => {
    updateProfileSafely((curr) => applyPointsReward(curr, basePoints, label).profile);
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

  const handleChangeLanguage = (lang: AppLanguage) => {
    setSettings((prev) => ({ ...prev, language: lang }));
    const nextProfile: UserProfile = { ...profile, language: lang };
    setProfile(nextProfile);
    if (canSyncCloud && cloudUser) {
      syncProfileToCloud(cloudUser.uid, nextProfile).catch(() => {});
    }
  };

  const handleSaveAdminApkUrl = async (url: string) => {
    await saveRemoteAndroidApkUrl(url);
    setSettings((prev) => ({ ...prev, androidDownloadUrl: url }));
  };

  const handleUpsertAiChat = (thread: AiChatThread) => {
    setAiChats((prev) => {
      const rest = prev.filter((item) => item.id !== thread.id);
      return [thread, ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
    if (canSyncCloud && cloudUser) {
      syncAiChatToCloud(cloudUser.uid, thread).catch(() => {});
    }
  };

  const handleDeleteAiChat = (chatId: string) => {
    setAiChats((prev) => prev.filter((item) => item.id !== chatId));
    if (canSyncCloud && cloudUser) {
      deleteAiChatFromCloud(cloudUser.uid, chatId).catch(() => {});
    }
  };

  const openNotificationTarget = (notif: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item)),
    );
    if (notif.targetSection === 'estudi-ia') {
      setAiSharedState((prev) => ({
        ...prev,
        activeTab: notif.targetAiTab || prev.activeTab,
        activeThreadId: notif.targetChatId || prev.activeThreadId,
      }));
    }
    setToastNotif((prev) => (prev?.id === notif.id ? null : prev));
    navigate(notif.targetSection);
  };

  const showToast = (notif: NotificationItem) => {
    setToastNotif(notif);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastNotif((curr) => (curr?.id === notif.id ? null : curr));
    }, 7500);
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setSettings((prev) => ({ ...prev, browserNotifications: true, notifyAiComplete: true }));
      }
    } catch {
      // Ignore permission errors cleanly
    }
  };

  const notifyAiFinished = (params: {
    title: string;
    body: string;
    targetAiTab: AiStudioTab;
    targetChatId?: string;
    forceToast?: boolean;
  }) => {
    if (settingsRef.current.notifyAiComplete === false) return;
    const isCurrentlyViewingTarget =
      !document.hidden &&
      sectionRef.current === 'estudi-ia' &&
      aiTabRef.current === params.targetAiTab &&
      (params.targetAiTab !== 'xat' ||
        !params.targetChatId ||
        aiThreadRef.current === params.targetChatId);

    const timeLabel = new Date().toLocaleTimeString('ca-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const notif: NotificationItem = {
      id: `notif-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: params.title,
      body: params.body,
      time: `Avui, ${timeLabel}`,
      read: isCurrentlyViewingTarget,
      targetSection: 'estudi-ia',
      targetAiTab: params.targetAiTab,
      targetChatId: params.targetChatId,
    };

    setNotifications((prev) => [notif, ...prev].slice(0, 40));

    if (!isCurrentlyViewingTarget || params.forceToast) {
      showToast(notif);
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      settingsRef.current.browserNotifications &&
      (!isCurrentlyViewingTarget || document.hidden)
    ) {
      try {
        const browserNotif = new Notification(params.title, {
          body: params.body,
          icon: '/favicon.ico',
          tag: notif.id,
        });
        browserNotif.onclick = () => {
          window.focus();
          openNotificationTarget(notif);
          browserNotif.close();
        };
      } catch {
        // Ignore browser notification errors in restricted iframes
      }
    }
  };

  const addAiJob = (job: AiBackgroundJob) => {
    setAiSharedState((prev) => ({
      ...prev,
      activeJobs: [...prev.activeJobs, job],
    }));
  };

  const removeAiJob = (jobId: string) => {
    setAiSharedState((prev) => ({
      ...prev,
      activeJobs: prev.activeJobs.filter((j) => j.id !== jobId),
    }));
  };

  const appendAiThreadMessage = (params: {
    threadId: string;
    subjectId: string;
    topic: string;
    title: string;
    message: AiChatMessage;
    fallbackBase?: AiChatMessage[];
  }) => {
    const existing = aiChatsRef.current.find((th) => th.id === params.threadId);
    const baseMessages = existing?.messages?.length
      ? existing.messages
      : params.fallbackBase || [];
    const nextThread: AiChatThread = {
      id: params.threadId,
      title: existing?.title || params.title,
      subjectId: existing?.subjectId || params.subjectId,
      topic: existing?.topic || params.topic,
      messages: [...baseMessages, params.message],
      updatedAt: new Date().toISOString(),
    };
    const nextList = [
      nextThread,
      ...aiChatsRef.current.filter((th) => th.id !== params.threadId),
    ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    aiChatsRef.current = nextList;
    setAiChats(nextList);
    const cu = cloudUserRef.current;
    if (cu && cu.emailVerified) {
      syncAiChatToCloud(cu.uid, nextThread).catch(() => {});
    }
  };

  const mapMimeToNoteFileType = (fileName: string, mimeType: string): NoteFileType => {
    const lower = fileName.toLowerCase();
    if (mimeType.includes('pdf') || lower.endsWith('.pdf')) return 'pdf';
    if (mimeType.startsWith('image/png') || lower.endsWith('.png')) return 'png';
    if (mimeType.startsWith('image/') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (lower.endsWith('.docx')) return 'docx';
    if (lower.endsWith('.xlsx')) return 'xlsx';
    if (lower.endsWith('.pptx')) return 'pptx';
    return 'txt';
  };

  const handleRunAiChat = (params: {
    threadId: string;
    subjectId: string;
    subjectName: string;
    topic: string;
    title: string;
    prompt: string;
    baseHistory: AiChatMessage[];
    thinkingLevel: 'low' | 'medium' | 'high';
    selectedNotes: Array<{ title: string; topic: string; content: string }>;
    languageName: string;
    attachment?: {
      fileName: string;
      mimeType: string;
      base64Data: string;
    };
  }) => {
    const jobId = `job-chat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: params.prompt,
      timestamp: new Date().toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' }),
      attachmentName: params.attachment?.fileName,
      attachmentType: params.attachment?.mimeType,
    };

    appendAiThreadMessage({
      threadId: params.threadId,
      subjectId: params.subjectId,
      topic: params.topic,
      title: params.title,
      message: userMsg,
      fallbackBase: params.baseHistory,
    });

    const requestHistory = [...params.baseHistory, userMsg];
    addAiJob({
      id: jobId,
      kind: 'xat',
      label: params.title,
      threadId: params.threadId,
      startedAt: Date.now(),
    });
    setAiSharedState((prev) => ({
      ...prev,
      busyChatThreadIds: prev.busyChatThreadIds.includes(params.threadId)
        ? prev.busyChatThreadIds
        : [...prev.busyChatThreadIds, params.threadId],
    }));

    void (async () => {
      try {
        const resp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: requestHistory
              .filter((m) => !m.isError)
              .slice(-16)
              .map((m) => ({ role: m.role, text: m.text })),
            subject: params.subjectName,
            course: profileRef.current.course,
            language: params.languageName,
            thinkingLevel: params.thinkingLevel,
            selectedNotes: params.selectedNotes,
            attachment: params.attachment,
            availableSubjects: SUBJECTS_DATA.map((s) => ({
              id: s.id,
              name: s.name,
              topics: s.topics.map((tp) => tp.title),
            })),
          }),
        });
        const data = await resp.json();
        const nowTime = new Date().toLocaleTimeString('ca-ES', {
          hour: '2-digit',
          minute: '2-digit',
        });

        if (!resp.ok) {
          const errMsg: AiChatMessage = {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || "No s'ha pogut obtenir resposta ara mateix.",
            timestamp: nowTime,
            isError: true,
          };
          appendAiThreadMessage({
            threadId: params.threadId,
            subjectId: params.subjectId,
            topic: params.topic,
            title: params.title,
            message: errMsg,
            fallbackBase: requestHistory,
          });
          notifyAiFinished({
            title: 'Error en Estudi IA',
            body: `No s'ha pogut respondre al xat «${params.title}».`,
            targetAiTab: 'xat',
            targetChatId: params.threadId,
          });
          return;
        }

        // Auto-organize attached file into Apunts by subject & topic
        let organizedNoteRef: OrganizedNoteRef | undefined;
        if (params.attachment) {
          const sug = data.suggestedOrganization as
            | { subjectId?: string; topic?: string; noteTitle?: string; noteSummary?: string }
            | undefined;
          const fallbackOrg = detectSubjectAndTopicHeuristic(
            params.attachment.fileName,
            `${params.prompt} ${data.reply || ''}`,
            SUBJECTS_DATA,
            params.subjectId,
          );
          const matchedSubject =
            SUBJECTS_DATA.find((s) => s.id === sug?.subjectId) ||
            SUBJECTS_DATA.find((s) => s.id === fallbackOrg.subjectId) ||
            SUBJECTS_DATA[0];
          const finalTopic = (sug?.topic || fallbackOrg.topic || params.topic || 'General').slice(0, 90);
          const finalTitle = (
            sug?.noteTitle || params.attachment.fileName.replace(/\.[^.]+$/, '')
          ).slice(0, 120);
          const noteId = `note-chat-${Date.now()}`;
          const newNote: StudyNote = {
            id: noteId,
            title: finalTitle,
            subjectId: matchedSubject.id,
            topic: finalTopic,
            fileType: mapMimeToNoteFileType(
              params.attachment.fileName,
              params.attachment.mimeType,
            ),
            content:
              (sug?.noteSummary && sug.noteSummary.trim()) ||
              String(data.reply || '').slice(0, 4000),
            sourceLabel: `Adjunt al xat IA (${params.attachment.fileName})`,
            uploadedAt: new Date().toISOString().slice(0, 10),
            aiExtractable: true,
          };
          handleAddNote(newNote);
          organizedNoteRef = {
            noteId,
            title: newNote.title,
            subjectId: matchedSubject.id,
            subjectName: matchedSubject.name,
            topic: finalTopic,
          };
        }

        const assistantMsg: AiChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: nowTime,
          sources: data.sources || [],
          modelLabel: data.modelLabel,
          organizedNote: organizedNoteRef,
          animateTyping: true,
        };
        appendAiThreadMessage({
          threadId: params.threadId,
          subjectId: params.subjectId,
          topic: params.topic,
          title: params.title,
          message: assistantMsg,
          fallbackBase: requestHistory,
        });
        handleRewardPoints(
          params.attachment ? 20 : 8,
          params.attachment ? `Fitxer organitzat (${params.attachment.fileName})` : 'Consulta Estudi IA',
        );
        notifyAiFinished({
          title: organizedNoteRef
            ? `Arxiu organitzat a ${organizedNoteRef.subjectName}`
            : 'Resposta d’Estudi IA llesta',
          body: organizedNoteRef
            ? `Desat a «${organizedNoteRef.topic}» i resposta llesta a «${params.title}».`
            : `S'ha acabat la resposta al xat «${params.title}».`,
          targetAiTab: 'xat',
          targetChatId: params.threadId,
        });
      } catch {
        const errMsg: AiChatMessage = {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: "No hi ha connexió amb el servidor d'Estudi IA. Torna-ho a provar en uns segons.",
          timestamp: 'Ara',
          isError: true,
        };
        appendAiThreadMessage({
          threadId: params.threadId,
          subjectId: params.subjectId,
          topic: params.topic,
          title: params.title,
          message: errMsg,
          fallbackBase: requestHistory,
        });
        notifyAiFinished({
          title: 'Error de connexió',
          body: `El xat «${params.title}» no s'ha pogut completar.`,
          targetAiTab: 'xat',
          targetChatId: params.threadId,
        });
      } finally {
        removeAiJob(jobId);
        setAiSharedState((prev) => ({
          ...prev,
          busyChatThreadIds: prev.busyChatThreadIds.filter((id) => id !== params.threadId),
        }));
      }
    })();
  };

  const handleRunAiTool = (params: {
    tool: 'resum' | 'esquema' | 'mapa' | 'targetes' | 'test';
    subjectId: string;
    subjectName: string;
    subjectShortName: string;
    topic: string;
    difficulty: string;
    sourceTitle: string;
    sourceContent: string;
    languageName: string;
  }) => {
    const jobId = `job-tool-${Date.now()}`;
    const toolLabelMap: Record<string, string> = {
      resum: 'Resum estructurat',
      esquema: 'Esquema jeràrquic',
      mapa: 'Mapa conceptual',
      targetes: 'Targetes (Flashcards)',
      test: 'Test interactiu',
    };
    const toolLabel = toolLabelMap[params.tool] || params.tool;

    addAiJob({ id: jobId, kind: 'eines', label: toolLabel, startedAt: Date.now() });
    setAiSharedState((prev) => ({
      ...prev,
      toolBusy: params.tool,
      toolError: '',
      pendingQuiz: params.tool === 'test' ? null : prev.pendingQuiz,
    }));

    void (async () => {
      try {
        const resp = await fetch('/api/ai/generate-resource', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tool: params.tool,
            subject: params.subjectName,
            topic: params.topic,
            course: profileRef.current.course,
            language: params.languageName,
            difficulty: params.difficulty,
            sourceTitle: params.sourceTitle,
            sourceContent: params.sourceContent,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setAiSharedState((prev) => ({
            ...prev,
            toolError: data.error || "No s'ha pogut generar el recurs.",
          }));
          notifyAiFinished({
            title: 'Error generant material',
            body: `No s'ha pogut crear «${toolLabel}».`,
            targetAiTab: 'eines',
          });
          return;
        }

        if (params.tool === 'targetes') {
          setAiSharedState((prev) => ({
            ...prev,
            generatedTitle: data.data?.title || `Targetes de ${params.subjectShortName}`,
            generatedCards: Array.isArray(data.data?.cards) ? data.data.cards : [],
            generatedText: '',
          }));
        } else if (params.tool === 'test') {
          const rawQuestions = Array.isArray(data.data?.questions) ? data.data.questions : [];
          if (rawQuestions.length === 0) {
            setAiSharedState((prev) => ({
              ...prev,
              toolError: "No s'han pogut crear les preguntes del test.",
            }));
            return;
          }
          const quizPayload: ActiveQuizState = {
            title: data.data?.title || `Test generat: ${params.subjectShortName}`,
            subjectId: params.subjectId,
            subjectName: params.subjectName,
            topic: params.topic,
            questions: rawQuestions.map((q: Partial<QuizQuestion>, idx: number) => ({
              id: `ai-q-${Date.now()}-${idx}`,
              question: String(q.question || ''),
              options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [],
              correctIndex:
                typeof q.correctIndex === 'number' ? Math.max(0, Math.min(3, q.correctIndex)) : 0,
              explanation: String(q.explanation || ''),
              concept: String(q.concept || 'Concepte clau'),
            })),
          };
          if (!document.hidden && sectionRef.current === 'estudi-ia' && aiTabRef.current === 'eines') {
            setActiveQuiz(quizPayload);
            setAiSharedState((prev) => ({ ...prev, pendingQuiz: null }));
          } else {
            setAiSharedState((prev) => ({ ...prev, pendingQuiz: quizPayload }));
          }
        } else {
          setAiSharedState((prev) => ({
            ...prev,
            generatedCards: [],
            generatedTitle: data.title || 'Recurs generat',
            generatedText: data.content || '',
          }));
        }

        notifyAiFinished({
          title: `${toolLabel} llest!`,
          body: `S'ha acabat de generar el material de ${params.subjectShortName}.`,
          targetAiTab: 'eines',
        });
      } catch {
        setAiSharedState((prev) => ({
          ...prev,
          toolError: "Error de connexió amb el servidor d'Estudi IA.",
        }));
      } finally {
        removeAiJob(jobId);
        setAiSharedState((prev) => ({ ...prev, toolBusy: null }));
      }
    })();
  };

  const handleRunAiResearch = (params: {
    topic: string;
    subjectName: string;
    languageName: string;
  }) => {
    const jobId = `job-res-${Date.now()}`;
    addAiJob({ id: jobId, kind: 'recerca', label: params.topic, startedAt: Date.now() });
    setAiSharedState((prev) => ({
      ...prev,
      researchBusy: true,
      researchError: '',
      researchReport: '',
      researchCitations: [],
      researchModeNote: '',
    }));

    void (async () => {
      try {
        const resp = await fetch('/api/ai/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: params.topic,
            subject: params.subjectName,
            course: profileRef.current.course,
            language: params.languageName,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setAiSharedState((prev) => ({
            ...prev,
            researchError: data.error || "No s'ha pogut completar la recerca.",
          }));
          notifyAiFinished({
            title: 'Error a la recerca web',
            body: `No s'ha pogut completar «${params.topic}».`,
            targetAiTab: 'recerca',
          });
          return;
        }
        setAiSharedState((prev) => ({
          ...prev,
          researchReport: data.report || '',
          researchCitations: Array.isArray(data.citations) ? data.citations : [],
          researchModeNote: data.modeNote || '',
        }));
        notifyAiFinished({
          title: 'Recerca web completada',
          body: `Ja tens llest l’informe sobre «${params.topic}».`,
          targetAiTab: 'recerca',
        });
      } catch {
        setAiSharedState((prev) => ({
          ...prev,
          researchError: 'Error de connexió amb el servidor de recerca.',
        }));
      } finally {
        removeAiJob(jobId);
        setAiSharedState((prev) => ({ ...prev, researchBusy: false }));
      }
    })();
  };

  const handleRunAiFileAnalysis = (params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    isAudio: boolean;
    prompt?: string;
    subjectName: string;
  }) => {
    const jobId = `job-file-${Date.now()}`;
    addAiJob({ id: jobId, kind: 'fitxers', label: params.fileName, startedAt: Date.now() });
    setAiSharedState((prev) => ({
      ...prev,
      fileBusy: true,
      fileError: '',
      fileResult: '',
      fileResultName: params.fileName,
    }));

    void (async () => {
      try {
        if (params.isAudio) {
          const resp = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              base64Audio: params.base64Data,
              mimeType: params.mimeType,
              fileName: params.fileName,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "Error en transcriure l'àudio.");
          setAiSharedState((prev) => ({ ...prev, fileResult: data.transcript || '' }));
        } else {
          const resp = await fetch('/api/ai/analyze-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName: params.fileName,
              mimeType: params.mimeType,
              base64Data: params.base64Data,
              prompt: params.prompt,
              subject: params.subjectName,
            }),
          });
          const data = await resp.json();
          if (!resp.ok) throw new Error(data.error || "Error en analitzar el fitxer.");
          setAiSharedState((prev) => ({ ...prev, fileResult: data.analysis || '' }));
        }
        notifyAiFinished({
          title: 'Anàlisi completada',
          body: `Ja tens el resultat de «${params.fileName}».`,
          targetAiTab: 'fitxers',
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Error inesperat en analitzar el fitxer.';
        setAiSharedState((prev) => ({ ...prev, fileError: message }));
        notifyAiFinished({
          title: 'Error analitzant fitxer',
          body: `No s'ha pogut processar «${params.fileName}».`,
          targetAiTab: 'fitxers',
        });
      } finally {
        removeAiJob(jobId);
        setAiSharedState((prev) => ({ ...prev, fileBusy: false }));
      }
    })();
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
      handleRewardPoints(15, `Tasca completada: ${updated.title}`);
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
    if (canSyncCloud && cloudUser) {
      deleteTaskFromCloud(cloudUser.uid, id).catch(() => {});
    }
  };

  const handleAddEvent = (ev: CalendarEventItem) => {
    setEvents((prev) => [...prev, ev]);
    if (canSyncCloud && cloudUser) {
      syncEventToCloud(cloudUser.uid, ev).catch(() => {});
    }
  };

  const handleDeleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    if (canSyncCloud && cloudUser) {
      deleteEventFromCloud(cloudUser.uid, id).catch(() => {});
    }
  };

  const handleClaimChallenge = (id: string) => {
    const found = challenges.find((c) => c.id === id);
    if (!found || found.claimed || found.progress < found.goal) return;
    setChallenges((prev) => prev.map((c) => (c.id === id ? { ...c, claimed: true } : c)));
    handleRewardPoints(found.rewardPoints, `Repte: ${found.title}`);
  };

  const handleClaimDailyBonus = () => {
    updateProfileSafely((curr) => {
      const res = claimDailyBonus(curr);
      return res.ok ? res.profile : curr;
    });
  };

  const handleBuyStreakFreeze = () => {
    updateProfileSafely((curr) => {
      const res = buyStreakFreeze(curr);
      return res.ok ? res.profile : curr;
    });
  };

  const handleUnlockMascot = (mascotId: MascotId, cost: number): boolean => {
    let success = false;
    updateProfileSafely((curr) => {
      const res = unlockMascotWithPoints(curr, mascotId, cost);
      success = res.ok;
      if (!res.ok) return curr;
      const def = getMascotDef(mascotId);
      const nextDefaultName = def.id === 'piu' ? 'Piu' : def.name;
      const isDefaultName = ['Piu', 'Piu (Pollibro)', 'GATIA', 'Borradog', 'PlumaGrafica', 'Waka Paint'].includes(
        (curr.mascotName || '').trim(),
      );
      return {
        ...res.profile,
        mascotName: isDefaultName || !curr.mascotName ? nextDefaultName : curr.mascotName,
      };
    });
    return success;
  };

  const handleUpdateMascot = (updates: {
    mascotId?: MascotId;
    mascotName?: string;
    mascotTint?: MascotTint;
    mascotBlendColor?: string;
    mascotBlendStrength?: number;
    mascotAccessory?: MascotAccessory;
  }) => {
    updateProfileSafely((curr) => ({ ...curr, ...updates }));
  };

  const handleSaveSharedChallenge = async (ch: ShareableChallenge) => {
    let synced = false;
    if (hasCloudSession) {
      synced = await saveSharedChallengeToCloud(ch).catch(() => false);
    }
    const stored: ShareableChallenge = { ...ch, isCloudSynced: synced };
    setSharedChallenges((prev) => {
      const rest = prev.filter((item) => item.id !== stored.id);
      return [stored, ...rest].slice(0, 30);
    });
  };

  const handleCreateEmailThread = (thread: ConversationThread) => {
    setThreads((prev) => {
      if (prev.some((item) => item.id === thread.id)) return prev;
      return [thread, ...prev];
    });
  };

  const handleSyncCloudMessages = (threadId: string, cloudMsgs: ChatMessage[]) => {
    if (cloudMsgs.length === 0) return;
    setThreads((prev) =>
      prev.map((th) => {
        if (th.id !== threadId) return th;
        const map = new Map<string, ChatMessage>();
        th.messages.forEach((m) => map.set(m.id, m));
        cloudMsgs.forEach((cm) => map.set(cm.id, cm));
        return {
          ...th,
          messages: Array.from(map.values()).sort(
            (a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0),
          ),
        };
      }),
    );
  };

  const handleSendMessage = (
    threadId: string,
    text: string,
    attachment?: ChatAttachment,
    extra?: { challengeUrl?: string; challengeTitle?: string },
  ) => {
    const timeLabel = new Date().toLocaleTimeString('ca-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'me',
      senderName: profile.fullName || 'Tu',
      senderEmail: profile.email || '',
      text,
      timestamp: `Avui, ${timeLabel}`,
      createdAtMs: Date.now(),
      status: 'delivered',
      attachment,
      challengeUrl: extra?.challengeUrl,
      challengeTitle: extra?.challengeTitle,
    };

    const targetThread = threads.find((th) => th.id === threadId);
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              unread: 0,
              messages: [...t.messages, newMessage],
            }
          : t,
      ),
    );

    if (hasCloudSession && targetThread?.isCloudSynced && targetThread.email && profile.email) {
      void sendDirectChatMessageToCloud({
        chatId: threadId,
        participantEmails: [profile.email, targetThread.email],
        message: newMessage,
      });
    }
  };

  const handleSendChallengeInChat = (
    ch: ShareableChallenge,
    shareUrl: string,
    targetEmail?: string,
  ) => {
    const normalizedTarget = (targetEmail || '').trim().toLowerCase();
    let destThread = normalizedTarget
      ? threads.find((th) => (th.email || '').toLowerCase() === normalizedTarget)
      : threads[0];

    if (!destThread && normalizedTarget) {
      destThread = {
        id: makeEmailChatId(profile.email || 'estudiant@piuapunts.cat', normalizedTarget),
        kind: 'company',
        name: normalizedTarget.split('@')[0],
        email: normalizedTarget,
        subtitle: normalizedTarget,
        isOnline: true,
        isCloudSynced: hasCloudSession,
        unread: 0,
        messages: [],
      };
      handleCreateEmailThread(destThread);
    }

    if (destThread) {
      handleSendMessage(
        destThread.id,
        `Et repto a «${ch.title}» (${ch.subjectName})! Obre l'enllaç per competir al web o a l'app Android.`,
        undefined,
        { challengeUrl: shareUrl, challengeTitle: ch.title },
      );
      setChatInitialThreadId(destThread.id);
      setSection('comunicacio');
    }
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
    handleRewardPoints(earned, `Test: ${result.topic}`);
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

  const currentNavLabel = t.nav[section] || 'PiuApunts';

  if (!enteredApp) {
    return (
      <>
        <AuthGate
          language={settings.language}
          onChangeLanguage={handleChangeLanguage}
          onGoogleLogin={handleGoogleLogin}
          onEmailLogin={handleEmailLogin}
          onEmailRegister={handleEmailRegister}
          onSendPasswordReset={handleSendPasswordReset}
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
          language={settings.language}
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
      {/* Desktop Sidebar (flips automatically in RTL) */}
      <aside
        className={`hidden md:flex fixed inset-y-0 w-[248px] flex-col bg-[var(--piu-surface)] z-30 border-[var(--piu-border)] ${
          isRtl ? 'right-0 border-l' : 'left-0 border-r'
        }`}
      >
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
              {t.tagline}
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
                <span className="truncate flex-1 text-start">{t.nav[item.id]}</span>
                {item.id === 'estudi-ia' && aiSharedState.activeJobs.length > 0 && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#55B8A7] shrink-0" />
                )}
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
            {t.androidApp}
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
          <div className="relative w-72 max-w-[82vw] bg-[var(--piu-surface)] border-e border-[var(--piu-border)] flex flex-col h-full z-10 shadow-xl">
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
                    {t.nav[item.id]}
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
                {t.downloadAndroid}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen ${
          isRtl ? 'md:mr-[248px]' : 'md:ml-[248px]'
        }`}
      >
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
            {aiSharedState.activeJobs.length > 0 && section !== 'estudi-ia' && (
              <button
                type="button"
                onClick={() => navigate('estudi-ia')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--piu-navy)] cursor-pointer whitespace-nowrap"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#55B8A7]" />
                <span className="hidden sm:inline">IA treballant ({aiSharedState.activeJobs.length})</span>
              </button>
            )}
            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2 py-1.5">
              <Globe className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
              <select
                aria-label={t.languageLabel}
                value={settings.language}
                onChange={(e) => handleChangeLanguage(e.target.value as AppLanguage)}
                className="bg-transparent text-xs font-semibold text-[var(--piu-navy)] outline-none cursor-pointer max-w-[82px]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="text-[#1E2B3B] bg-white">
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>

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
              aria-label={t.notifications}
              className="relative p-2 rounded-xl hover:bg-[var(--piu-surface-muted)] cursor-pointer"
            >
              <Bell className="w-5 h-5 text-[var(--piu-navy)]" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-[#D97706]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('perfil')}
              aria-label={t.openProfile}
              className="inline-flex items-center gap-2 rounded-xl hover:bg-[var(--piu-surface-muted)] px-2 py-1 cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-[var(--piu-yellow-soft)] border border-[var(--piu-border)] flex items-center justify-center shrink-0 overflow-hidden">
                <MascotAvatar
                  mascotId={profile.mascotId}
                  tint={profile.mascotTint}
                  blendColor={profile.mascotBlendColor}
                  blendStrength={profile.mascotBlendStrength}
                  size={28}
                  alt={profile.mascotName}
                />
              </div>
              <span className="hidden lg:inline text-xs font-semibold text-[var(--piu-navy)] max-w-[110px] truncate">
                {profile.fullName.split(' ')[0]}
              </span>
            </button>

            {/* Notification Popover */}
            {notifOpen && (
              <div className="absolute end-0 top-12 w-80 max-w-[90vw] rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] shadow-xl p-4 z-40 piu-enter">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-[var(--piu-navy)]">{t.notifications}</p>
                  <button
                    type="button"
                    onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
                    className="text-[11px] font-semibold text-[#55B8A7] hover:underline cursor-pointer"
                  >
                    {t.markRead}
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => openNotificationTarget(n)}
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
              language={settings.language}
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
              language={settings.language}
              subjects={SUBJECTS_DATA}
              notes={notes}
              chatThreads={aiChats}
              sharedState={aiSharedState}
              initialSubjectId={aiInitialSubjectId}
              initialNoteId={aiInitialNoteId}
              browserNotificationsEnabled={Boolean(settings.browserNotifications)}
              onChangeActiveTab={(nextTab) =>
                setAiSharedState((prev) => ({ ...prev, activeTab: nextTab }))
              }
              onChangeActiveThreadId={(nextId) =>
                setAiSharedState((prev) => ({ ...prev, activeThreadId: nextId }))
              }
              onEnableBrowserNotifications={handleEnableBrowserNotifications}
              onUpsertChatThread={handleUpsertAiChat}
              onDeleteChatThread={handleDeleteAiChat}
              onSaveGeneratedNote={handleAddNote}
              onOpenOrganizedNote={(subjId) => {
                setNotesFilterSubject(subjId);
                setSection('apunts');
              }}
              onLaunchPendingQuiz={() => {
                if (!aiSharedState.pendingQuiz) return;
                setActiveQuiz(aiSharedState.pendingQuiz);
                setAiSharedState((prev) => ({ ...prev, pendingQuiz: null }));
              }}
              onRunChat={handleRunAiChat}
              onRunTool={handleRunAiTool}
              onRunResearch={handleRunAiResearch}
              onRunFileAnalysis={handleRunAiFileAnalysis}
              onSetFileError={(msg) => setAiSharedState((prev) => ({ ...prev, fileError: msg }))}
              onSetToolError={(msg) => setAiSharedState((prev) => ({ ...prev, toolError: msg }))}
            />
          )}

          {section === 'comunicacio' && (
            <CommunicationView
              myEmail={profile.email}
              myName={profile.fullName}
              hasCloudSession={hasCloudSession}
              threads={threads}
              initialThreadId={chatInitialThreadId}
              onSendMessage={handleSendMessage}
              onCreateEmailThread={handleCreateEmailThread}
              onSyncCloudMessages={handleSyncCloudMessages}
              onChallengeFriend={(friendNameOrEmail) => {
                setChallengeFriend(friendNameOrEmail);
                setSection('reptes');
              }}
              onOpenChallengeUrl={(url) => {
                void openChallengeFromLocation(url);
              }}
            />
          )}

          {section === 'reptes' && (
            <ChallengesView
              profile={profile}
              subjects={SUBJECTS_DATA}
              challenges={challenges}
              achievements={achievements}
              sharedChallenges={sharedChallenges}
              pendingInvitedChallenge={pendingInvitedChallenge}
              preselectedFriend={challengeFriend}
              onClaimChallenge={handleClaimChallenge}
              onClaimDailyBonus={handleClaimDailyBonus}
              onBuyStreakFreeze={handleBuyStreakFreeze}
              onUnlockMascot={handleUnlockMascot}
              onUpdateMascot={handleUpdateMascot}
              onLaunchDailyQuiz={(params) => setActiveQuiz(params)}
              onRewardPoints={handleRewardPoints}
              onSaveSharedChallenge={handleSaveSharedChallenge}
              onSendChallengeInChat={handleSendChallengeInChat}
              onDismissInvitedChallenge={() => setPendingInvitedChallenge(null)}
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
              language={settings.language}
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
              hasCloudSession={hasCloudSession}
              hasPasswordProvider={providerFlags.hasPassword}
              isAdmin={isAdmin}
              onUpdateSettings={setSettings}
              onChangeLanguage={handleChangeLanguage}
              onChangePassword={handleChangePassword}
              onSendPasswordReset={handleSendPasswordReset}
              onSaveAdminApkUrl={handleSaveAdminApkUrl}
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
              <span className="truncate max-w-full px-1">{t.nav[id]}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Toast Notification for background AI completion */}
      {toastNotif && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 end-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#55B8A7]/60 bg-[var(--piu-surface)] shadow-xl p-4 piu-enter"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--piu-navy)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
                <span className="truncate">{toastNotif.title}</span>
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)] mt-1 leading-snug">
                {toastNotif.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastNotif(null)}
              aria-label="Tanca avís"
              className="p-1 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5 text-[var(--piu-text-muted)]" />
            </button>
          </div>
          <div className="flex justify-end mt-2.5">
            <button
              type="button"
              onClick={() => openNotificationTarget(toastNotif)}
              className="rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-[11px] font-bold px-3 py-1.5 cursor-pointer"
            >
              Obrir
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AndroidDownloadModal
        open={androidModalOpen}
        downloadUrl={settings.androidDownloadUrl}
        language={settings.language}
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
        mascotId={profile.mascotId}
        mascotTint={profile.mascotTint}
        mascotBlendColor={profile.mascotBlendColor}
        mascotBlendStrength={profile.mascotBlendStrength}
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
