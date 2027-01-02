import { initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  where,
  limit,
  deleteDoc,
  onSnapshot,
  arrayUnion,
} from 'firebase/firestore';
import { resolveActiveAndroidApkUrl } from '../data/seedData';
import type {
  AiChatMessage,
  AiChatThread,
  AppLanguage,
  CalendarEventItem,
  ChatMessage,
  MascotAccessory,
  MascotId,
  MascotTint,
  NotificationItem,
  PlanId,
  SavedConceptMap,
  StudentStatus,
  StudentStatusKind,
  ShareableChallenge,
  StudyNote,
  StudyTask,
  UserProfile,
} from '../types/piu';

export const ADMIN_EMAIL = 'androneogamer@gmail.com';

// Shared Firebase project with the PiuApunts Android app (same Google UID & Firestore DB)
export const SHARED_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDcv_CvJ78rK7dhwOw5B5Y3MiDW5WYCSk0',
  authDomain: 'gen-lang-client-0559161837.firebaseapp.com',
  projectId: 'gen-lang-client-0559161837',
  storageBucket: 'gen-lang-client-0559161837.firebasestorage.app',
  messagingSenderId: '731604882257',
  appId: '1:731604882257:web:9891d8bff9c7900c2cb970',
  firestoreDatabaseId: 'ai-studio-android-piuapunt-3a263cda-a828-47a8-b91e-11bee29aa2b0',
};

const app = initializeApp(SHARED_FIREBASE_CONFIG);
export const db = getFirestore(app, SHARED_FIREBASE_CONFIG.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function logOptionalSyncWarning(operationType: OperationType, path: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`Firestore optional sync skipped (${operationType} ${path}):`, message);
}

export async function testConnection(): Promise<void> {
  // No-op: avoid probing unconfigured /test/connection on the shared Android ruleset
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function getAuthProviderFlags(user: User | null): {
  hasPassword: boolean;
  hasGoogle: boolean;
} {
  if (!user) return { hasPassword: false, hasGoogle: false };
  const ids = new Set(user.providerData.map((p) => p.providerId));
  return {
    hasPassword: ids.has('password'),
    hasGoogle: ids.has('google.com'),
  };
}

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return currentHost
        ? `Aquest domini (${currentHost}) no està autoritzat a Firebase Auth. Afegeix-lo a Firebase Console → Authentication → Settings → Authorized domains (projecte ${SHARED_FIREBASE_CONFIG.projectId}).`
        : `Aquest domini no està autoritzat a Firebase Console (projecte ${SHARED_FIREBASE_CONFIG.projectId}).`;
    case 'auth/popup-blocked':
      return 'El navegador ha bloquejat la finestra emergent de Google. Permet les finestres emergents (pop-ups) per a aquesta pàgina i torna-ho a provar.';
    case 'auth/popup-closed-by-user':
      return "S'ha tancat la finestra d'inici de sessió de Google abans d'acabar.";
    case 'auth/cancelled-popup-request':
      return "Hi ha una altra finestra de Google oberta. Tanca-la i torna-ho a provar.";
    case 'auth/account-exists-with-different-credential':
      return 'Aquest correu ja existeix amb un altre mètode d’accés. Prova d’entrar amb el correu i contrasenya.';
    case 'auth/configuration-not-found':
    case 'auth/invalid-api-key':
      return `Configuració d'autenticació no trobada al projecte ${SHARED_FIREBASE_CONFIG.projectId}. Revisa Google Sign-In a Firebase Console.`;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'La contrasenya actual o les credencials no són correctes.';
    case 'auth/user-not-found':
      return "No s'ha trobat cap compte de PiuApunts amb aquest correu.";
    case 'auth/email-already-in-use':
      return 'Ja existeix un compte registrat amb aquest correu. Inicia sessió o recupera la contrasenya.';
    case 'auth/weak-password':
      return 'La contrasenya ha de tenir almenys 8 caràcters.';
    case 'auth/invalid-email':
      return 'El format del correu electrònic no és vàlid.';
    case 'auth/too-many-requests':
      return 'Massa intents seguits. Espera uns minuts i torna-ho a provar.';
    case 'auth/requires-recent-login':
      return 'Per seguretat, torna a iniciar sessió abans de canviar la contrasenya.';
    case 'auth/provider-already-linked':
      return 'Aquest compte ja té una contrasenya vinculada.';
    case 'auth/operation-not-allowed':
      return "Aquest mètode d'accés no està activat encara a Firebase Console (Authentication → Sign-in method).";
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'Aquest codi o enllaç ha caducat o ja s’ha utilitzat.';
    case 'auth/network-request-failed':
      return 'No hi ha connexió amb el servidor d’autenticació.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : "No s'ha pogut completar l'operació de seguretat.";
  }
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function verifyFirebaseResetCode(oobCode: string): Promise<string> {
  return verifyPasswordResetCode(auth, oobCode);
}

export async function confirmFirebaseResetPassword(oobCode: string, newPassword: string): Promise<void> {
  return confirmPasswordReset(auth, oobCode, newPassword);
}

export async function signInOrProvisionSaviAccount(
  email: string,
  password: string,
): Promise<{ user: User | null; offlineFallback: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return { user: cred.user, offlineFallback: false };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
      try {
        const created = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        return { user: created.user, offlineFallback: false };
      } catch (createErr) {
        const createCode =
          typeof createErr === 'object' && createErr !== null && 'code' in createErr
            ? String((createErr as { code?: unknown }).code || '')
            : '';
        if (createCode === 'auth/operation-not-allowed' || createCode === 'auth/email-already-in-use') {
          return { user: null, offlineFallback: true };
        }
        throw createErr;
      }
    }
    if (code === 'auth/operation-not-allowed') {
      return { user: null, offlineFallback: true };
    }
    throw err;
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const trimmed = email.trim();
  if (!trimmed) {
    throw new Error('Introdueix el teu correu electrònic.');
  }
  await sendPasswordResetEmail(auth, trimmed);
}

export async function changeFirebasePassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<'updated' | 'linked'> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Has d’iniciar sessió per canviar la contrasenya.');
  }
  if (params.newPassword.length < 8) {
    throw new Error('La contrasenya nova ha de tenir almenys 8 caràcters.');
  }
  const { hasPassword } = getAuthProviderFlags(user);
  if (hasPassword) {
    if (!params.currentPassword) {
      throw new Error('Introdueix la teva contrasenya actual.');
    }
    const cred = EmailAuthProvider.credential(user.email, params.currentPassword);
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, params.newPassword);
    return 'updated';
  }

  // Google-only account: link an email/password credential securely
  const cred = EmailAuthProvider.credential(user.email, params.newPassword);
  try {
    await linkWithCredential(user, cred);
    return 'linked';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      await linkWithCredential(user, cred);
      return 'linked';
    }
    throw error;
  }
}

export async function signOutFirebase() {
  return signOut(auth);
}

function safeDocId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  return cleaned || `id_${Date.now()}`;
}

