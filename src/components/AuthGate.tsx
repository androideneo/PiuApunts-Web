import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  LogIn,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { CATALUNYA_LOCATIONS, EDUCATION_STAGES, SCHOOLS_SUGGESTIONS } from '../data/catalunya';
import { MASCOT_ASSETS, SUBJECTS_DATA } from '../data/seedData';
import type { UserProfile } from '../types/piu';
import { validateEmailFormat } from '../utils/academicLogic';
import { MascotAvatar } from './MascotAvatar';

interface AuthGateProps {
  onGoogleLogin: () => Promise<void>;
  onRegisterLocal: (profile: UserProfile) => void;
  onLoginLocal: (email: string) => boolean;
  onEnterDemo: () => void;
  onOpenAndroidModal: () => void;
  authBusy: boolean;
  authError: string;
}

export function AuthGate({
  onGoogleLogin,
  onRegisterLocal,
  onLoginLocal,
  onEnterDemo,
  onOpenAndroidModal,
  authBusy,
  authError,
}: AuthGateProps) {
  const [mode, setMode] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [step, setStep] = useState(1);
  const [localError, setLocalError] = useState('');

  // Login state
  const [loginEmail, setLoginEmail] = useState('');

  // Multi-step registration state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [birthYear, setBirthYear] = useState('2010');
  const [stage, setStage] = useState('ESO');
  const [course, setCourse] = useState("4t d'ESO");
  const [school, setSchool] = useState('Institut Salvador Vilaseca (Reus)');
  const [province, setProvince] = useState('Tarragona');
  const [comarca, setComarca] = useState('Baix Camp');
  const [municipality, setMunicipality] = useState('Reus');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([
    'matematiques',
    'catala',
    'castella',
    'angles',
    'socials',
    'biologia',
  ]);

  const comarques = Object.keys(CATALUNYA_LOCATIONS[province] || {});
  const municipalities = CATALUNYA_LOCATIONS[province]?.[comarca] || [];
  const stageCourses =
    EDUCATION_STAGES.find((s) => s.stage === stage)?.courses || EDUCATION_STAGES[0].courses;

  const toggleSubject = (id: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!validateEmailFormat(loginEmail)) {
      setLocalError('Introdueix un correu electrònic vàlid.');
      return;
    }
    const found = onLoginLocal(loginEmail.trim().toLowerCase());
    if (!found) {
      setLocalError(
        "No hem trobat cap perfil local amb aquest correu. Pots registrar-lo en 1 minut o entrar amb Google.",
      );
    }
  };

  const handleNextStep = () => {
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
    }
    if (step === 2 && !school.trim()) {
      setLocalError('Indica o tria el teu centre educatiu.');
      return;
    }
    if (step === 4 && selectedSubjects.length === 0) {
      setLocalError('Selecciona com a mínim una assignatura.');
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  };

  const handleCompleteRegistration = () => {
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
      birthYear,
      subjects: selectedSubjects,
      streak: 1,
      points: 50,
      planId: 'closca',
      mascotName: 'Piu',
      mascotAccessory: 'cap',
      mascotTint: 'groc',
      isDemoData: false,
    };
    onRegisterLocal(newProfile);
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
        <button
          type="button"
          onClick={onOpenAndroidModal}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--piu-text)] hover:bg-[var(--piu-surface-muted)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-[#55B8A7]" />
          <span className="hidden sm:inline">App Android</span>
          <span className="sm:hidden">APK</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 pb-12 pt-4 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left hero column */}
          <div className="lg:col-span-6 space-y-6 piu-enter">
            <p className="text-xs font-semibold text-[#55B8A7] tracking-wide">
              Secundària a Catalunya · Institut Salvador Vilaseca, Reus
            </p>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-[var(--piu-navy)] leading-[1.12]">
              Menys estudi d'última hora, més aprenentatge cada dia.
            </h1>
            <p className="text-base text-[var(--piu-text-muted)] leading-relaxed max-w-xl">
              Organitza les assignatures, els apunts i les tasques en un sol lloc. Transforma els
              teus documents en resums, esquemes i tests interactius, i mantén la constància amb
              reptes diaris.
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-sm text-[var(--piu-text-muted)]">
              <div className="flex items-center gap-3">
                <MascotAvatar variant="happy" size={76} floating alt="Pollet feliç de PiuApunts" />
                <div className="space-y-1">
                  <p className="font-bold text-[var(--piu-navy)]">Estudia, avança i guanya en un piu!</p>
                  <p className="text-xs">Web per a qualsevol ordinador · App mòbil Android</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[var(--piu-border)] max-w-lg">
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">8</p>
                <p className="text-xs text-[var(--piu-text-muted)]">Assignatures ESO</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">100%</p>
                <p className="text-xs text-[var(--piu-text-muted)]">En català</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[var(--piu-navy)] tabular-nums">17/17</p>
                <p className="text-xs text-[var(--piu-text-muted)]">Valoren 4–5/5*</p>
              </div>
            </div>
            <p className="text-[11px] text-[var(--piu-text-muted)]">
              *Dades reals de l’enquesta estudiantil del projecte inJUè (desembre 2026).
            </p>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-6 w-full max-w-lg lg:ml-auto">
            <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 sm:p-8 shadow-sm piu-enter">
              {(authError || localError) && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-200"
                >
                  {localError || authError}
                </div>
              )}

              {mode === 'welcome' && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-bold text-[var(--piu-navy)]">
                      Benvingut/da a PiuApunts
                    </h2>
                    <p className="text-sm text-[var(--piu-text-muted)] mt-1">
                      Tria com vols accedir al teu espai d’estudi.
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
                      {authBusy ? 'Connectant...' : 'Inicia la sessió amb Google'}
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
                      Crea un compte nou amb correu
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setLocalError('');
                        setMode('login');
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text)] font-semibold text-sm px-5 py-3 hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer"
                    >
                      Ja tinc un perfil creat (correu)
                    </button>
                  </div>

                  <div className="pt-4 border-t border-[var(--piu-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={onEnterDemo}
                      className="text-xs font-semibold text-[#55B8A7] hover:underline text-left cursor-pointer"
                    >
                      Obre el perfil de mostra (Reinaldo · 4t d'ESO) →
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAndroidModal}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Descarrega APK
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
                      Introdueix el correu amb què vas crear el teu perfil local. Per a sincronització al núvol usa Google.
                    </p>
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

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:opacity-92 transition-opacity cursor-pointer"
                  >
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
                    <div className="space-y-3.5">
                      <h2 className="text-xl font-bold text-[var(--piu-navy)]">
                        Les teves assignatures
                      </h2>
                      <p className="text-xs text-[var(--piu-text-muted)]">
                        Podràs afegir o treure matèries quan vulguis des del perfil.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {SUBJECTS_DATA.map((sub) => {
                          const active = selectedSubjects.includes(sub.id);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => toggleSubject(sub.id)}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]'
                                  : 'border-[var(--piu-border)] bg-[var(--piu-canvas)] text-[var(--piu-text-muted)]'
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#55B8A7] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {step === 5 && (
                    <div className="space-y-3.5">
                      <div className="flex items-center gap-3">
                        <MascotAvatar variant="celebrating" size={56} />
                        <div>
                          <h2 className="text-xl font-bold text-[var(--piu-navy)]">Tot a punt!</h2>
                          <p className="text-xs text-[var(--piu-text-muted)]">
                            Revisa les teves dades abans de crear el compte.
                          </p>
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 text-sm space-y-1.5">
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Nom:</span>{' '}
                          <strong>{`${firstName} ${lastName}`.trim()}</strong>
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Correu:</span> {email}
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Estudis:</span> {course} ·{' '}
                          {school}
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Ubicació:</span>{' '}
                          {municipality}, {comarca} ({province})
                        </p>
                        <p>
                          <span className="text-[var(--piu-text-muted)]">Assignatures:</span>{' '}
                          {selectedSubjects.length} seleccionades
                        </p>
                      </div>
                    </div>
                  )}

                  {step < 5 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:opacity-92 transition-opacity cursor-pointer"
                    >
                      Següent
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCompleteRegistration}
                      className="w-full rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:brightness-95 transition-all cursor-pointer"
                    >
                      Crear el meu compte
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
