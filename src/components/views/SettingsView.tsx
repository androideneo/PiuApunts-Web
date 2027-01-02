import { useEffect, useState } from 'react';
import {
  Bell,
  Clock,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_ANDROID_APK_URL } from '../../data/seedData';
import { getTranslations, SUPPORTED_LANGUAGES } from '../../i18n/translations';
import type { AppLanguage, AppSettings, MascotId, ThemeMode } from '../../types/piu';
import { validatePasswordChange } from '../../utils/academicLogic';
import { playMascotSound, playNotificationSound, playUiSound } from '../../utils/soundManager';

interface SettingsViewProps {
  settings: AppSettings;
  userEmail: string;
  dailyStudyMinutes: number;
  isCloudUser: boolean;
  hasCloudSession: boolean;
  hasPasswordProvider: boolean;
  isSaviAccount?: boolean;
  isAdmin: boolean;
  activeMascotId?: MascotId;
  syncBusy?: boolean;
  lastSyncedLabel?: string;
  onSyncNow?: () => Promise<void>;
  onUpdateSettings: (next: AppSettings) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeDailyStudyMinutes: (minutes: number) => void;
  onChangePassword: (params: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; mode?: 'updated' | 'linked'; error?: string }>;
  onSendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  onSaveAdminApkUrl: (url: string) => Promise<void>;
  onOpenAndroidModal: () => void;
  onSignOut: () => void;
}