function toIsoString(raw: unknown): string {
  if (raw && typeof (raw as { toDate?: unknown }).toDate === 'function') {
    try {
      return (raw as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return new Date(raw).toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

function readFirstString(data: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function readFirstNumber(data: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return undefined;
}

const VALID_LANGUAGES = new Set<AppLanguage>([
  'ca', 'va', 'es', 'gl', 'eu', 'oc', 'en', 'pt', 'fr', 'it', 'de', 'zh', 'ar',
]);
const VALID_TINTS = new Set<MascotTint>(['groc', 'blanc', 'blau', 'rosa', 'menta']);
const VALID_MASCOT_IDS = new Set<MascotId>([
  'none', 'piu', 'gatia', 'borradog', 'plumagrafica', 'wakapaint',
]);
const VALID_ACCESSORIES = new Set<MascotAccessory>(['cap', 'ulleres', 'corbata', 'gorra', 'brillantor']);
const VALID_PLANS = new Set<PlanId>(['closca', 'pollet', 'gall', 'familiar', 'centres']);

function mapRawProfileDoc(data: Record<string, unknown>): Partial<UserProfile> {
  const out: Partial<UserProfile> = {
    isDemoData: false,
  };
  const fullName = readFirstString(data, ['fullName', 'displayName', 'name']);
  const email = readFirstString(data, ['email']);
  const course = readFirstString(data, ['course', 'grade']);
  const stage = readFirstString(data, ['stage', 'educationStage']);
  const school = readFirstString(data, ['school', 'schoolName']);
  const schoolLocation = readFirstString(data, ['schoolLocation', 'location']);
  const mascotName = readFirstString(data, ['mascotName', 'petName']);
  const rawLang = readFirstString(data, ['language', 'lang']);
  const rawTint = readFirstString(data, ['mascotTint']);
  const rawAccessory = readFirstString(data, ['mascotAccessory']);
  const rawPlan = readFirstString(data, ['planId', 'plan']);
  const streak = readFirstNumber(data, ['streak', 'currentStreak']);
  const points = readFirstNumber(data, ['points', 'xp', 'totalPoints']);

  if (fullName) out.fullName = fullName;
  if (email) out.email = email;
  if (course) out.course = course;
  if (stage) out.stage = stage;
  if (school) out.school = school;
  if (typeof data.region === 'string') out.region = data.region;
  if (typeof data.province === 'string') out.province = data.province;
  if (typeof data.comarca === 'string') out.comarca = data.comarca;
  if (typeof data.municipality === 'string') out.municipality = data.municipality;
  if (schoolLocation !== undefined) out.schoolLocation = schoolLocation;
  if (mascotName) out.mascotName = mascotName;
  if (rawTint && VALID_TINTS.has(rawTint as MascotTint)) {
    out.mascotTint = rawTint as MascotTint;
  }
  if (rawAccessory && VALID_ACCESSORIES.has(rawAccessory as MascotAccessory)) {
    out.mascotAccessory = rawAccessory as MascotAccessory;
  }
  if (rawLang && VALID_LANGUAGES.has(rawLang as AppLanguage)) {
    out.language = rawLang as AppLanguage;
  }
  if (Array.isArray(data.subjects)) {
    out.subjects = data.subjects.map(String).slice(0, 30);
  }
  if (Array.isArray(data.hiddenSubjectIds)) {
    out.hiddenSubjectIds = data.hiddenSubjectIds.map(String).slice(0, 30);
  }
  if (Array.isArray(data.customSubjects)) {
    out.customSubjects = data.customSubjects as UserProfile['customSubjects'];
  }
  if (data.customTopicsMap && typeof data.customTopicsMap === 'object') {
    out.customTopicsMap = data.customTopicsMap as UserProfile['customTopicsMap'];
  }
  if (streak !== undefined) out.streak = Math.max(0, Math.floor(streak));
  const studyMin = readFirstNumber(data, ['dailyStudyMinutes']);
  if (studyMin !== undefined) out.dailyStudyMinutes = Math.max(5, Math.min(240, Math.floor(studyMin)));
  const accSec = readFirstNumber(data, ['dailyStudyAccumulatedSec']);
  if (accSec !== undefined) out.dailyStudyAccumulatedSec = Math.max(0, Math.min(86400, Math.floor(accSec)));
  const accDate = readFirstString(data, ['dailyStudyAccumulatedDate']);
  if (accDate) out.dailyStudyAccumulatedDate = accDate;
  if (Array.isArray(data.completedStreakDates)) {
    out.completedStreakDates = data.completedStreakDates.map(String).slice(0, 400);
  }
  if (Array.isArray(data.frozenStreakDates)) {
    out.frozenStreakDates = data.frozenStreakDates.map(String).slice(0, 400);
  }
  const freezeDaysUsed = readFirstNumber(data, ['streakFreezeDaysUsed']);
  if (freezeDaysUsed !== undefined) out.streakFreezeDaysUsed = Math.max(0, Math.floor(freezeDaysUsed));
  if (points !== undefined) out.points = Math.max(0, Math.floor(points));
  if (rawPlan && VALID_PLANS.has(rawPlan as PlanId)) {
    out.planId = rawPlan as PlanId;
  }
  const rawMascotId = readFirstString(data, ['mascotId']);
  if (rawMascotId && VALID_MASCOT_IDS.has(rawMascotId as MascotId)) {
    out.mascotId = rawMascotId as MascotId;
  }
  const rawBlendColor = readFirstString(data, ['mascotBlendColor']);
  if (rawBlendColor && /^#[0-9a-fA-F]{6}$/.test(rawBlendColor)) {
    out.mascotBlendColor = rawBlendColor.toUpperCase();
  }
  const rawBlendStrength = readFirstNumber(data, ['mascotBlendStrength']);
  if (rawBlendStrength !== undefined) {
    out.mascotBlendStrength = Math.max(0, Math.min(100, Math.round(rawBlendStrength)));
  }
  if (Array.isArray(data.purchasedBlendColors)) {
    out.purchasedBlendColors = data.purchasedBlendColors.map(String);
  }
  if (data.purchasedColorsByMascot && typeof data.purchasedColorsByMascot === 'object') {
    const rawMap = data.purchasedColorsByMascot as Record<string, unknown>;
    const cleanMap: Partial<Record<Exclude<MascotId, 'none'>, string[]>> = {};
    for (const [k, v] of Object.entries(rawMap)) {
      if (VALID_MASCOT_IDS.has(k as MascotId) && k !== 'none' && Array.isArray(v)) {
        cleanMap[k as Exclude<MascotId, 'none'>] = Array.from(
          new Set(
            v
              .map((c) => String(c || '').trim().toUpperCase())
              .filter((c) => /^#[0-9A-F]{6}$/.test(c)),
          ),
        );
      }
    }
    out.purchasedColorsByMascot = cleanMap;
  }
  if (data.mascotBlendColors && typeof data.mascotBlendColors === 'object') {
    const rawColors = data.mascotBlendColors as Record<string, unknown>;
    const cleanColors: Partial<Record<Exclude<MascotId, 'none'>, string>> = {};
    for (const [k, v] of Object.entries(rawColors)) {
      const hex = String(v || '').trim().toUpperCase();
      if (VALID_MASCOT_IDS.has(k as MascotId) && k !== 'none' && /^#[0-9A-F]{6}$/.test(hex)) {
        cleanColors[k as Exclude<MascotId, 'none'>] = hex;
      }
    }
    out.mascotBlendColors = cleanColors;
  }
  if (Array.isArray(data.unlockedMascots)) {
    out.unlockedMascots = data.unlockedMascots
      .map(String)
      .filter((id): id is MascotId => VALID_MASCOT_IDS.has(id as MascotId) && id !== 'none');
  }
  const spendable = readFirstNumber(data, ['spendablePoints']);
  if (spendable !== undefined) out.spendablePoints = Math.max(0, Math.floor(spendable));
  const freezes = readFirstNumber(data, ['streakFreezes']);
  if (freezes !== undefined) out.streakFreezes = Math.max(0, Math.min(15, Math.floor(freezes)));
  const lastClaim = readFirstString(data, ['lastDailyClaimDate']);
  if (lastClaim) out.lastDailyClaimDate = lastClaim;
  if (typeof data.emailCodeVerified === 'boolean') out.emailCodeVerified = data.emailCodeVerified;
  return out;
}

export async function syncProfileToCloud(uid: string, profile: UserProfile): Promise<void> {
  const safeLang: AppLanguage =
    profile.language && VALID_LANGUAGES.has(profile.language) ? profile.language : 'ca';
  const safeTint: MascotTint = VALID_TINTS.has(profile.mascotTint) ? profile.mascotTint : 'groc';
  const safeAccessory: MascotAccessory = VALID_ACCESSORIES.has(profile.mascotAccessory)
    ? profile.mascotAccessory
    : 'cap';
  const safePlan: PlanId = VALID_PLANS.has(profile.planId) ? profile.planId : 'closca';
  const safeSubjects = Array.isArray(profile.subjects)
    ? profile.subjects.map((s) => String(s).slice(0, 64)).slice(0, 30)
    : [];
  const safeName = (profile.fullName || '').slice(0, 120) || 'Estudiant';
  const safeSchool = (profile.school || '').slice(0, 160) || 'Institut Salvador Vilaseca';
  const safeLocation = (profile.schoolLocation || '').slice(0, 220);
  const safeCourse = (profile.course || '').slice(0, 60) || "4t d'ESO";
  const safeStage = (profile.stage || '').slice(0, 60) || 'ESO';
  const safeMascotId: MascotId =
    profile.mascotId && VALID_MASCOT_IDS.has(profile.mascotId) ? profile.mascotId : 'none';
  const safeMascotName = (profile.mascotName || '').slice(0, 60) || 'Sense mascota';
  const safeStreak = Math.max(0, Math.min(10000, Math.floor(profile.streak || 0)));
  const safePoints = Math.max(0, Math.min(10000000, Math.floor(profile.points || 0)));
  const safeBlendColor =
    profile.mascotBlendColor && /^#[0-9a-fA-F]{6}$/.test(profile.mascotBlendColor)
      ? profile.mascotBlendColor.toUpperCase()
      : '#FFFFFF';

  const userPath = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        uid,
        ownerId: uid,
        email: (profile.email || '').slice(0, 160),
        fullName: safeName,
        displayName: safeName,
        course: safeCourse,
        stage: safeStage,
        school: safeSchool,
        region: (profile.region || '').slice(0, 80),
        province: (profile.province || '').slice(0, 80),
        comarca: (profile.comarca || '').slice(0, 80),
        municipality: (profile.municipality || '').slice(0, 100),
        schoolLocation: safeLocation,
        mascotId: safeMascotId,
        mascotName: safeMascotName,
        mascotTint: safeTint,
        mascotBlendColor: safeBlendColor,
        mascotBlendStrength:
          typeof profile.mascotBlendStrength === 'number'
            ? Math.max(0, Math.min(100, Math.round(profile.mascotBlendStrength)))
            : 85,
        purchasedBlendColors: Array.isArray(profile.purchasedBlendColors)
          ? profile.purchasedBlendColors.slice(0, 40)
          : ['#FFFFFF'],
        purchasedColorsByMascot: profile.purchasedColorsByMascot || {},
        mascotBlendColors: profile.mascotBlendColors || {},
        unlockedMascots: Array.isArray(profile.unlockedMascots)
          ? profile.unlockedMascots.filter((id) => VALID_MASCOT_IDS.has(id) && id !== 'none')
          : [],
        mascotAccessory: safeAccessory,
        language: safeLang,
        subjects: safeSubjects,
        hiddenSubjectIds: Array.isArray(profile.hiddenSubjectIds)
          ? profile.hiddenSubjectIds.slice(0, 30)
          : [],
        customSubjects: Array.isArray(profile.customSubjects)
          ? profile.customSubjects.slice(0, 16)
          : [],
        customTopicsMap: profile.customTopicsMap || {},
        streak: safeStreak,
        dailyStudyMinutes: Math.max(5, Math.min(240, Math.floor(profile.dailyStudyMinutes || 25))),
        dailyStudyAccumulatedSec: Math.max(0, Math.min(86400, Math.floor(profile.dailyStudyAccumulatedSec || 0))),
        dailyStudyAccumulatedDate: profile.dailyStudyAccumulatedDate || '',
        completedStreakDates: Array.isArray(profile.completedStreakDates)
          ? profile.completedStreakDates.slice(-365)
          : [],
        frozenStreakDates: Array.isArray(profile.frozenStreakDates)
          ? profile.frozenStreakDates.slice(-365)
          : [],
        streakFreezeDaysUsed: Math.max(0, Math.floor(profile.streakFreezeDaysUsed || 0)),
        streakFreezes: Math.max(0, Math.min(15, Math.floor(profile.streakFreezes || 0))),
        points: safePoints,
        spendablePoints: Math.max(
          0,
          Math.min(10000000, Math.floor(profile.spendablePoints ?? safePoints)),
        ),
        lastDailyClaimDate: profile.lastDailyClaimDate || '',
        emailCodeVerified: Boolean(profile.emailCodeVerified),
        xp: safePoints,
        planId: safePlan,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, userPath, error);
  }

  // Best-effort sync to shared publicProfiles/{uid}
  const publicPath = `publicProfiles/${uid}`;
  try {
    await setDoc(
      doc(db, 'publicProfiles', uid),
      {
        uid,
        email: (profile.email || '').trim().toLowerCase().slice(0, 160),
        displayName: safeName,
        fullName: safeName,
        school: safeSchool,
        schoolLocation: safeLocation,
        course: safeCourse,
        stage: safeStage,
        mascotId: safeMascotId,
        mascotName: safeMascotName,
        mascotTint: safeTint,
        mascotBlendColor: safeBlendColor,
        mascotAccessory: safeAccessory,
        streak: safeStreak,
        points: safePoints,
        xp: safePoints,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, publicPath, error);
  }
}

export async function loadCloudProfileStatus(
  uid: string,
): Promise<{ status: 'found' | 'missing' | 'error'; profile: Partial<UserProfile> | null }> {
  let hadError = false;
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      return { status: 'found', profile: mapRawProfileDoc(snap.data() as Record<string, unknown>) };
    }
  } catch (error) {
    hadError = true;
    logOptionalSyncWarning(OperationType.GET, userPath, error);
  }

  // Fallback for any legacy web profile document under users/{uid}/private/profile
  const legacyPath = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
    if (snap.exists()) {
      return { status: 'found', profile: mapRawProfileDoc(snap.data() as Record<string, unknown>) };
    }
  } catch (error) {
    logOptionalSyncWarning(OperationType.GET, legacyPath, error);
  }

  return { status: hadError ? 'error' : 'missing', profile: null };
}

export async function loadCloudProfile(uid: string): Promise<Partial<UserProfile> | null> {
  const result = await loadCloudProfileStatus(uid);
  return result.profile;
}

export async function syncNoteToCloud(uid: string, note: StudyNote): Promise<void> {
  const noteId = safeDocId(note.id);
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'notes', noteId),
      {
        ownerId: uid,
        title: note.title.slice(0, 160),
        subjectId: safeDocId(note.subjectId).slice(0, 64),
        topic: note.topic.slice(0, 120),
        fileType: note.fileType,
        content: note.content.slice(0, 12000),
        sourceLabel: note.sourceLabel.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, path, error);
  }
}

