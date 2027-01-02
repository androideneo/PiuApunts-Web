import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  LogIn,
  MailCheck,
  MapPin,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { CATALUNYA_LOCATIONS, EDUCATION_STAGES, SCHOOLS_SUGGESTIONS } from '../data/catalunya';
import {
  ALL_BASE_SUBJECTS,
  DEFAULT_USER_SUBJECT_IDS,
  MASCOT_ASSETS,
  PRESET_SAVI_ACCOUNTS,
  findPresetSaviAccount,
} from '../data/seedData';
import { getTranslations, SUPPORTED_LANGUAGES } from '../i18n/translations';
import type { AppLanguage, UserProfile } from '../types/piu';
import { validateEmailFormat } from '../utils/academicLogic';
import { MascotAvatar } from './MascotAvatar';

interface AuthGateProps {
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onGoogleLogin: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onEmailRegister: (
    profile: UserProfile,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onSendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  onResetSaviPassword: (email: string, newPassword: string) => { ok: boolean; error?: string };
  onRegisterLocal: (profile: UserProfile) => void;
  onLoginLocal: (email: string) => boolean;
  onEnterDemo: () => void;
  onOpenAndroidModal: () => void;
  authBusy: boolean;
  authError: string;
}

export function AuthGate({
  language,
  onChangeLanguage,
  onGoogleLogin,
  onEmailLogin,
  onEmailRegister,
  onSendPasswordReset,
  onResetSaviPassword,
  onRegisterLocal,
  onLoginLocal,
  onEnterDemo,
  onOpenAndroidModal,
  authBusy,
  authError,
}: AuthGateProps) {
  const t = getTranslations(language);
  const [mode, setMode] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [step, setStep] = useState(1);
  const [localError, setLocalError] = useState('');

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [submitBusy, setSubmitBusy] = useState(false);

  // Multi-step registration state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [birthYear, setBirthYear] = useState('2010');
  const [stage, setStage] = useState('ESO');
  const [course, setCourse] = useState("4t d'ESO");
  const [school, setSchool] = useState('Institut Salvador Vilaseca (Reus)');
  const [schoolLocation, setSchoolLocation] = useState('');
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoNote, setGeoNote] = useState('');
  const [province, setProvince] = useState('Tarragona');
  const [comarca, setComarca] = useState('Baix Camp');
  const [municipality, setMunicipality] = useState('Reus');
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(25);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([...DEFAULT_USER_SUBJECT_IDS]);