export function SettingsView({
  settings,
  userEmail,
  dailyStudyMinutes,
  isCloudUser,
  hasCloudSession,
  hasPasswordProvider,
  isSaviAccount = false,
  isAdmin,
  activeMascotId = 'piu',
  syncBusy = false,
  lastSyncedLabel,
  onSyncNow,
  onUpdateSettings,
  onChangeLanguage,
  onChangeDailyStudyMinutes,
  onChangePassword,
  onSendPasswordReset,
  onSaveAdminApkUrl,
  onOpenAndroidModal,
  onSignOut,
}: SettingsViewProps) {
  const t = getTranslations(settings.language);
  const canManagePassword = hasCloudSession || isSaviAccount;
  const effectiveRequireCurrent = hasPasswordProvider || isSaviAccount;
  const [urlDraft, setUrlDraft] = useState(settings.androidDownloadUrl);
  const [urlBusy, setUrlBusy] = useState(false);
  const [urlSaved, setUrlSaved] = useState(false);
  const [urlError, setUrlError] = useState('');

  // Password form state (never persisted in localStorage)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // Browser notification permission state
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );

  useEffect(() => {
    setUrlDraft(settings.androidDownloadUrl);
  }, [settings.androidDownloadUrl]);

  const setField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setUrlError('');
    setUrlSaved(false);
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setUrlError("L'enllaç no pot estar buit.");
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setUrlError("L'enllaç ha de començar per https:// o http://.");
        return;
      }
    } catch {
      setUrlError("Introdueix una URL vàlida per a la descàrrega de l'APK.");
      return;
    }
    setUrlBusy(true);
    try {
      await onSaveAdminApkUrl(trimmed);
      setUrlSaved(true);
      setTimeout(() => setUrlSaved(false), 4000);
    } catch (err) {
      setUrlError(
        err instanceof Error ? err.message : "No s'ha pogut desar l'enllaç al núvol.",
      );
    } finally {
      setUrlBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    const check = validatePasswordChange({
      requireCurrent: effectiveRequireCurrent,
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!check.ok) {
      if (check.error === 'current_required') {
        setPwError('Introdueix la teva contrasenya actual.');
      } else if (check.error === 'too_short') {
        setPwError('La contrasenya nova ha de tenir com a mínim 8 caràcters.');
      } else if (check.error === 'mismatch') {
        setPwError('La nova contrasenya i la confirmació no coincideixen.');
      } else if (check.error === 'same_as_current') {
        setPwError('La nova contrasenya ha de ser diferent de l’actual.');
      }
      return;
    }

    setPwBusy(true);
    try {
      const res = await onChangePassword({ currentPassword, newPassword });
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwSuccess(
          res.mode === 'linked'
            ? 'Contrasenya de PiuApunts creada i vinculada al teu compte!'
            : 'Contrasenya de PiuApunts actualitzada correctament!',
        );
      } else {
        setPwError(res.error || "No s'ha pogut actualitzar la contrasenya.");
      }
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    setPwError('');
    setPwSuccess('');
    setPwBusy(true);
    try {
      const res = await onSendPasswordReset(userEmail);
      if (res.ok) {
        setPwSuccess(`T'hem enviat un correu per restablir la contrasenya a ${userEmail}.`);
      } else {
        setPwError(res.error || "No s'ha pogut enviar el correu de recuperació.");
      }
    } finally {
      setPwBusy(false);
    }
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPerm('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setBrowserPerm(result);
      if (result === 'granted') {
        setField('browserNotifications', true);
      }
    } catch {
      setBrowserPerm('denied');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl piu-enter">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">{t.settingsTitle}</h1>
        <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">{t.settingsSubtitle}</p>
      </div>

      {/* Language selector */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#55B8A7]" />
            {t.languageLabel}
          </h2>
          <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">{t.languageDesc}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = settings.language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onChangeLanguage(lang.code)}
                className={`rounded-xl border px-3.5 py-2.5 text-start transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)] font-bold'
                    : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)] text-[var(--piu-text)] font-medium'
                }`}
              >
                <span className="text-sm truncate">{lang.nativeName}</span>
                <span className="text-[11px] font-mono text-[var(--piu-text-muted)] shrink-0">
                  {lang.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Daily Study Streak Goal */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#55B8A7]" />
              Objectiu diari per activar la ratxa
            </h2>
            <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
              Quan completes el temporitzador diari d&apos;estudi, sumes +1 dia de ratxa i +15 pts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeDailyStudyMinutes(m)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                  dailyStudyMinutes === m
                    ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] border-transparent'
                    : 'border-[var(--piu-border)] text-[var(--piu-navy)]'
                }`}
              >
                {m} min
              </button>
            ))}
            <input
              type="number"
              min={5}
              max={180}
              value={dailyStudyMinutes}
              onChange={(e) =>
                onChangeDailyStudyMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 25)))
              }
              className="w-20 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-2.5 py-1.5 text-xs font-bold text-center tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
          <Sun className="w-4 h-4 text-[#F5C84C]" />
          {t.themeTitle}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              { id: 'clar', label: t.lightMode, desc: t.lightDesc, icon: Sun },
              { id: 'fosc', label: t.darkMode, desc: t.darkDesc, icon: Moon },
              { id: 'sistema', label: t.systemMode, desc: t.systemDesc, icon: Monitor },
            ] as Array<{ id: ThemeMode; label: string; desc: string; icon: typeof Sun }>
          ).map((opt) => {
            const Icon = opt.icon;
            const active = settings.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setField('theme', opt.id)}
                className={`rounded-xl border p-4 text-start transition-colors cursor-pointer ${
                  active
                    ? 'border-[#F5C84C] bg-[var(--piu-yellow-soft)]'
                    : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                }`}
              >
                <Icon className="w-5 h-5 text-[var(--piu-navy)] mb-2" />
                <p className="text-sm font-bold text-[var(--piu-navy)]">{opt.label}</p>
                <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Accessibility */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
          <Type className="w-4 h-4 text-[#55B8A7]" />
          {t.accessibility}
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--piu-navy)]">{t.fontSize}</p>
            <p className="text-xs text-[var(--piu-text-muted)]">Ajusta la llegibilitat a tota la web</p>
          </div>
          <div className="flex gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
            {(
              [
                { id: 'normal', label: t.fontNormal },
                { id: 'gran', label: t.fontLarge },
                { id: 'molt-gran', label: t.fontXLarge },
              ] as const
            ).map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => setField('fontSize', sz.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  settings.fontSize === sz.id
                    ? 'bg-[var(--piu-surface)] text-[var(--piu-navy)] shadow-xs'
                    : 'text-[var(--piu-text-muted)]'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--piu-border)] cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[var(--piu-navy)]">{t.reducedMotion}</p>
            <p className="text-xs text-[var(--piu-text-muted)]">Desactiva els moviments de transició</p>
          </div>
          <input
            type="checkbox"
            checked={settings.reducedMotion}
            onChange={(e) => setField('reducedMotion', e.target.checked)}
            className="w-4 h-4 accent-[#55B8A7]"
          />
        </label>

        <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--piu-border)] cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-[var(--piu-navy)]">{t.highContrast}</p>
            <p className="text-xs text-[var(--piu-text-muted)]">Ressalta més les vores i el text secundari</p>
          </div>
          <input
            type="checkbox"
            checked={settings.highContrast}
            onChange={(e) => setField('highContrast', e.target.checked)}
            className="w-4 h-4 accent-[#55B8A7]"
          />
        </label>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#D97706]" />
          {t.notificationsTitle}
        </h2>
        {(
          [
            { key: 'notifyHomework', label: 'Deures i entregues pròximes' },
            { key: 'notifyExams', label: 'Avisos d’exàmens' },
            { key: 'notifyStreak', label: 'Recordatori per mantenir la ratxa diària' },
            { key: 'notifyChallenges', label: 'Invitacions a reptes amb amics' },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between gap-3 py-1.5 cursor-pointer text-sm"
          >
            <span>{item.label}</span>
            <input
              type="checkbox"
              checked={settings[item.key]}
              onChange={(e) => setField(item.key, e.target.checked)}
              className="w-4 h-4 accent-[#55B8A7]"
            />
          </label>
        ))}

        <label className="flex items-center justify-between gap-3 py-2 border-t border-[var(--piu-border)] cursor-pointer text-sm">
          <div>
            <p className="font-semibold text-[var(--piu-navy)]">
              Avisos quan Estudi IA acabi en segon pla
            </p>
            <p className="text-xs text-[var(--piu-text-muted)]">
              Si surts del xat o de la pestanya, l&apos;IA seguirà treballant i t&apos;avisarà en acabar
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.notifyAiComplete !== false}
            onChange={(e) => setField('notifyAiComplete', e.target.checked)}
            className="w-4 h-4 accent-[#55B8A7]"
          />
        </label>

        {browserPerm !== 'unsupported' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--piu-border)]">
            <div>
              <p className="text-sm font-semibold text-[var(--piu-navy)]">
                Notificacions del navegador
              </p>
              <p className="text-xs text-[var(--piu-text-muted)]">
                {browserPerm === 'granted'
                  ? 'Permís activat: rebràs un avís encara que tinguis una altra pestanya oberta.'
                  : browserPerm === 'denied'
                    ? 'Permís bloquejat al navegador. Pots activar-lo des de la icona del cadenat.'
                    : 'Activa-les per rebre un avís si canvies de pestanya del navegador.'}
              </p>
            </div>
            {browserPerm === 'granted' ? (
              <input
                type="checkbox"
                checked={Boolean(settings.browserNotifications)}
                onChange={(e) => setField('browserNotifications', e.target.checked)}
                aria-label="Activa notificacions del navegador"
                className="w-4 h-4 accent-[#55B8A7] cursor-pointer"
              />
            ) : browserPerm === 'default' ? (
              <button
                type="button"
                onClick={() => void handleEnableBrowserNotifications()}
                className="rounded-xl border border-[#55B8A7] bg-[var(--piu-teal-soft)] px-3.5 py-2 text-xs font-bold text-[var(--piu-navy)] hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                Activar permisos
              </button>
            ) : null}
          </div>
        )}
      </section>

      {/* Sound & Audio */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
              {settings.soundMuted ? (
                <VolumeX className="w-4 h-4 text-[var(--piu-text-muted)]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#55B8A7]" />
              )}
              So i àudio
            </h2>
            <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
              Sons de les mascotes, avisos de notificacions i efectes subtils de la interfície.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setField('soundMuted', !settings.soundMuted)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
              settings.soundMuted
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                : 'border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]'
            }`}
          >
            {settings.soundMuted ? 'Silenciat' : 'Actiu'}
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold text-[var(--piu-text-muted)]">
            <span>Volum general</span>
            <span className="font-mono tabular-nums">
              {Math.round((settings.soundVolume ?? 0.75) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.soundVolume ?? 0.75}
            onChange={(e) => setField('soundVolume', Number(e.target.value))}
            className="w-full accent-[#55B8A7] cursor-pointer"
          />
        </div>

        <div className="space-y-2 pt-2 border-t border-[var(--piu-border)]">
          {(
            [
              { key: 'petSoundsEnabled', label: 'Sons de les mascotes' },
              { key: 'notificationSoundsEnabled', label: 'So de notificacions i missatges' },
              { key: 'uiSoundsEnabled', label: 'Efectes de clics, recompenses i ratxa' },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 py-1 cursor-pointer text-sm"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={settings[item.key] !== false}
                onChange={(e) => setField(item.key, e.target.checked)}
                className="w-4 h-4 accent-[#55B8A7]"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => playMascotSound(activeMascotId === 'none' ? 'piu' : activeMascotId, 'happy')}
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            Prova mascota
          </button>
          <button
            type="button"
            onClick={() => playNotificationSound()}
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            Prova notificació
          </button>
          <button
            type="button"
            onClick={() => playUiSound('streak')}
            className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-bold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            Prova ratxa
          </button>
        </div>
      </section>

      {/* Password Management */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#55B8A7]" />
              Contrasenya de PiuApunts
            </h2>
            <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
              {!canManagePassword
                ? 'Per seguretat, les contrasenyes només es gestionen en comptes sincronitzats (Google, @savi.cat o correu).'
                : effectiveRequireCurrent
                  ? 'Canvia la teva contrasenya d’accés o envia un correu de restabliment.'
                  : 'Actualment entres amb Google. Pots crear una contrasenya de PiuApunts per entrar també amb correu.'}
            </p>
          </div>
          {canManagePassword && (
            <button
              type="button"
              onClick={() => setShowPasswords((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--piu-text-muted)] hover:text-[var(--piu-navy)] cursor-pointer"
            >
              {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showPasswords ? 'Amaga' : 'Mostra'}
            </button>
          )}
        </div>

        {canManagePassword ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {effectiveRequireCurrent && (
              <div>
                <label
                  htmlFor="settings-current-pw"
                  className="block text-xs font-semibold text-[var(--piu-navy)] mb-1"
                >
                  Contrasenya actual
                </label>
                <input
                  id="settings-current-pw"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPwError('');
                  }}
                  placeholder="Introdueix la contrasenya actual"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none focus:border-[#F5C84C]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-new-pw"
                  className="block text-xs font-semibold text-[var(--piu-navy)] mb-1"
                >
                  Nova contrasenya (mín. 8 caràcters)
                </label>
                <input
                  id="settings-new-pw"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPwError('');
                  }}
                  placeholder="Mínim 8 caràcters"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none focus:border-[#F5C84C]"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-confirm-pw"
                  className="block text-xs font-semibold text-[var(--piu-navy)] mb-1"
                >
                  Confirma la nova contrasenya
                </label>
                <input
                  id="settings-confirm-pw"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPwError('');
                  }}
                  placeholder="Repeteix la nova contrasenya"
                  className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2.5 text-sm outline-none focus:border-[#F5C84C]"
                />
              </div>
            </div>

            {pwError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{pwError}</p>
            )}
            {pwSuccess && (
              <p className="text-xs font-semibold text-[#55B8A7]">{pwSuccess}</p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={pwBusy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2.5 cursor-pointer disabled:opacity-60"
              >
                {pwBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                {effectiveRequireCurrent ? 'Canviar contrasenya' : 'Crear contrasenya'}
              </button>

              {hasCloudSession && (
                <button
                  type="button"
                  disabled={pwBusy}
                  onClick={() => void handleSendResetEmail()}
                  title="Envia un enllaç d’un sol ús de Firebase (pot caducar ràpid o anar a correu brossa). Millor canvia-la directament aquí."
                  className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer disabled:opacity-60"
                >
                  Enviar enllaç extern de restabliment
                </button>
              )}
            </div>
            {hasCloudSession && (
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                Consell: canvia la contrasenya directament en aquest formulari. L’enllaç extern de Firebase caduca ràpid i de vegades entra a correu brossa.
              </p>
            )}
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-4 py-3">
            <p className="text-xs text-[var(--piu-text-muted)]">
              Inicia sessió amb un compte sincronitzat de PiuApunts (Google o correu i contrasenya) per crear o canviar la teva contrasenya.
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs px-4 py-2 whitespace-nowrap cursor-pointer shrink-0"
            >
              Anar a l’inici de sessió
            </button>
          </div>
        )}
      </section>

      {/* Android App Link — STRICTLY ONLY VISIBLE TO VERIFIED ADMIN (androneogamer@gmail.com) */}
      {isAdmin && (
        <section className="rounded-2xl border border-[#F5C84C]/60 bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#55B8A7]" />
                {t.adminApkTitle}
              </h2>
              <p className="text-[11px] font-semibold text-[#D97706] dark:text-[#F5C84C] mt-0.5">
                {t.adminApkOnlyBadge}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAndroidModal}
              className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
            >
              {t.previewModal}
            </button>
          </div>
          <p className="text-xs text-[var(--piu-text-muted)]">{t.adminApkDesc}</p>
          <form onSubmit={handleSaveUrl} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                setUrlError('');
              }}
              placeholder={DEFAULT_ANDROID_APK_URL}
              className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={urlBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {urlBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {t.saveLink}
            </button>
          </form>
          {urlDraft.trim() !== DEFAULT_ANDROID_APK_URL && (
            <button
              type="button"
              onClick={async () => {
                setUrlDraft(DEFAULT_ANDROID_APK_URL);
                setUrlError('');
                setUrlBusy(true);
                try {
                  await onSaveAdminApkUrl(DEFAULT_ANDROID_APK_URL);
                  setUrlSaved(true);
                  setTimeout(() => setUrlSaved(false), 4000);
                } catch (err) {
                  setUrlError(
                    err instanceof Error ? err.message : "No s'ha pogut restablir l'enllaç.",
                  );
                } finally {
                  setUrlBusy(false);
                }
              }}
              className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
            >
              {t.resetOfficialLink}
            </button>
          )}
          {urlError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">{urlError}</p>
          )}
          {urlSaved && (
            <p className="text-xs font-semibold text-[#55B8A7]">{t.linkSaved}</p>
          )}
        </section>
      )}

      {/* Privacy & Session */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#55B8A7]" />
            {t.privacyTitle}
          </h2>
          <p className="text-xs text-[var(--piu-text-muted)]">
            {userEmail} · {isCloudUser ? t.cloudSynced : t.localStored}
            {lastSyncedLabel ? ` · ${lastSyncedLabel}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasCloudSession && onSyncNow && (
            <button
              type="button"
              disabled={syncBusy}
              onClick={() => void onSyncNow()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#55B8A7] bg-[var(--piu-teal-soft)] text-[var(--piu-navy)] font-semibold text-sm px-4 py-2.5 hover:opacity-90 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${syncBusy ? 'animate-spin' : ''}`} />
              Sincronitza ara
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 font-semibold text-sm px-4 py-2.5 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </section>
    </div>
  );
}