export async function deleteNoteFromCloud(uid: string, noteId: string): Promise<void> {
  const safeId = safeDocId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
  } catch (error) {
    logOptionalSyncWarning(OperationType.DELETE, path, error);
  }
}

export async function syncTaskToCloud(uid: string, task: StudyTask): Promise<void> {
  const taskId = safeDocId(task.id);
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'tasks', taskId),
      {
        ownerId: uid,
        title: task.title.slice(0, 160),
        subjectId: safeDocId(task.subjectId).slice(0, 64),
        description: (task.description || '').slice(0, 1000),
        dueDate: task.dueDate.slice(0, 32),
        priority: task.priority,
        status: task.status,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, path, error);
  }
}

export async function syncEventToCloud(uid: string, ev: CalendarEventItem): Promise<void> {
  const eventId = safeDocId(ev.id);
  const path = `users/${uid}/events/${eventId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'events', eventId),
      {
        ownerId: uid,
        title: ev.title.slice(0, 140),
        subjectId: safeDocId(ev.subjectId).slice(0, 64),
        date: ev.date.slice(0, 20),
        time: (ev.time || '').slice(0, 12),
        kind: ev.kind,
        notes: (ev.notes || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, path, error);
  }
}

export async function loadCloudNotes(uid: string): Promise<StudyNote[]> {
  const path = `users/${uid}/notes`;
  try {
    const q = query(collection(db, 'users', uid, 'notes'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        subjectId: String(data.subjectId || 'matematiques'),
        topic: String(data.topic || 'General'),
        fileType: (data.fileType || 'txt') as StudyNote['fileType'],
        content: String(data.content || ''),
        sourceLabel: String(data.sourceLabel || 'Núvol'),
        uploadedAt: toIsoString(data.updatedAt || data.createdAt).slice(0, 10),
        aiExtractable: true,
      };
    });
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, path, error);
    return [];
  }
}

export async function deleteTaskFromCloud(uid: string, taskId: string): Promise<void> {
  const safeId = safeDocId(taskId);
  const path = `users/${uid}/tasks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', safeId));
  } catch (error) {
    logOptionalSyncWarning(OperationType.DELETE, path, error);
  }
}