  // 6-digit PiuApunts email verification state
  const [codeChallengeToken, setCodeChallengeToken] = useState('');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailCodeVerified, setEmailCodeVerified] = useState(false);
  const [emailPreviewHtml, setEmailPreviewHtml] = useState('');
  const [emailDeliveryMode, setEmailDeliveryMode] = useState<'email' | 'preview' | ''>('');
  const [emailConfigHint, setEmailConfigHint] = useState<'missing_resend_key' | 'resend_rejected' | ''>('');
  const [emailDeliveryError, setEmailDeliveryError] = useState('');
  const [codeBusy, setCodeBusy] = useState(false);

  // 6-digit PiuApunts password recovery state (replaces expired Firebase links)
  const [resetPanelOpen, setResetPanelOpen] = useState(false);
  const [resetCodeToken, setResetCodeToken] = useState('');
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [resetCodeVerified, setResetCodeVerified] = useState(false);
  const [resetDeliveryMode, setResetDeliveryMode] = useState<'email' | 'preview' | ''>('');
  const [resetConfigHint, setResetConfigHint] = useState<'missing_resend_key' | 'resend_rejected' | ''>('');
  const [resetDeliveryError, setResetDeliveryError] = useState('');
  const [resetPreviewHtml, setResetPreviewHtml] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [domainCopied, setDomainCopied] = useState(false);

  const handleDetectLocation = () => {
    setGeoNote('');
    if (!navigator.geolocation) {
      setGeoNote('Geolocalització no disponible en aquest navegador.');
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        setSchoolLocation((prev) => prev.trim() ? prev : `Ubicació detectada (${lat}, ${lng})`);
        setGeoNote(`${lat}, ${lng}`);
        setGeoBusy(false);
      },
      () => {
        setGeoNote("No s'ha pogut obtenir el permís d'ubicació. Escriu-la manualment.");
        setGeoBusy(false);
      },
      { timeout: 8000 },
    );
  };

  const comarques = Object.keys(CATALUNYA_LOCATIONS[province] || {});
  const municipalities = CATALUNYA_LOCATIONS[province]?.[comarca] || [];
  const stageCourses =
    EDUCATION_STAGES.find((s) => s.stage === stage)?.courses || EDUCATION_STAGES[0].courses;

  const toggleSubject = (id: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setResetMessage('');
    if (!validateEmailFormat(loginEmail)) {
      setLocalError('Introdueix un correu electrònic vàlid.');
      return;
    }
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (loginPassword) {
      setSubmitBusy(true);
      try {
        const res = await onEmailLogin(cleanEmail, loginPassword);
        if (!res.ok) {
          setLocalError(res.error || "No s'ha pogut iniciar la sessió.");
        }
      } finally {
        setSubmitBusy(false);
      }
      return;
    }

    const found = onLoginLocal(cleanEmail);
    if (!found) {
      setLocalError(
        "Introdueix la teva contrasenya de PiuApunts o registra't per crear un compte.",
      );
    }
  };

  const handleSendResetCode = async () => {
    setLocalError('');
    setResetMessage('');
    if (!validateEmailFormat(loginEmail)) {
      setLocalError('Escriu primer el teu correu electrònic per enviar-te el codi de PiuApunts.');
      return;
    }
    setResetPanelOpen(true);
    setResetCodeVerified(false);
    setResetBusy(true);
    try {
      const resp = await fetch('/api/auth/send-reset-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          language,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        challengeToken?: string;
        deliveryMode?: 'email' | 'preview';
        configHint?: 'missing_resend_key' | 'resend_rejected';
        deliveryError?: string;
        previewHtml?: string;
        error?: string;
      };
      if (!resp.ok || !data.challengeToken) {
        setLocalError(data.error || "No s'ha pogut enviar el codi de recuperació.");
        return;
      }
      setResetCodeToken(data.challengeToken);
      setResetDeliveryMode(data.deliveryMode || 'preview');
      setResetConfigHint(data.configHint || '');
      setResetDeliveryError(data.deliveryError || '');
      setResetPreviewHtml(data.previewHtml || '');
      if (data.deliveryMode === 'email') {
        setResetMessage("T'hem enviat un correu de PiuApunts amb el codi de 6 dígits.");
      }
    } catch {
      setLocalError('Error de connexió enviant el codi de recuperació.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyResetCode = async () => {
    setLocalError('');
    if (resetCodeInput.trim().length < 6) {
      setLocalError('Escriu els 6 dígits del codi de recuperació.');
      return;
    }
    setResetBusy(true);
    try {
      const resp = await fetch('/api/auth/verify-reset-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim().toLowerCase(),
          code: resetCodeInput.trim(),
          challengeToken: resetCodeToken,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setLocalError(data.error || 'El codi de recuperació no coincideix.');
        return;
      }
      setResetCodeVerified(true);
      setResetMessage('Codi de PiuApunts verificat correctament!');
    } catch {
      setLocalError('No s’ha pogut verificar el codi.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleApplyResetPassword = async () => {
    setLocalError('');
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (findPresetSaviAccount(cleanEmail)) {
      const res = onResetSaviPassword(cleanEmail, resetNewPassword);
      if (!res.ok) {
        setLocalError(res.error || "No s'ha pogut actualitzar la contrasenya.");
        return;
      }
      setLoginPassword(resetNewPassword);
      setResetPanelOpen(false);
      setResetNewPassword('');
      setResetCodeInput('');
      setResetMessage('Contrasenya actualitzada! Ja pots entrar amb la nova contrasenya.');
      return;
    }
    setSubmitBusy(true);
    try {
      const res = await onSendPasswordReset(cleanEmail);
      if (res.ok) {
        setResetMessage("Sol·licitud d'un sol ús enviada ara mateix. Obre-la immediatament abans que caduqui.");
      } else {
        setLocalError(res.error || "No s'ha pogut completar el restabliment.");
      }
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleNextStep = async () => {
    setLocalError('');
    if (step === 1) {
      if (!firstName.trim()) {
        setLocalError('Escriu el teu nom per continuar.');
        return;
      }
      if (!validateEmailFormat(email)) {
        setLocalError('Introdueix un correu electrònic vàlid.');
        return;
      }
      if (regPassword.length < 8) {
        setLocalError('Crea una contrasenya de PiuApunts d’almenys 8 caràcters.');
        return;
      }
      if (regPassword !== regPasswordConfirm) {
        setLocalError('Les contrasenyes no coincideixen.');
        return;
      }
    }
    if (step === 2 && !school.trim()) {
      setLocalError('Indica o tria el teu centre educatiu.');
      return;
    }
    if (step === 4 && selectedSubjects.length === 0) {
      setLocalError('Selecciona com a mínim una assignatura.');
      return;
    }

    const nextStep = Math.min(5, step + 1);
    setStep(nextStep);

    // Automatically trigger Steam-style code when reaching step 5 for non-@savi.cat preset emails
    if (nextStep === 5 && !findPresetSaviAccount(email) && !emailCodeSent) {
      await handleSendVerificationCode();
    }
  };

  const handleSendVerificationCode = async () => {
    setLocalError('');
    setCodeBusy(true);
    try {
      const resp = await fetch('/api/auth/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          fullName: `${firstName.trim()} ${lastName.trim()}`.trim(),
          language,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        challengeToken?: string;
        deliveryMode?: 'email' | 'preview';
        configHint?: 'missing_resend_key' | 'resend_rejected';
        deliveryError?: string;
        previewHtml?: string;
        error?: string;
      };
      if (!resp.ok || !data.challengeToken) {
        setLocalError(data.error || "No s'ha pogut enviar el codi de confirmació.");
        return;
      }
      setCodeChallengeToken(data.challengeToken);
      setEmailCodeSent(true);
      setEmailCodeVerified(false);
      setEmailDeliveryMode(data.deliveryMode || 'preview');
      setEmailConfigHint(data.configHint || '');
      setEmailDeliveryError(data.deliveryError || '');
      setEmailPreviewHtml(data.previewHtml || '');
    } catch {
      setLocalError('Error de connexió enviant el codi de verificació.');
    } finally {
      setCodeBusy(false);
    }
  };

  const handleVerifyCode = async (): Promise<boolean> => {
    setLocalError('');
    if (!verificationCodeInput.trim()) {
      setLocalError('Introdueix el codi de 6 dígits.');
      return false;
    }
    setCodeBusy(true);
    try {
      const resp = await fetch('/api/auth/verify-email-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: verificationCodeInput.trim(),
          challengeToken: codeChallengeToken,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setLocalError(data.error || 'El codi no coincideix.');
        return false;
      }
      setEmailCodeVerified(true);
      return true;
    } catch {
      setLocalError('No s’ha pogut verificar el codi.');
      return false;
    } finally {
      setCodeBusy(false);
    }
  };

  const handleCompleteRegistration = async () => {
    setLocalError('');
    const isPresetSavi = Boolean(findPresetSaviAccount(email));
    if (!isPresetSavi && !emailCodeVerified) {
      const verifiedNow = await handleVerifyCode();
      if (!verifiedNow) return;
    }

    const newProfile: UserProfile = {
      fullName: `${firstName.trim()} ${lastName.trim()}`.trim(),
      email: email.trim().toLowerCase(),
      course,
      stage,
      school: school.trim(),
      region: 'Catalunya',
      province,
      comarca,
      municipality,
      schoolLocation: schoolLocation.trim() || `${municipality}, ${comarca} (${province})`,
      birthYear,
      subjects: selectedSubjects,
      hiddenSubjectIds: ALL_BASE_SUBJECTS.map((s) => s.id).filter(
        (id) => !selectedSubjects.includes(id),
      ),
      customSubjects: [],
      customTopicsMap: {},
      streak: 0,
      dailyStudyMinutes: Math.max(5, Math.min(240, Number(dailyStudyMinutes) || 25)),
      completedStreakDates: [],
      points: 0,
      spendablePoints: 0,
      streakFreezes: 0,
      planId: 'closca',
      mascotId: 'none',
      mascotName: 'Sense mascota',
      mascotAccessory: 'cap',
      mascotTint: 'groc',
      mascotBlendColor: '#FFFFFF',
      mascotBlendStrength: 85,
      purchasedBlendColors: ['#FFFFFF'],
      unlockedMascots: [],
      language,
      emailCodeVerified: true,
      isDemoData: false,
    };

    setSubmitBusy(true);
    try {
      const res = await onEmailRegister(newProfile, regPassword);
      if (!res.ok) {
        setLocalError(res.error || "No s'ha pogut crear el compte.");
      }
    } finally {
      setSubmitBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--piu-canvas)] text-[var(--piu-text)] flex flex-col">
      {/* Compact brand header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <img
            src={MASCOT_ASSETS.icon}
            alt="PiuApunts"
            className="w-10 h-10 rounded-xl object-cover shadow-xs"
          />
          <span className="text-xl font-extrabold tracking-tight text-[var(--piu-navy)] whitespace-nowrap">
            PiuApunts
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1.5">
            <Globe className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />
            <select
              aria-label={t.languageLabel}
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as AppLanguage)}
              className="bg-transparent text-xs font-semibold text-[var(--piu-text)] outline-none cursor-pointer"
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
            onClick={onOpenAndroidModal}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--piu-text)] hover:bg-[var(--piu-surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-[#55B8A7]" />
            <span className="hidden sm:inline">{t.androidApp}</span>
            <span className="sm:hidden">APK</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-12 pt-4 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left hero column */}
          <div className="lg:col-span-6 space-y-6 piu-enter">
            <p className="text-xs font-semibold text-[#55B8A7] tracking-wide">
              Secundària · Institut Salvador Vilaseca, Reus
            </p>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-[var(--piu-navy)] leading-[1.12]">
              {t.slogan}
            </h1>
            <p className="text-base text-[var(--piu-text-muted)] leading-relaxed max-w-xl">
              Organitza les assignatures, els apunts i les tasques en un sol lloc. Transforma els
              teus documents en resums, esquemes i tests interactius, i mantén la constància amb
              reptes diaris.
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-[var(--piu-text-muted)]">
              <div className="flex items-center gap-3">
                <MascotAvatar mascotId="piu" variant="happy" size={76} floating alt="PiuSavi de PiuApunts" />
                <div className="space-y-1">
                  <p className="font-bold text-[var(--piu-navy)]">Estudia, avança i guanya en un piu!</p>
                  <p className="text-xs">Web i app Android sincronitzades al núvol</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[var(--piu-border)] max-w-lg">
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">{ALL_BASE_SUBJECTS.length}</p>
                <p className="text-xs text-[var(--piu-text-muted)]">Assignatures ESO</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">13</p>
                <p className="text-xs text-[var(--piu-text-muted)]">Idiomes</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">17/17</p>
                <p className="text-xs text-[var(--piu-text-muted)]">Valoren 4–5/5*</p>
              </div>
            </div>
            <p className="text-[11px] text-[var(--piu-text-muted)]">
              *Enquesta estudiantil del projecte inJUè (desembre 2026).
            </p>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-6 w-full max-w-lg lg:ml-auto">
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 sm:p-8 shadow-sm piu-enter">
              {(authError || localError) && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-200 space-y-2"
                >
                  <p>{localError || authError}</p>
                  {(localError || authError).includes('Authorized domains') &&
                    typeof window !== 'undefined' && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(window.location.hostname);
                          setDomainCopied(true);
                          window.setTimeout(() => setDomainCopied(false), 2500);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/60 bg-white/80 dark:bg-red-900/40 px-2.5 py-1 text-[11px] font-bold text-red-900 dark:text-red-100 cursor-pointer"
                      >
                        {domainCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {domainCopied
                          ? 'Domini copiat!'
                          : `Copia domini: ${window.location.hostname}`}
                      </button>
                    )}
                </div>
              )}

              {mode === 'welcome' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-bold text-[var(--piu-navy)]">
                      {t.authWelcome}
                    </h2>
                    <p className="text-sm text-[var(--piu-text-muted)] mt-1">
                      {t.authSubtitle}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => void onGoogleLogin()}
                      disabled={authBusy}
                      className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-3.5 hover:opacity-92 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      {authBusy ? '...' : t.signInGoogle}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLocalError('');
                        setMode('register');
                        setStep(1);
                      }}
                      className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#F5C84C] dark:bg-[#1D2B3D] text-[#1E2B3B] dark:text-[#F2F4F0] border border-transparent dark:border-[#28384E] font-bold text-sm px-5 py-3 hover:brightness-95 transition-all cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      {t.createAccountEmail}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLocalError('');
                        setMode('login');
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text)] font-semibold text-sm px-5 py-3 hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer"
                    >
                      {t.alreadyHaveAccount}
                    </button>
                  </div>

                  <div className="pt-4 border-t border-[var(--piu-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={onEnterDemo}
                      className="text-xs font-semibold text-[#55B8A7] hover:underline text-start cursor-pointer"
                    >
                      {t.openDemo}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAndroidModal}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t.downloadAndroid}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalError('');
                      setMode('welcome');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Tornar
                  </button>

                  <div>
                    <h2 className="text-xl font-bold text-[var(--piu-navy)]">
                      Inicia la sessió amb correu
                    </h2>
                    <p className="text-xs text-[var(--piu-text-muted)] mt-1">
                      Entra amb el teu correu i contrasenya de PiuApunts. Els comptes @savi.cat de classe funcionen directament sense confirmació externa.
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {PRESET_SAVI_ACCOUNTS.map((acc) => (
                        <button
                          key={acc.email}
                          type="button"
                          onClick={() => {
                            setLoginEmail(acc.email);
                            setLocalError('');
                          }}
                          className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1 text-[11px] font-semibold hover:border-[#55B8A7] cursor-pointer"
                        >
                          {acc.fullName.split(' ')[0]} ({acc.email})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-[var(--piu-text)] mb-1.5"
                    >
                      Correu electrònic
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nom@exemple.cat"
                      className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 text-sm text-[var(--piu-text)] focus:border-[#F5C84C] outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-[var(--piu-text)]"
                      >
                        Contrasenya de PiuApunts
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleSendResetCode()}
                        disabled={submitBusy || resetBusy}
                        className="text-[11px] font-semibold text-[#55B8A7] hover:underline cursor-pointer disabled:opacity-60"
                      >
                        {resetBusy ? 'Enviant codi...' : 'Has oblidat la contrasenya?'}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showLoginPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-2.5 pe-10 text-sm text-[var(--piu-text)] focus:border-[#F5C84C] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPw((s) => !s)}
                        aria-label={showLoginPw ? 'Amaga contrasenya' : 'Mostra contrasenya'}
                        className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer p-1"
                      >
                        {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {resetPanelOpen && (
                    <div className="rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-canvas)] p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#F5C84C]" />
                          Recuperació amb codi de PiuApunts
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleSendResetCode()}
                          disabled={resetBusy}
                          className="text-[11px] font-bold text-[#55B8A7] hover:underline cursor-pointer disabled:opacity-60"
                        >
                          Reenvia codi
                        </button>
                      </div>

                      {!resetCodeVerified ? (
                        <>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={resetCodeInput}
                              onChange={(e) => setResetCodeInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="Codi de 6 dígits"
                              className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm font-mono tracking-[0.22em] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => void handleVerifyResetCode()}
                              disabled={resetBusy || resetCodeInput.length < 6}
                              className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs px-3 py-2 disabled:opacity-50 cursor-pointer"
                            >
                              {resetBusy ? '...' : 'Verifica'}
                            </button>
                          </div>

                          {resetDeliveryMode === 'preview' && resetPreviewHtml && (
                            <div className="space-y-2">
                              <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-snug">
                                {resetConfigHint === 'missing_resend_key'
                                  ? 'Per enviar aquest correu a la teva safata real, configura RESEND_API_KEY (i EMAIL_FROM verificat) a Secrets. Mentrestant, pots veure el codi aquí:'
                                  : `El proveïdor de correu ha rebutjat l'enviament (${resetDeliveryError || 'revisa EMAIL_FROM'}). Vista prèvia del correu:`}
                              </p>
                              <iframe
                                title="Correu de recuperació PiuApunts"
                                sandbox=""
                                srcDoc={resetPreviewHtml}
                                className="w-full h-56 rounded-xl border border-[#2b3547] bg-[#10141b]"
                              />
                            </div>
                          )}
                        </>
                      ) : findPresetSaviAccount(loginEmail) ? (
                        <div className="space-y-2">
                          <input
                            type="password"
                            value={resetNewPassword}
                            onChange={(e) => setResetNewPassword(e.target.value)}
                            placeholder="Nova contrasenya (mín. 8 caràcters)"
                            className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-sm outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleApplyResetPassword()}
                            disabled={resetNewPassword.length < 8}
                            className="w-full rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs py-2 disabled:opacity-50 cursor-pointer"
                          >
                            Desa la nova contrasenya
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2 text-xs text-[var(--piu-text-muted)]">
                          <p>
                            Codi de PiuApunts verificat. Per canviar la contrasenya sense enllaços caducats, entra amb Google i crea-la a{' '}
                            <strong className="text-[var(--piu-navy)]">Configuració → Contrasenya</strong>, o envia una sol·licitud d&apos;un sol ús ara mateix.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void onGoogleLogin()}
                              disabled={authBusy}
                              className="rounded-lg bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-[11px] px-3 py-1.5 cursor-pointer"
                            >
                              Entra amb Google
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleApplyResetPassword()}
                              disabled={submitBusy}
                              className="rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] font-semibold text-[11px] px-3 py-1.5 cursor-pointer"
                            >
                              Envia enllaç fresc de Firebase
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {resetMessage && (
                    <div className="rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--piu-navy)]">
                      {resetMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitBusy}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:opacity-92 transition-opacity disabled:opacity-60 cursor-pointer"
                  >
                    {submitBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    Entra al meu espai
                  </button>
                </form>
              )}

              {mode === 'register' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setLocalError('');
                        if (step > 1) setStep(step - 1);
                        else setMode('welcome');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      {step > 1 ? 'Pas anterior' : 'Tornar'}
                    </button>
                    <span className="text-xs font-mono font-semibold text-[var(--piu-text-muted)] tabular-nums">
                      Pas {step} de 5
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[#55B8A7] transition-all duration-300"
                      style={{ width: `${(step / 5) * 100}%` }}
                    />
                  </div>

                  {step === 1 && (
                    <div className="space-y-3.5">
                      <h2 className="text-xl font-bold text-[var(--piu-navy)]">Dades personals</h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="reg-first" className="block text-xs font-semibold mb-1">
                            Nom
                          </label>
                          <input
                            id="reg-first"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder="El teu nom"
                            className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="reg-last" className="block text-xs font-semibold mb-1">
                            Cognoms
                          </label>
                          <input
                            id="reg-last"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder="Els teus cognoms"
                            className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="reg-email" className="block text-xs font-semibold mb-1">
                          Correu electrònic (qualsevol domini)
                        </label>
                        <input
                          id="reg-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="tu@correu.cat"
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="reg-password" className="block text-xs font-semibold mb-1">
                            Contrasenya PiuApunts (mín. 8 caràcters)
                          </label>
                          <div className="relative">
                            <input
                              id="reg-password"
                              type={showRegPw ? 'text' : 'password'}
                              required
                              autoComplete="new-password"
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="Contrasenya"
                              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 pe-9 text-sm outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPw((s) => !s)}
                              aria-label={showRegPw ? 'Amaga contrasenya' : 'Mostra contrasenya'}
                              className="absolute end-2 top-1/2 -translate-y-1/2 text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer p-1"
                            >
                              {showRegPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label htmlFor="reg-password-confirm" className="block text-xs font-semibold mb-1">
                            Repeteix la contrasenya
                          </label>
                          <input
                            id="reg-password-confirm"
                            type={showRegPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={regPasswordConfirm}
                            onChange={(e) => setRegPasswordConfirm(e.target.value)}
                            placeholder="Confirma contrasenya"
                            className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="reg-year" className="block text-xs font-semibold mb-1">
                          Any de naixement (opcional, minimitzem dades de menors)
                        </label>
                        <input
                          id="reg-year"
                          type="number"
                          min="1995"
                          max="2016"
                          value={birthYear}
                          onChange={(e) => setBirthYear(e.target.value)}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-3.5">
                      <h2 className="text-xl font-bold text-[var(--piu-navy)]">
                        Informació educativa
                      </h2>
                      <div>
                        <label htmlFor="reg-stage" className="block text-xs font-semibold mb-1">
                          Etapa educativa
                        </label>
                        <select
                          id="reg-stage"
                          value={stage}
                          onChange={(e) => {
                            const nextStage = e.target.value;
                            setStage(nextStage);
                            const match = EDUCATION_STAGES.find((s) => s.stage === nextStage);
                            if (match) setCourse(match.courses[0]);
                          }}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        >
                          {EDUCATION_STAGES.map((s) => (
                            <option key={s.stage} value={s.stage}>
                              {s.stage}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-course" className="block text-xs font-semibold mb-1">
                          Curs actual
                        </label>
                        <select
                          id="reg-course"
                          value={course}
                          onChange={(e) => setCourse(e.target.value)}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        >
                          {stageCourses.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-school" className="block text-xs font-semibold mb-1">
                          Centre educatiu
                        </label>
                        <input
                          id="reg-school"
                          list="piu-schools-list"
                          value={school}
                          onChange={(e) => setSchool(e.target.value)}
                          placeholder="Cerca o escriu el teu institut"
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        />
                        <datalist id="piu-schools-list">
                          {SCHOOLS_SUGGESTIONS.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label htmlFor="reg-school-loc" className="block text-xs font-semibold">
                            {t.directSchoolLocation}
                          </label>
                          <button
                            type="button"
                            onClick={handleDetectLocation}
                            disabled={geoBusy}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#55B8A7] hover:underline cursor-pointer disabled:opacity-60"
                          >
                            {geoBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <MapPin className="w-3 h-3" />
                            )}
                            {geoBusy ? t.locating : t.useMyLocation}
                          </button>
                        </div>
                        <input
                          id="reg-school-loc"
                          value={schoolLocation}
                          onChange={(e) => setSchoolLocation(e.target.value)}
                          placeholder={t.directSchoolLocationPlaceholder}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        />
                        {geoNote && (
                          <p className="text-[11px] text-[var(--piu-text-muted)] mt-1">{geoNote}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-3.5">
                      <h2 className="text-xl font-bold text-[var(--piu-navy)]">
                        Ubicació a Catalunya
                      </h2>
                      <div>
                        <label htmlFor="reg-prov" className="block text-xs font-semibold mb-1">
                          Província
                        </label>
                        <select
                          id="reg-prov"
                          value={province}
                          onChange={(e) => {
                            const nextProv = e.target.value;
                            setProvince(nextProv);
                            const nextCom = Object.keys(CATALUNYA_LOCATIONS[nextProv] || {})[0] || '';
                            setComarca(nextCom);
                            setMunicipality(CATALUNYA_LOCATIONS[nextProv]?.[nextCom]?.[0] || '');
                          }}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        >
                          {Object.keys(CATALUNYA_LOCATIONS).map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-comarca" className="block text-xs font-semibold mb-1">
                          Comarca
                        </label>
                        <select
                          id="reg-comarca"
                          value={comarca}
                          onChange={(e) => {
                            const nextCom = e.target.value;
                            setComarca(nextCom);
                            setMunicipality(CATALUNYA_LOCATIONS[province]?.[nextCom]?.[0] || '');
                          }}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        >
                          {comarques.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-muni" className="block text-xs font-semibold mb-1">
                          Municipi
                        </label>
                        <select
                          id="reg-muni"
                          value={municipality}
                          onChange={(e) => setMunicipality(e.target.value)}
                          className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none"
                        >
                          {municipalities.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="space-y-4">
                      <div>
                        <h2 className="text-xl font-bold text-[var(--piu-navy)]">
                          Assignatures i objectiu diari
                        </h2>
                        <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                          Desmarca les optatives que no facis. Després en podràs afegir de pròpies.
                        </p>
                      </div>

                      <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5 space-y-2">
                        <label
                          htmlFor="reg-study-mins"
                          className="flex items-center justify-between text-xs font-bold text-[var(--piu-navy)]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#55B8A7]" />
                            Quants minuts vols estudiar cada dia? (per activar la ratxa)
                          </span>
                          <span className="text-[#0F766E] dark:text-[#55B8A7] tabular-nums">
                            {dailyStudyMinutes} min/dia
                          </span>
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[15, 25, 30, 45, 60].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setDailyStudyMinutes(m)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-bold border cursor-pointer ${
                                dailyStudyMinutes === m
                                  ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)] text-[var(--piu-navy)]'
                                  : 'border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text-muted)]'
                              }`}
                            >
                              {m} min
                            </button>
                          ))}
                          <input
                            id="reg-study-mins"
                            type="number"
                            min={5}
                            max={180}
                            value={dailyStudyMinutes}
                            onChange={(e) => setDailyStudyMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 25)))}
                            aria-label="Minuts personalitzats"
                            className="w-20 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-xs tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto piu-scroll pr-1">
                        {ALL_BASE_SUBJECTS.map((sub) => {
                          const active = selectedSubjects.includes(sub.id);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => toggleSubject(sub.id)}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]'
                                  : 'border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text-muted)]'
                              }`}
                            >
                              <span className="truncate">
                                {sub.name}
                                {sub.isOptional ? ' (Opt.)' : ''}
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 5 && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <MascotAvatar mascotId="none" size={52} roundedClassName="rounded-full" />
                        <div>
                          <h2 className="text-xl font-bold text-[var(--piu-navy)]">Confirma el compte</h2>
                          <p className="text-xs text-[var(--piu-text-muted)]">
                            Comences amb ratxa 0 i sense mascota equipada (desbloqueja-les amb punts!).
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5 text-xs space-y-1">
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Nom:</span>{' '}
                          <strong>{`${firstName} ${lastName}`.trim()}</strong>
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Correu:</span> {email}
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Objectiu ratxa:</span>{' '}
                          <strong>{dailyStudyMinutes} min/dia</strong> · {selectedSubjects.length} assignatures
                        </p>
                      </div>

                      {findPresetSaviAccount(email) ? (
                        <div className="rounded-xl border border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] p-3 text-xs font-semibold text-[var(--piu-navy)] flex items-center gap-2">
                          <MailCheck className="w-4 h-4 text-[#55B8A7] shrink-0" />
                          Compte institucional @savi.cat verificat automàticament.
                        </div>
                      ) : (
                        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                              <MailCheck className="w-4 h-4 text-[#F5C84C]" />
                              Codi de confirmació de PiuApunts
                            </p>
                            <button
                              type="button"
                              onClick={() => void handleSendVerificationCode()}
                              disabled={codeBusy}
                              className="text-[11px] font-bold text-[#55B8A7] hover:underline cursor-pointer disabled:opacity-60"
                            >
                              {emailCodeSent ? 'Reenvia codi' : 'Envia codi'}
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={verificationCodeInput}
                              onChange={(e) => setVerificationCodeInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="Codi de 6 dígits"
                              className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2 text-sm font-mono tracking-[0.25em] outline-none"
                            />
                            {emailCodeVerified ? (
                              <span className="inline-flex items-center gap-1 rounded-xl bg-[var(--piu-teal-soft)] text-[#0F766E] dark:text-[#55B8A7] px-3 py-2 text-xs font-bold">
                                <Check className="w-4 h-4" />
                                Verificat
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleVerifyCode()}
                                disabled={codeBusy || verificationCodeInput.length < 6}
                                className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs px-3.5 py-2.5 disabled:opacity-50 cursor-pointer"
                              >
                                {codeBusy ? '...' : 'Comprova'}
                              </button>
                            )}
                          </div>

                          {emailDeliveryMode === 'email' && (
                            <p className="text-[11px] font-medium text-[#0F766E] dark:text-[#6EE7B7]">
                              Correu enviat per <strong>PiuApunts</strong> amb el teu logotip i codi de 6 dígits. Revisa la safata d&apos;entrada (o spam si encara no tens domini verificat).
                            </p>
                          )}

                          {emailDeliveryMode === 'preview' && emailPreviewHtml && (
                            <details open className="rounded-xl border border-[#2b3547] bg-[#10141b] overflow-hidden">
                              <summary className="px-3 py-2 text-[11px] font-semibold text-[#F5C84C] cursor-pointer select-none">
                                {emailConfigHint === 'missing_resend_key'
                                  ? 'Vista prèvia local (falta configurar RESEND_API_KEY per enviar a Gmail)'
                                  : `Vista prèvia (Resend ha rebutjat l'enviament: ${emailDeliveryError || 'revisa EMAIL_FROM'})`}
                              </summary>
                              <iframe
                                title="Correu de confirmació PiuApunts"
                                sandbox=""
                                srcDoc={emailPreviewHtml}
                                className="w-full h-64 border-0 bg-[#10141b]"
                              />
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={() => void handleNextStep()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:opacity-92 transition-opacity cursor-pointer"
                    >
                      {t.next}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitBusy || codeBusy}
                      onClick={() => void handleCompleteRegistration()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:brightness-95 transition-all disabled:opacity-60 cursor-pointer"
                    >
                      {submitBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                      {t.createMyAccount}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
