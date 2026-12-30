import { useEffect, useState } from 'react';
import {
  Bell,
  LogOut,
  Monitor,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Type,
} from 'lucide-react';
import { DEFAULT_ANDROID_APK_URL } from '../../data/seedData';
import type { AppSettings, ThemeMode } from '../../types/piu';

interface SettingsViewProps {
  settings: AppSettings;
  userEmail: string;
  isCloudUser: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onOpenAndroidModal: () => void;
  onSignOut: () => void;
}

export function SettingsView({
  settings,
  userEmail,
  isCloudUser,
  onUpdateSettings,
  onOpenAndroidModal,
  onSignOut,
}: SettingsViewProps) {
  const [urlDraft, setUrlDraft] = useState(settings.androidDownloadUrl);
  const [urlSaved, setUrlSaved] = useState(false);
  const [urlError, setUrlError] = useState('');

  useEffect(() => {
    setUrlDraft(settings.androidDownloadUrl);
  }, [settings.androidDownloadUrl]);

  const setField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError('');
    const trimmed = urlDraft.trim();
    if (trimmed) {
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
    }
    setField('androidDownloadUrl', trimmed);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl piu-enter">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Configuració</h1>
        <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
          Ajusta el tema visual, l&apos;accessibilitat, les notificacions i l&apos;enllaç de descàrrega d&apos;Android.
        </p>
      </div>

      {/* Appearance */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
          <Sun className="w-4 h-4 text-[#F5C84C]" />
          Aparença
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              { id: 'clar', label: 'Mode clar', desc: 'Fons càlid i lluminós', icon: Sun },
              { id: 'fosc', label: 'Mode fosc', desc: 'Ideal per estudiar al vespre', icon: Moon },
              { id: 'sistema', label: 'Sistema', desc: 'Segueix el teu dispositiu', icon: Monitor },
            ] as Array<{ id: ThemeMode; label: string; desc: string; icon: typeof Sun }>
          ).map((opt) => {
            const Icon = opt.icon;
            const active = settings.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setField('theme', opt.id)}
                className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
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
          Accessibilitat
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--piu-navy)]">Mida del text</p>
            <p className="text-xs text-[var(--piu-text-muted)]">Ajusta la llegibilitat a tota la web</p>
          </div>
          <div className="flex gap-1 rounded-xl bg-[var(--piu-surface-muted)] p-1">
            {(
              [
                { id: 'normal', label: 'Normal' },
                { id: 'gran', label: 'Gran' },
                { id: 'molt-gran', label: 'Molt gran' },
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
            <p className="text-sm font-semibold text-[var(--piu-navy)]">Reducció d&apos;animacions</p>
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
            <p className="text-sm font-semibold text-[var(--piu-navy)]">Contrast reforçat</p>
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
          Notificacions i recordatoris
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
      </section>

      {/* Android App Link */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#55B8A7]" />
            Enllaç de descàrrega de l&apos;app Android (APK)
          </h2>
          <button
            type="button"
            onClick={onOpenAndroidModal}
            className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
          >
            Previsualitza la finestra
          </button>
        </div>
        <p className="text-xs text-[var(--piu-text-muted)]">
          Enllaç oficial de l&apos;APK ja configurat i actiu al mòbil i a l&apos;escriptori. Si mai publiques una nova versió, pots actualitzar-lo aquí mateix.
        </p>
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
            className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm px-5 py-2 cursor-pointer whitespace-nowrap"
          >
            Desa l&apos;enllaç
          </button>
        </form>
        {urlDraft.trim() !== DEFAULT_ANDROID_APK_URL && (
          <button
            type="button"
            onClick={() => {
              setUrlDraft(DEFAULT_ANDROID_APK_URL);
              setField('androidDownloadUrl', DEFAULT_ANDROID_APK_URL);
              setUrlError('');
              setUrlSaved(true);
              setTimeout(() => setUrlSaved(false), 3000);
            }}
            className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
          >
            Restableix l&apos;enllaç oficial de PiuApunts
          </button>
        )}
        {urlError && (
          <p className="text-xs font-semibold text-red-600 dark:text-red-400">{urlError}</p>
        )}
        {urlSaved && (
          <p className="text-xs font-semibold text-[#55B8A7]">Enllaç guardat correctament!</p>
        )}
      </section>

      {/* Privacy & Session */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[var(--piu-navy)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#55B8A7]" />
            Privadesa i sessió
          </h2>
          <p className="text-xs text-[var(--piu-text-muted)]">
            Sessió activa: {userEmail} ·{' '}
            {isCloudUser
              ? 'Sincronitzada amb el teu compte verificat al núvol.'
              : 'Emmagatzemada localment en aquest navegador.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 font-semibold text-sm px-4 py-2.5 hover:bg-red-50 dark:hover:bg-red-950/35 cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Tanca sessió
        </button>
      </section>
    </div>
  );
}