export async function loadCloudTasks(uid: string): Promise<StudyTask[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(collection(db, 'users', uid, 'tasks'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        subjectId: String(data.subjectId || 'matematiques'),
        description: String(data.description || ''),
        dueDate: String(data.dueDate || new Date().toISOString().slice(0, 10)),
        priority: (data.priority || 'mitjana') as StudyTask['priority'],
        status: (data.status || 'pendent') as StudyTask['status'],
      };
    });
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, path, error);
    return [];
  }
}

export async function deleteEventFromCloud(uid: string, eventId: string): Promise<void> {
  const safeId = safeDocId(eventId);
  const path = `users/${uid}/events/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', safeId));
  } catch (error) {
    logOptionalSyncWarning(OperationType.DELETE, path, error);
  }
}

export async function loadCloudEvents(uid: string): Promise<CalendarEventItem[]> {
  const path = `users/${uid}/events`;
  try {
    const q = query(collection(db, 'users', uid, 'events'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        subjectId: String(data.subjectId || 'matematiques'),
        date: String(data.date || new Date().toISOString().slice(0, 10)),
        time: String(data.time || ''),
        kind: (data.kind || 'estudi') as CalendarEventItem['kind'],
        notes: String(data.notes || ''),
      };
    });
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, path, error);
    return [];
  }
}

function clampSerializedMessages(messages: AiChatMessage[]): { json: string; count: number } {
  const trimmed = messages.slice(-60);
  let start = 0;
  while (start < trimmed.length) {
    const slice = trimmed.slice(start);
    const json = JSON.stringify(slice);
    if (json.length <= 58000) {
      return { json, count: slice.length };
    }
    start += 1;
  }
  return { json: '[]', count: 0 };
}

export async function syncAiChatToCloud(uid: string, thread: AiChatThread): Promise<void> {
  const chatId = safeDocId(thread.id);
  const safeTitle = (thread.title || 'Conversa').slice(0, 140);
  const safeSubject = safeDocId(thread.subjectId || 'matematiques').slice(0, 64);
  const safeTopic = (thread.topic || 'General').slice(0, 120);

  // 1) Mirror recent messages into Android's secured users/{uid}/aiMessages subcollection
  const messagesToMirror = thread.messages.slice(-8);
  await Promise.all(
    messagesToMirror.map(async (msg, idx) => {
      const rawId = msg.id || `${chatId}_${Date.now()}_${idx}`;
      const msgId = safeDocId(`${chatId}_${rawId}`);
      const msgPath = `users/${uid}/aiMessages/${msgId}`;
      const safeText = String(msg.text || '').slice(0, 8000);
      try {
        await setDoc(
          doc(db, 'users', uid, 'aiMessages', msgId),
          {
            uid,
            ownerId: uid,
            threadId: chatId,
            threadTitle: safeTitle,
            subjectId: safeSubject,
            topic: safeTopic,
            role: msg.role === 'user' ? 'user' : 'assistant',
            text: safeText,
            content: safeText,
            createdAt: msg.timestamp || new Date().toISOString(),
            timestamp: msg.timestamp || new Date().toISOString(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (error) {
        logOptionalSyncWarning(OperationType.WRITE, msgPath, error);
      }
    }),
  );

  // 2) Best-effort thread snapshot in users/{uid}/aiChats/{chatId}
  const chatPath = `users/${uid}/aiChats/${chatId}`;
  try {
    const { json, count } = clampSerializedMessages(thread.messages);
    await setDoc(
      doc(db, 'users', uid, 'aiChats', chatId),
      {
        ownerId: uid,
        title: safeTitle,
        subjectId: safeSubject,
        topic: safeTopic,
        messagesJson: json,
        messageCount: Math.max(0, Math.min(500, count)),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, chatPath, error);
  }
}

export async function deleteAiChatFromCloud(uid: string, chatId: string): Promise<void> {
  const safeId = safeDocId(chatId);
  const chatPath = `users/${uid}/aiChats/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'aiChats', safeId));
  } catch (error) {
    logOptionalSyncWarning(OperationType.DELETE, chatPath, error);
  }

  const msgsPath = `users/${uid}/aiMessages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'aiMessages'),
      where('threadId', '==', safeId),
      limit(100),
    );
    const snap = await getDocs(q);
    await Promise.all(
      snap.docs.map((d) => deleteDoc(doc(db, 'users', uid, 'aiMessages', d.id)).catch(() => {})),
    );
  } catch (error) {
    logOptionalSyncWarning(OperationType.DELETE, msgsPath, error);
  }
}

export async function loadCloudAiChats(uid: string): Promise<AiChatThread[]> {
  const threadMap = new Map<string, AiChatThread>();

  // 1) Read Android's secured users/{uid}/aiMessages subcollection and group into threads
  const messagesPath = `users/${uid}/aiMessages`;
  try {
    const q = query(collection(db, 'users', uid, 'aiMessages'), limit(200));
    const snap = await getDocs(q);
    const grouped = new Map<
      string,
      {
        title: string;
        subjectId: string;
        topic: string;
        messages: AiChatMessage[];
        updatedAt: string;
      }
    >();

    snap.docs.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const text = readFirstString(data, ['text', 'content', 'message']) || '';
      if (!text) return;
      const subjectId = readFirstString(data, ['subjectId', 'subject']) || 'matematiques';
      const topic = readFirstString(data, ['topic']) || 'General';
      const threadId = safeDocId(
        readFirstString(data, ['threadId', 'chatId']) || `${subjectId}_${topic}`,
      );
      const title = readFirstString(data, ['threadTitle', 'title']) || topic || 'Conversa';
      const roleRaw = (readFirstString(data, ['role', 'sender']) || 'assistant').toLowerCase();
      const role: AiChatMessage['role'] =
        roleRaw === 'user' || roleRaw === 'student' ? 'user' : 'assistant';
      const timestamp = toIsoString(data.timestamp || data.createdAt || data.updatedAt);

      const current = grouped.get(threadId) || {
        title,
        subjectId,
        topic,
        messages: [],
        updatedAt: timestamp,
      };
      current.messages.push({
        id: d.id,
        role,
        text,
        timestamp,
      });
      if (timestamp.localeCompare(current.updatedAt) > 0) {
        current.updatedAt = timestamp;
      }
      grouped.set(threadId, current);
    });

    grouped.forEach((val, key) => {
      val.messages.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      threadMap.set(key, {
        id: key,
        title: val.title,
        subjectId: val.subjectId,
        topic: val.topic,
        messages: val.messages,
        updatedAt: val.updatedAt,
      });
    });
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, messagesPath, error);
  }

  // 2) Best-effort merge with web thread snapshots in users/{uid}/aiChats
  const chatsPath = `users/${uid}/aiChats`;
  try {
    const q = query(collection(db, 'users', uid, 'aiChats'), limit(50));
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const data = d.data();
      let messages: AiChatMessage[] = [];
      if (typeof data.messagesJson === 'string') {
        try {
          const parsed = JSON.parse(data.messagesJson);
          if (Array.isArray(parsed)) messages = parsed as AiChatMessage[];
        } catch {
          messages = [];
        }
      }
      const iso = toIsoString(data.updatedAt);
      const existing = threadMap.get(d.id);
      if (!existing || messages.length >= existing.messages.length) {
        threadMap.set(d.id, {
          id: d.id,
          title: String(data.title || existing?.title || 'Conversa'),
          subjectId: String(data.subjectId || existing?.subjectId || 'matematiques'),
          topic: String(data.topic || existing?.topic || 'General'),
          messages: messages.length > 0 ? messages : existing?.messages || [],
          updatedAt: iso,
        });
      }
    });
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, chatsPath, error);
  }

  return Array.from(threadMap.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function fetchRemoteAndroidApkUrl(): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'android'));
    if (!snap.exists()) return null;
    const url = snap.data()?.downloadUrl;
    if (typeof url === 'string' && /^https?:\/\/.+/.test(url.trim())) {
      return resolveActiveAndroidApkUrl(url);
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveRemoteAndroidApkUrl(downloadUrl: string): Promise<void> {
  const path = 'appConfig/android';
  const currentUser = auth.currentUser;
  if (
    !currentUser ||
    !currentUser.emailVerified ||
    currentUser.email?.toLowerCase() !== ADMIN_EMAIL
  ) {
    throw new Error('Només el compte administrador verificat pot actualitzar aquest enllaç.');
  }
  const trimmed = downloadUrl.trim();
  if (!/^https?:\/\/.+/.test(trimmed) || trimmed.length > 1000) {
    throw new Error("L'enllaç ha de començar per https:// o http://.");
  }
  try {
    await setDoc(
      doc(db, 'appConfig', 'android'),
      {
        downloadUrl: trimmed,
        updatedBy: currentUser.email,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
      throw new Error(
        `No s'ha pogut desar a Firestore (${SHARED_FIREBASE_CONFIG.projectId}): falta la regla per a /appConfig/android (només escribible per ${ADMIN_EMAIL}).`,
      );
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Shared Challenges Sync (challenges/{challengeId}) ---
export async function saveSharedChallengeToCloud(challenge: ShareableChallenge): Promise<boolean> {
  const chId = safeDocId(challenge.id);
  const path = `challenges/${chId}`;
  try {
    await setDoc(
      doc(db, 'challenges', chId),
      {
        ...challenge,
        id: chId,
        creatorEmail: (challenge.creatorEmail || '').trim().toLowerCase(),
        opponentEmail: (challenge.opponentEmail || '').trim().toLowerCase(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, path, error);
    return false;
  }
}

export async function loadSharedChallengeFromCloud(
  challengeId: string,
): Promise<ShareableChallenge | null> {
  const chId = safeDocId(challengeId);
  const path = `challenges/${chId}`;
  try {
    const snap = await getDoc(doc(db, 'challenges', chId));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    if (!Array.isArray(d.questions) || d.questions.length === 0) return null;
    return {
      id: chId,
      title: String(d.title || 'Repte de PiuApunts'),
      subjectId: String(d.subjectId || 'matematiques'),
      subjectName: String(d.subjectName || 'Matemàtiques'),
      topic: String(d.topic || 'General'),
      creatorName: String(d.creatorName || 'Estudiant'),
      creatorEmail: String(d.creatorEmail || ''),
      creatorMascotId: (VALID_MASCOT_IDS.has(String(d.creatorMascotId) as MascotId)
        ? d.creatorMascotId
        : 'none') as MascotId,
      creatorBlendColor: String(d.creatorBlendColor || '#FFFFFF'),
      creatorScore: typeof d.creatorScore === 'number' ? d.creatorScore : null,
      creatorTimeSec: typeof d.creatorTimeSec === 'number' ? d.creatorTimeSec : null,
      opponentName: d.opponentName ? String(d.opponentName) : undefined,
      opponentEmail: d.opponentEmail ? String(d.opponentEmail) : undefined,
      opponentMascotId: VALID_MASCOT_IDS.has(String(d.opponentMascotId) as MascotId)
        ? (d.opponentMascotId as MascotId)
        : undefined,
      opponentBlendColor: d.opponentBlendColor ? String(d.opponentBlendColor) : undefined,
      opponentScore: typeof d.opponentScore === 'number' ? d.opponentScore : null,
      opponentTimeSec: typeof d.opponentTimeSec === 'number' ? d.opponentTimeSec : null,
      participants: Array.isArray(d.participants)
        ? (d.participants as ShareableChallenge['participants'])
        : undefined,
      settled: Boolean(d.settled),
      questions: d.questions as ShareableChallenge['questions'],
      createdAt: toIsoString(d.createdAt || d.updatedAt),
      status: d.status === 'completed' ? 'completed' : 'open',
      isCloudSynced: true,
    };
  } catch (error) {
    logOptionalSyncWarning(OperationType.GET, path, error);
    return null;
  }
}

// --- Email-based Direct Messaging & Public Ranking (publicProfiles + chats/{chatId}) ---
export interface FoundPublicProfile {
  uid: string;
  email: string;
  displayName: string;
  school: string;
  course: string;
  mascotId: MascotId;
  mascotBlendColor: string;
  streak: number;
  points: number;
}

export async function findPublicProfileByEmail(
  rawEmail: string,
): Promise<FoundPublicProfile | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;
  const path = 'publicProfiles';
  try {
    const q = query(collection(db, 'publicProfiles'), where('email', '==', email), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0].data() as Record<string, unknown>;
    return {
      uid: snap.docs[0].id,
      email,
      displayName: readFirstString(d, ['displayName', 'fullName', 'name']) || email.split('@')[0],
      school: readFirstString(d, ['school']) || 'PiuApunts',
      course: readFirstString(d, ['course']) || '',
      mascotId: (VALID_MASCOT_IDS.has(String(d.mascotId) as MascotId) ? d.mascotId : 'none') as MascotId,
      mascotBlendColor: String(d.mascotBlendColor || '#FFFFFF'),
      streak: readFirstNumber(d, ['streak']) || 0,
      points: readFirstNumber(d, ['points', 'xp']) || 0,
    };
  } catch (error) {
    logOptionalSyncWarning(OperationType.LIST, path, error);
    return null;
  }
}

export function subscribePublicRanking(
  onList: (entries: FoundPublicProfile[]) => void,
): () => void {
  try {
    const q = query(collection(db, 'publicProfiles'), limit(80));
    return onSnapshot(
      q,
      (snap) => {
        const mapped: FoundPublicProfile[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const email = readFirstString(d, ['email']) || '';
          return {
            uid: docSnap.id,
            email: email.toLowerCase(),
            displayName:
              readFirstString(d, ['displayName', 'fullName', 'name']) ||
              email.split('@')[0] ||
              'Estudiant',
            school: readFirstString(d, ['school']) || 'PiuApunts',
            course: readFirstString(d, ['course']) || '',
            mascotId: (VALID_MASCOT_IDS.has(String(d.mascotId) as MascotId)
              ? d.mascotId
              : 'none') as MascotId,
            mascotBlendColor: String(d.mascotBlendColor || '#FFFFFF'),
            streak: readFirstNumber(d, ['streak']) || 0,
            points: readFirstNumber(d, ['points', 'xp']) || 0,
          };
        });
        mapped.sort((a, b) => b.points - a.points || b.streak - a.streak);
        onList(mapped);
      },
      (err) => {
        logOptionalSyncWarning(OperationType.LIST, 'publicProfiles', err);
      },
    );
  } catch {
    return () => {};
  }
}

