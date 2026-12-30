import { Download, Smartphone, Laptop, X, CheckCircle2, Clock } from 'lucide-react';
import { MASCOT_ASSETS } from '../data/seedData';
import { getTranslations } from '../i18n/translations';
import type { AppLanguage } from '../types/piu';

interface AndroidDownloadModalProps {
  open: boolean;
  downloadUrl: string;
  language?: AppLanguage;
  onClose: () => void;
  onContinueWeb?: () => void;
  isMobilePrompt?: boolean;
}

function getSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function AndroidDownloadModal({
  open,
  downloadUrl,
  language = 'ca',
  onClose,
  onContinueWeb,
  isMobilePrompt = false,
}: AndroidDownloadModalProps) {
  if (!open) return null;

  const t = getTranslations(language);
  const safeDownloadUrl = getSafeHttpUrl(downloadUrl);
  const hasLiveLink = Boolean(safeDownloadUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 text-[var(--piu-text)] shadow-xl piu-enter relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tanca la finestra de descàrrega"
          className="absolute top-4 end-4 p-2 rounded-lg text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-4 mb-5 pr-8">
          <img
            src={MASCOT_ASSETS.icon}
            alt="Icona oficial de PiuApunts per a Android"
            className="w-16 h-16 rounded-2xl object-cover shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <h2 id="android-modal-title" className="text-lg font-bold leading-snug">
              PiuApunts per a Android
            </h2>
            <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
              {hasLiveLink
                ? 'App mòbil nativa · Descàrrega directa APK'
                : 'App mòbil nativa · En desenvolupament'}
            </p>
          </div>
        </div>

        <p className="text-sm text-[var(--piu-text-muted)] leading-relaxed mb-5">
          {isMobilePrompt
            ? "Hem detectat que entres des d'un dispositiu mòbil. Pots descarregar la versió d'Android per tenir notificacions, ratxa i apunts sempre a mà, o continuar aquí mateix a la versió web."
            : hasLiveLink
              ? "Descarrega l'aplicació d'Android de PiuApunts directament al teu mòbil. Des d'ordinador (Windows, macOS, Linux o Chromebook) sempre tens disponible aquesta versió web completa."
              : "Descarrega l'aplicació d'Android de PiuApunts quan estigui publicat l'enllaç oficial. Des d'ordinador (Windows, macOS, Linux o Chromebook) sempre tens disponible aquesta versió web completa."}
        </p>

        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface-muted)] p-4 mb-5 space-y-2.5 text-sm">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-[#55B8A7] shrink-0" />
            <span>Mòbil Android: notificacions de deures i reptes</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Laptop className="w-4 h-4 text-[#26364A] dark:text-[#F5C84C] shrink-0" />
            <span>Ordinador (qualsevol OS): versió web sincronitzada</span>
          </div>
          <div className="flex items-center gap-2.5">
            {hasLiveLink ? (
              <CheckCircle2 className="w-4 h-4 text-[#55B8A7] shrink-0" />
            ) : (
              <Clock className="w-4 h-4 text-[#D97706] shrink-0" />
            )}
            <span className="text-xs text-[var(--piu-text-muted)]">
              {hasLiveLink
                ? "Fitxer APK oficial preparat per descarregar i instal·lar."
                : "Enllaç de descàrrega APK pendent d'afegir a Configuració."}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {safeDownloadUrl ? (
            <a
              href={safeDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-3 hover:brightness-95 transition-all"
            >
              <Download className="w-4 h-4" />
              {t.downloadAndroid} (APK)
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5C84C]/60 text-[#1E2B3B]/80 font-bold text-sm px-5 py-3 cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              {t.downloadAndroid}
            </button>
          )}
          <button
            type="button"
            onClick={onContinueWeb || onClose}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text)] font-semibold text-sm px-5 py-2.5 hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer"
          >
            {t.continueWeb}
          </button>
          {hasLiveLink && (
            <p className="text-[11px] text-center text-[var(--piu-text-muted)] pt-1">
              Si Android t&apos;ho demana, permet la instal·lació d&apos;aplicacions des del navegador.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