export async function sendDirectChatMessageToCloud(params: {
  chatId: string;
  participantEmails: string[];
  message: ChatMessage;
}): Promise<boolean> {
  const chatId = safeDocId(params.chatId);
  const msgId = safeDocId(params.message.id);
  const chatPath = `chats/${chatId}`;
  try {
    const emails = Array.from(
      new Set(params.participantEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)),
    );
    await setDoc(
      doc(db, 'chats', chatId),
      {
        id: chatId,
        participants: emails,
        lastMessageText: params.message.text.slice(0, 240),
        lastSenderEmail: (params.message.senderEmail || '').trim().toLowerCase(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    await setDoc(
      doc(db, 'chats', chatId, 'messages', msgId),
      {
        id: msgId,
        senderEmail: (params.message.senderEmail || '').trim().toLowerCase(),
        senderName: params.message.senderName.slice(0, 80),
        text: params.message.text.slice(0, 4000),
        timestamp: params.message.timestamp,
        createdAtMs: params.message.createdAtMs || Date.now(),
        challengeUrl: params.message.challengeUrl || '',
        challengeTitle: params.message.challengeTitle || '',
        replyToId: params.message.replyToId || '',
        replyToText: params.message.replyToText || '',
        replyToSender: params.message.replyToSender || '',
        attachment: params.message.attachment || null,
        reactions: params.message.reactions || {},
        readBy: Array.from(
          new Set(
            [
              ...(params.message.readBy || []),
              (params.message.senderEmail || '').trim().toLowerCase(),
            ].filter(Boolean),
          ),
        ),
        createdAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch (error) {
    logOptionalSyncWarning(OperationType.WRITE, chatPath, error);
    return false;
  }
}

export async function markDirectChatMessagesRead(
  chatId: string,
  myEmail: string,
  msgIds: string[],
): Promise<void> {
  const safeChatId = safeDocId(chatId);
  const cleanEmail = myEmail.trim().toLowerCase();
  if (!cleanEmail || msgIds.length === 0) return;
  const uniqueIds = Array.from(new Set(msgIds.slice(0, 30)));
  await Promise.all(
    uniqueIds.map(async (id) => {
      const safeMsgId = safeDocId(id);
      try {
        await setDoc(
          doc(db, 'chats', safeChatId, 'messages', safeMsgId),
          {
            readBy: arrayUnion(cleanEmail),
            status: 'read',
          },
          { merge: true },
        );
      } catch (err) {
        logOptionalSyncWarning(
          OperationType.WRITE,
          `chats/${safeChatId}/messages/${safeMsgId}`,
          err,
        );
      }
    }),
  );
}

export async function toggleDirectChatReaction(params: {
  chatId: string;
  msgId: string;
  emoji: string;
  myEmail: string;
  currentReactions?: Record<string, string[]>;
}): Promise<Record<string, string[]>> {
  const safeChatId = safeDocId(params.chatId);
  const safeMsgId = safeDocId(params.msgId);
  const cleanEmail = params.myEmail.trim().toLowerCase();
  const next: Record<string, string[]> = {};
  const src = params.currentReactions || {};
  for (const [k, v] of Object.entries(src)) {
    if (Array.isArray(v) && v.length > 0) {
      next[k] = Array.from(new Set(v.map((e) => String(e).trim().toLowerCase()).filter(Boolean)));
    }
  }
  const existing = next[params.emoji] || [];
  if (existing.includes(cleanEmail)) {
    const filtered = existing.filter((e) => e !== cleanEmail);
    if (filtered.length > 0) next[params.emoji] = filtered;
    else delete next[params.emoji];
  } else {
    next[params.emoji] = [...existing, cleanEmail];
  }
  try {
    await setDoc(
      doc(db, 'chats', safeChatId, 'messages', safeMsgId),
      { reactions: next },
      { merge: true },
    );
  } catch (err) {
    logOptionalSyncWarning(OperationType.WRITE, `chats/${safeChatId}/messages/${safeMsgId}`, err);
  }
  return next;
}

export function subscribeDirectChatMessages(
  chatId: string,
  myEmail: string,
  onMessages: (msgs: ChatMessage[]) => void,
): () => void {
  const safeId = safeDocId(chatId);
  const normalizedMe = myEmail.trim().toLowerCase();
  try {
    const colRef = collection(db, 'chats', safeId, 'messages');
    const q = query(colRef, limit(120));
    return onSnapshot(
      q,
      (snap) => {
        const mapped: ChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            const senderEmail = String(data.senderEmail || '').trim().toLowerCase();
            const isMe = Boolean(senderEmail && senderEmail === normalizedMe);
            const readByRaw = Array.isArray(data.readBy)
              ? data.readBy.map((e) => String(e).trim().toLowerCase()).filter(Boolean)
              : [];
            const seenByOther = readByRaw.some((e) => e && e !== normalizedMe);
            const rawReactions =
              data.reactions && typeof data.reactions === 'object'
                ? (data.reactions as Record<string, unknown>)
                : {};
            const reactions: Record<string, string[]> = {};
            for (const [k, v] of Object.entries(rawReactions)) {
              if (Array.isArray(v) && v.length > 0) {
                reactions[k] = v.map((e) => String(e).trim().toLowerCase()).filter(Boolean);
              }
            }
            const status: ChatMessage['status'] = isMe
              ? seenByOther || data.status === 'read'
                ? 'read'
                : 'delivered'
              : 'delivered';
            return {
              id: d.id,
              sender: (isMe ? 'me' : 'other') as 'me' | 'other',
              senderName: String(data.senderName || senderEmail.split('@')[0] || 'Contacte'),
              senderEmail,
              text: String(data.text || ''),
              timestamp: String(data.timestamp || ''),
              createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : 0,
              status,
              challengeUrl: data.challengeUrl ? String(data.challengeUrl) : undefined,
              challengeTitle: data.challengeTitle ? String(data.challengeTitle) : undefined,
              replyToId: data.replyToId ? String(data.replyToId) : undefined,
              replyToText: data.replyToText ? String(data.replyToText) : undefined,
              replyToSender: data.replyToSender ? String(data.replyToSender) : undefined,
              attachment:
                data.attachment && typeof data.attachment === 'object'
                  ? (data.attachment as ChatMessage['attachment'])
                  : undefined,
              reactions: Object.keys(reactions).length > 0 ? reactions : undefined,
              readBy: readByRaw.length > 0 ? readByRaw : undefined,
            };
          })
          .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
        onMessages(mapped);
      },
      (err) => {
        logOptionalSyncWarning(OperationType.LIST, `chats/${safeId}/messages`, err);
      },
    );
  } catch {
    return () => {};
  }
}

export interface DirectChatSummary {
  id: string;
  peerEmail: string;
  lastMessage: string;
  lastSenderEmail: string;
  updatedAtIso: string;
}

export function subscribeMyDirectChats(
  myEmail: string,
  onChats: (chats: DirectChatSummary[]) => void,
): () => void {
  const normalizedMe = myEmail.trim().toLowerCase();
  if (!normalizedMe) return () => {};
  try {
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', normalizedMe),
      limit(60),
    );
    return onSnapshot(
      q,
      (snap) => {
        const rows: DirectChatSummary[] = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            const parts = Array.isArray(data.participants)
              ? data.participants.map((p) => String(p).trim().toLowerCase())
              : [];
            const peerEmail = parts.find((p) => p && p !== normalizedMe) || '';
            return {
              id: d.id,
              peerEmail,
              lastMessage: readFirstString(data, ['lastMessageText', 'lastMessage']) || '',
              lastSenderEmail: String(data.lastSenderEmail || '').trim().toLowerCase(),
              updatedAtIso: toIsoString(data.updatedAt),
            };
          })
          .filter((r) => Boolean(r.peerEmail));
        onChats(rows);
      },
      (err) => {
        logOptionalSyncWarning(OperationType.LIST, 'chats', err);
      },
    );
  } catch {
    return () => {};
  }
}

// --- Real-time Profile Sync (Web ↔ Android) ---
export function subscribeCloudProfile(
  uid: string,
  onProfile: (profile: Partial<UserProfile>) => void,
): () => void {
  if (!uid) return () => {};
  try {
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const parsed = mapRawProfileDoc(snap.data() as Record<string, unknown>);
        onProfile(parsed);
      },
      (err) => {
        logOptionalSyncWarning(OperationType.GET, `users/${uid}`, err);
      },
    );
  } catch {
    return () => {};
  }
}

// --- Shared Challenges Real-Time Sync & Delete ---
function mapChallengeDoc(chId: string, d: Record<string, unknown>): ShareableChallenge | null {
  if (!Array.isArray(d.questions) || d.questions.length === 0) return null;
  return {
    id: chId,
    title: String(d.title || 'Repte de PiuApunts'),
    subjectId: String(d.subjectId || 'matematiques'),
    subjectName: String(d.subjectName || 'Matemàtiques'),
    topic: String(d.topic || 'General'),
    creatorName: String(d.creatorName || 'Estudiant'),
    creatorEmail: String(d.creatorEmail || ''),
    creatorMascotId: (VALID_MASCOT_IDS.has(String(d.creatorMascotId) as MascotId)
      ? d.creatorMascotId
      : 'none') as MascotId,
    creatorBlendColor: String(d.creatorBlendColor || '#FFFFFF'),
    creatorScore: typeof d.creatorScore === 'number' ? d.creatorScore : null,
    creatorTimeSec: typeof d.creatorTimeSec === 'number' ? d.creatorTimeSec : null,
    opponentName: d.opponentName ? String(d.opponentName) : undefined,
    opponentEmail: d.opponentEmail ? String(d.opponentEmail) : undefined,
    opponentMascotId: VALID_MASCOT_IDS.has(String(d.opponentMascotId) as MascotId)
      ? (d.opponentMascotId as MascotId)
      : undefined,
    opponentBlendColor: d.opponentBlendColor ? String(d.opponentBlendColor) : undefined,
    opponentScore: typeof d.opponentScore === 'number' ? d.opponentScore : null,
    opponentTimeSec: typeof d.opponentTimeSec === 'number' ? d.opponentTimeSec : null,
    participants: Array.isArray(d.participants)
      ? (d.participants as ShareableChallenge['participants'])
      : undefined,
    settled: Boolean(d.settled),
    questions: d.questions as ShareableChallenge['questions'],
    createdAt: toIsoString(d.createdAt || d.updatedAt),
    status: d.status === 'completed' ? 'completed' : 'open',
    isCloudSynced: true,
  };
}

export function subscribeUserChallenges(
  myEmail: string,
  onChallenges: (items: ShareableChallenge[]) => void,
): () => void {
  const normalized = myEmail.trim().toLowerCase();
  if (!normalized) return () => {};
  let createdRows: ShareableChallenge[] = [];
  let opponentRows: ShareableChallenge[] = [];

  const emit = () => {
    const map = new Map<string, ShareableChallenge>();
    [...createdRows, ...opponentRows].forEach((c) => map.set(c.id, c));
    onChallenges(
      Array.from(map.values())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 40),
    );
  };

  let unsub1 = () => {};
  let unsub2 = () => {};
  try {
    const q1 = query(
      collection(db, 'challenges'),
      where('creatorEmail', '==', normalized),
      limit(30),
    );
    unsub1 = onSnapshot(
      q1,
      (snap) => {
        createdRows = snap.docs
          .map((d) => mapChallengeDoc(d.id, d.data() as Record<string, unknown>))
          .filter((x): x is ShareableChallenge => Boolean(x));
        emit();
      },
      (err) => logOptionalSyncWarning(OperationType.LIST, 'challenges', err),
    );

    const q2 = query(
      collection(db, 'challenges'),
      where('opponentEmail', '==', normalized),
      limit(30),
    );
    unsub2 = onSnapshot(
      q2,
      (snap) => {
        opponentRows = snap.docs
          .map((d) => mapChallengeDoc(d.id, d.data() as Record<string, unknown>))
          .filter((x): x is ShareableChallenge => Boolean(x));
        emit();
      },
      (err) => logOptionalSyncWarning(OperationType.LIST, 'challenges', err),
    );
  } catch {
    return () => {};
  }
  return () => {
    unsub1();
    unsub2();
  };
}

export async function deleteSharedChallengeFromCloud(challengeId: string): Promise<boolean> {
  const chId = safeDocId(challengeId);
  try {
    await deleteDoc(doc(db, 'challenges', chId));
    return true;
  } catch (err) {
    logOptionalSyncWarning(OperationType.DELETE, `challenges/${chId}`, err);
    return false;
  }
}

// --- Concept Maps Cloud Sync (users/{uid}/conceptMaps/{mapId}) ---
export async function syncConceptMapToCloud(uid: string, map: SavedConceptMap): Promise<void> {
  const mapId = safeDocId(map.id);
  const path = `users/${uid}/conceptMaps/${mapId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'conceptMaps', mapId),
      {
        ownerId: uid,
        title: (map.title || 'Mapa conceptual').slice(0, 140),
        subjectId: safeDocId(map.subjectId || 'general').slice(0, 64),
        topic: (map.topic || '').slice(0, 120),
        nodesJson: JSON.stringify(map.nodes.slice(0, 60)).slice(0, 40000),
        edgesJson: JSON.stringify(map.edges.slice(0, 120)).slice(0, 30000),
        createdAt: map.createdAt || new Date().toISOString(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    logOptionalSyncWarning(OperationType.WRITE, path, err);
  }
}

export async function deleteConceptMapFromCloud(uid: string, mapId: string): Promise<void> {
  const id = safeDocId(mapId);
  try {
    await deleteDoc(doc(db, 'users', uid, 'conceptMaps', id));
  } catch (err) {
    logOptionalSyncWarning(OperationType.DELETE, `users/${uid}/conceptMaps/${id}`, err);
  }
}

export async function loadCloudConceptMaps(uid: string): Promise<SavedConceptMap[]> {
  try {
    const q = query(collection(db, 'users', uid, 'conceptMaps'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        try {
          const nodes = JSON.parse(String(data.nodesJson || '[]'));
          const edges = JSON.parse(String(data.edgesJson || '[]'));
          return {
            id: d.id,
            title: String(data.title || 'Mapa conceptual'),
            subjectId: String(data.subjectId || 'matematiques'),
            topic: String(data.topic || ''),
            nodes: Array.isArray(nodes) ? nodes : [],
            edges: Array.isArray(edges) ? edges : [],
            createdAt: toIsoString(data.createdAt || data.updatedAt),
            updatedAt: toIsoString(data.updatedAt),
          } as SavedConceptMap;
        } catch {
          return null;
        }
      })
      .filter((x): x is SavedConceptMap => Boolean(x))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    logOptionalSyncWarning(OperationType.LIST, `users/${uid}/conceptMaps`, err);
    return [];
  }
}

// --- Notifications Cloud Sync (users/{uid}/notifications/{notifId}) ---
export async function syncNotificationToCloud(uid: string, notif: NotificationItem): Promise<void> {
  const nId = safeDocId(notif.id);
  try {
    await setDoc(
      doc(db, 'users', uid, 'notifications', nId),
      {
        ownerId: uid,
        title: (notif.title || '').slice(0, 140),
        body: (notif.body || '').slice(0, 500),
        time: (notif.time || '').slice(0, 60),
        read: Boolean(notif.read),
        targetSection: notif.targetSection || 'inici',
        targetAiTab: notif.targetAiTab || '',
        targetChatId: notif.targetChatId || '',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    logOptionalSyncWarning(OperationType.WRITE, `users/${uid}/notifications/${nId}`, err);
  }
}

export function subscribeCloudNotifications(
  uid: string,
  onNotifs: (items: NotificationItem[]) => void,
): () => void {
  if (!uid) return () => {};
  try {
    const q = query(collection(db, 'users', uid, 'notifications'), limit(40));
    return onSnapshot(
      q,
      (snap) => {
        const items: NotificationItem[] = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              title: String(data.title || 'Notificació'),
              body: String(data.body || ''),
              time: String(data.time || ''),
              read: Boolean(data.read),
              targetSection: (String(data.targetSection || 'inici') as NotificationItem['targetSection']),
              targetAiTab: data.targetAiTab ? (String(data.targetAiTab) as NotificationItem['targetAiTab']) : undefined,
              targetChatId: data.targetChatId ? String(data.targetChatId) : undefined,
            };
          })
          .reverse();
        onNotifs(items);
      },
      (err) => logOptionalSyncWarning(OperationType.LIST, `users/${uid}/notifications`, err),
    );
  } catch {
    return () => {};
  }
}

// --- Student Study Statuses (strictly apunts / mascota / ratxa) ---
const VALID_STATUS_KINDS = new Set<StudentStatusKind>(['apunts', 'mascota', 'ratxa']);

export async function publishStudentStatus(status: StudentStatus): Promise<boolean> {
  if (!VALID_STATUS_KINDS.has(status.kind)) return false;
  const sId = safeDocId(status.id);
  try {
    await setDoc(
      doc(db, 'statuses', sId),
      {
        id: sId,
        authorUid: status.authorUid || '',
        authorEmail: status.authorEmail.trim().toLowerCase(),
        authorName: status.authorName.slice(0, 80),
        authorMascotId: status.authorMascotId,
        authorBlendColor: status.authorBlendColor || '#FFFFFF',
        kind: status.kind,
        title: status.title.slice(0, 140),
        subtitle: status.subtitle.slice(0, 220),
        noteId: status.noteId || '',
        noteContent: (status.noteContent || '').slice(0, 1500),
        mascotId: status.mascotId || '',
        streakCount: typeof status.streakCount === 'number' ? status.streakCount : 0,
        createdAtIso: status.createdAtIso,
        expiresAtIso: status.expiresAtIso,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  } catch (err) {
    logOptionalSyncWarning(OperationType.WRITE, `statuses/${sId}`, err);
    return false;
  }
}

export async function deleteStudentStatus(statusId: string): Promise<boolean> {
  const sId = safeDocId(statusId);
  try {
    await deleteDoc(doc(db, 'statuses', sId));
    return true;
  } catch (err) {
    logOptionalSyncWarning(OperationType.DELETE, `statuses/${sId}`, err);
    return false;
  }
}

export function subscribeStudentStatuses(
  onStatuses: (items: StudentStatus[]) => void,
): () => void {
  try {
    const q = query(collection(db, 'statuses'), limit(40));
    return onSnapshot(
      q,
      (snap) => {
        const nowIso = new Date().toISOString();
        const items: StudentStatus[] = snap.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown>;
            const kind = String(data.kind || '') as StudentStatusKind;
            if (!VALID_STATUS_KINDS.has(kind)) return null;
            const expiresAtIso = String(data.expiresAtIso || '');
            if (expiresAtIso && expiresAtIso < nowIso) return null;
            const mascotIdRaw = String(data.mascotId || '');
            return {
              id: d.id,
              authorUid: data.authorUid ? String(data.authorUid) : undefined,
              authorEmail: String(data.authorEmail || '').trim().toLowerCase(),
              authorName: String(data.authorName || 'Estudiant'),
              authorMascotId: (VALID_MASCOT_IDS.has(String(data.authorMascotId) as MascotId)
                ? data.authorMascotId
                : 'none') as MascotId,
              authorBlendColor: String(data.authorBlendColor || '#FFFFFF'),
              kind,
              title: String(data.title || ''),
              subtitle: String(data.subtitle || ''),
              noteId: data.noteId ? String(data.noteId) : undefined,
              noteContent: data.noteContent ? String(data.noteContent) : undefined,
              mascotId:
                mascotIdRaw && mascotIdRaw !== 'none' && VALID_MASCOT_IDS.has(mascotIdRaw as MascotId)
                  ? (mascotIdRaw as Exclude<MascotId, 'none'>)
                  : undefined,
              streakCount: typeof data.streakCount === 'number' ? data.streakCount : undefined,
              createdAtIso: String(data.createdAtIso || toIsoString(data.updatedAt)),
              expiresAtIso: expiresAtIso || new Date(Date.now() + 86_400_000).toISOString(),
            } as StudentStatus;
          })
          .filter((x): x is StudentStatus => Boolean(x))
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        onStatuses(items);
      },
      (err) => logOptionalSyncWarning(OperationType.LIST, 'statuses', err),
    );
  } catch {
    return () => {};
  }
}
