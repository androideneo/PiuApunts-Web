import { useState } from 'react';
import {
  Check,
  Coins,
  CreditCard,
  Info,
  Lock,
  Palette,
  Snowflake,
  Sparkles,
  Store,
  Volume2,
  X,
} from 'lucide-react';
import { IMAGE_BLEND_PRESETS, MASCOT_CATALOG, getMascotDef } from '../../data/mascots';
import { FICTIONAL_SPONSORS, SIMULATED_PLANS, type FictionalSponsor } from '../../data/seedData';
import type { MascotAccessory, MascotId, MascotVariant, PlanId, UserProfile } from '../../types/piu';
import {
  COLOR_UNLOCK_COST,
  MAX_STREAK_FREEZES,
  STREAK_FREEZE_COST,
  getEffectiveSpendablePoints,
  getNextFreezeCostCount,
  getPurchasedBlendColors,
  getTodayKey,
  getUnlockedMascots,
} from '../../utils/gamification';
import { playMascotSound, playUiSound } from '../../utils/soundManager';
import { MascotAvatar } from '../MascotAvatar';

export type TiendaTab = 'mascotes' | 'colors' | 'congeladors' | 'plans' | 'patrocinadors';

interface PlansSponsorsViewProps {
  profile: UserProfile;
  currentPlanId: PlanId;
  initialTab?: TiendaTab;
  onSelectPlan: (planId: PlanId) => void;
  onBuyStreakFreeze: () => { ok: boolean; error?: string };
  onUseManualFreeze: () => { ok: boolean; consumed?: number; required?: number; error?: string };
  onUnlockMascot: (mascotId: Exclude<MascotId, 'none'>, cost: number) => boolean;
  onUnlockBlendColor: (hex: string) => { ok: boolean; alreadyOwned: boolean };
  onUpdateMascot: (updates: {
    mascotId?: MascotId;
    mascotName?: string;
    mascotBlendColor?: string;
    mascotBlendStrength?: number;
    mascotAccessory?: MascotAccessory;
  }) => void;
}

const ACCESSORIES: Array<{ id: MascotAccessory; label: string }> = [
  { id: 'cap', label: 'Cap' },
  { id: 'ulleres', label: 'Ulleres' },
  { id: 'corbata', label: 'Corbata' },
  { id: 'gorra', label: 'Gorra' },
  { id: 'brillantor', label: 'Brillantor' },
];

const PREVIEW_MOODS: Array<{ id: MascotVariant; label: string }> = [
  { id: 'static', label: 'Normal' },
  { id: 'happy', label: 'Feliç' },
  { id: 'thinking', label: 'Pensant' },
  { id: 'celebrating', label: 'Celebrant' },
];

export function PlansSponsorsView({
  profile,
  currentPlanId,
  initialTab = 'mascotes',
  onSelectPlan,
  onBuyStreakFreeze,
  onUseManualFreeze,
  onUnlockMascot,
  onUnlockBlendColor,
  onUpdateMascot,
}: PlansSponsorsViewProps) {
  const [tab, setTab] = useState<TiendaTab>(initialTab);
  const [selectedSponsor, setSelectedSponsor] = useState<FictionalSponsor | null>(null);
  const [notice, setNotice] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [previewMood, setPreviewMood] = useState<MascotVariant>('happy');
  const [nameDraft, setNameDraft] = useState(profile.mascotName || '');
  const [colorDraft, setColorDraft] = useState((profile.mascotBlendColor || '#FFFFFF').toUpperCase());

  const spendable = getEffectiveSpendablePoints(profile);
  const unlockedMascots = getUnlockedMascots(profile);
  const ownedColors = getPurchasedBlendColors(profile);
  const ownedFreezes = Math.max(0, Math.floor(profile.streakFreezes || 0));
  const nextFreezeCost = getNextFreezeCostCount(profile);
  const todayKey = getTodayKey();
  const isTodayCompleted = (profile.completedStreakDates || []).includes(todayKey);
  const isTodayFrozen = (profile.frozenStreakDates || []).includes(todayKey);
  const activeMascotDef = getMascotDef(profile.mascotId);

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setNotice({ text, kind });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4200);
  };

  const handlePlanClick = (planId: PlanId, name: string) => {
    playUiSound('click');
    onSelectPlan(planId);
    flash(`Pla simulat actualitzat a «${name}». No s'ha realitzat cap cobrament real.`);
  };

  const handleBuyMascot = (id: Exclude<MascotId, 'none'>, name: string, cost: number) => {
    if (unlockedMascots.includes(id)) {
      playMascotSound(id, 'happy');
      onUpdateMascot({ mascotId: id, mascotName: name });
      setNameDraft(name);
      flash(`${name} equipada!`);
      return;
    }
    const ok = onUnlockMascot(id, cost);
    if (ok) {
      playUiSound('coin');
      playMascotSound(id, 'celebrating');
      setNameDraft(name);
      flash(`Has comprat ${name} per sempre al teu compte!`);
    } else {
      playUiSound('error');
      flash(`Necessites ${cost} pt gastables per comprar ${name}.`, 'err');
    }
  };

  const handleApplyColor = (rawHex: string) => {
    const hex = rawHex.trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(hex)) {
      flash('Introdueix un color HEX vàlid (ex. #7DD3FC).', 'err');
      return;
    }
    const res = onUnlockBlendColor(hex);
    if (res.ok) {
      setColorDraft(hex);
      if (res.alreadyOwned) {
        playUiSound('click');
        flash(`Color ${hex} aplicat a la teva mascota.`);
      } else {
        playUiSound('coin');
        flash(`Color ${hex} desbloquejat per sempre al teu compte!`);
      }
    } else {
      playUiSound('error');
      flash(`Necessites ${COLOR_UNLOCK_COST} pt gastables per desbloquejar un color nou.`, 'err');
    }
  };

  const handleBuyFreeze = () => {
    const res = onBuyStreakFreeze();
    if (res.ok) {
      playUiSound('freeze');
      flash(`Has comprat +1 congelador de ratxa (-${STREAK_FREEZE_COST} pt).`);
    } else if (res.error === 'max_reached') {
      playUiSound('error');
      flash(`Ja tens el màxim de ${MAX_STREAK_FREEZES} congeladors guardats.`, 'err');
    } else {
      playUiSound('error');
      flash(`Necessites ${STREAK_FREEZE_COST} pt gastables per comprar un congelador.`, 'err');
    }
  };

  const handleActivateFreeze = () => {
    const res = onUseManualFreeze();
    if (res.ok) {
      playUiSound('freeze');
      flash(`Ratxa congelada per avui! S'han usat ${res.consumed} congelador(s).`);
    } else if (res.error === 'already_completed') {
      flash("Ja has completat la ratxa d'avui, no cal congelar-la.");
    } else if (res.error === 'already_frozen') {
      flash("La ratxa d'avui ja està congelada.");
    } else {
      playUiSound('error');
      flash(
        `Necessites ${res.required || nextFreezeCost} congelador(s) per congelar el dia d'avui.`,
        'err',
      );
    }
  };

  const tabs: Array<{ id: TiendaTab; label: string; icon: typeof Store }> = [
    { id: 'mascotes', label: 'Mascotes', icon: Sparkles },
    { id: 'colors', label: 'Colors', icon: Palette },
    { id: 'congeladors', label: 'Congeladors', icon: Snowflake },
    { id: 'plans', label: 'Plans', icon: CreditCard },
    { id: 'patrocinadors', label: 'Patrocinadors', icon: Store },
  ];

  return (
    <div className="space-y-6 piu-enter">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MascotAvatar
            mascotId={profile.mascotId}
            variant={previewMood}
            blendColor={profile.mascotBlendColor}
            blendStrength={profile.mascotBlendStrength}
            accessory={profile.mascotAccessory}
            size={64}
            floating
            interactiveSound
          />
          <div>
            <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">Botiga</h1>
            <p className="text-xs sm:text-sm text-[var(--piu-text-muted)] mt-0.5">
              Mascotes permanents, colors, congeladors de ratxa, plans i patrocinadors.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#F5C84C]/60 bg-[var(--piu-yellow-soft)] px-3.5 py-2 text-sm font-extrabold text-[#92400E] dark:text-[#F5C84C] tabular-nums">
            <Coins className="w-4 h-4" />
            {spendable} pt gastables
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-50 dark:bg-sky-950/35 px-3.5 py-2 text-sm font-bold text-sky-700 dark:text-sky-300 tabular-nums">
            <Snowflake className="w-4 h-4" />
            {ownedFreezes}/{MAX_STREAK_FREEZES}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playUiSound('click');
                setTab(item.id);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B]'
                  : 'border border-[var(--piu-border)] bg-[var(--piu-surface)] text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold piu-enter ${
            notice.kind === 'err'
              ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/35 text-red-700 dark:text-red-300'
              : 'border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* TAB: MASCOTES */}
      {tab === 'mascotes' && (
        <div className="space-y-6">
          {/* Active mascot quick customization */}
          <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <MascotAvatar
                mascotId={profile.mascotId}
                variant={previewMood}
                blendColor={profile.mascotBlendColor}
                blendStrength={profile.mascotBlendStrength}
                accessory={profile.mascotAccessory}
                size={88}
                floating
                interactiveSound
              />
              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold text-[#55B8A7]">Mascota equipada</p>
                  <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">
                    {activeMascotDef ? profile.mascotName || activeMascotDef.name : 'Sense mascota'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PREVIEW_MOODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPreviewMood(m.id);
                        playMascotSound(profile.mascotId, m.id);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                        previewMood === m.id
                          ? 'bg-[#55B8A7] text-white border-transparent'
                          : 'border-[var(--piu-border)] text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  {activeMascotDef && (
                    <button
                      type="button"
                      onClick={() => playMascotSound(activeMascotDef.id, previewMood)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--piu-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#55B8A7]" />
                      Escolta
                    </button>
                  )}
                </div>
              </div>
            </div>

            {activeMascotDef && (
              <div className="w-full md:w-auto flex flex-col gap-2.5 min-w-[260px]">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={28}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Nom de la mascota"
                    className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-1.5 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = nameDraft.trim() || activeMascotDef.name;
                      onUpdateMascot({ mascotName: clean });
                      playUiSound('success');
                      flash(`Nom desat: ${clean}`);
                    }}
                    className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-3 py-1.5 cursor-pointer"
                  >
                    Desa
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ACCESSORIES.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        onUpdateMascot({ mascotAccessory: acc.id });
                        playUiSound('click');
                      }}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                        profile.mascotAccessory === acc.id
                          ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] border-transparent'
                          : 'border-[var(--piu-border)] text-[var(--piu-text-muted)]'
                      }`}
                    >
                      {acc.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setTab('colors')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#55B8A7] bg-[var(--piu-teal-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--piu-navy)] cursor-pointer"
                  >
                    <Palette className="w-3 h-3" />
                    Canviar color
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mascot Catalog */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {MASCOT_CATALOG.map((m) => {
              const owned = unlockedMascots.includes(m.id);
              const equipped = profile.mascotId === m.id;
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    equipped
                      ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/35'
                      : 'border-[var(--piu-border)] bg-[var(--piu-surface)]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <MascotAvatar
                        mascotId={m.id}
                        variant={previewMood}
                        blendColor={equipped ? profile.mascotBlendColor : '#FFFFFF'}
                        blendStrength={equipped ? profile.mascotBlendStrength : 85}
                        size={76}
                        interactiveSound
                      />
                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg tabular-nums ${
                            owned
                              ? 'bg-[#55B8A7]/15 text-[#0F766E] dark:text-[#5EEAD4]'
                              : 'bg-[var(--piu-yellow-soft)] text-[#92400E] dark:text-[#F5C84C]'
                          }`}
                        >
                          {owned ? 'En propietat' : `${m.cost} pt`}
                        </span>
                        <button
                          type="button"
                          onClick={() => playMascotSound(m.id, previewMood)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--piu-border)] px-2 py-1 text-[10px] font-semibold text-[var(--piu-navy)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3 text-[#55B8A7]" />
                          So
                        </button>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[var(--piu-navy)]">{m.name}</h3>
                      <p className="text-xs font-semibold text-[#55B8A7]">{m.specialty}</p>
                      <p className="text-xs text-[var(--piu-text-muted)] mt-1.5 leading-relaxed">
                        {m.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={equipped}
                      onClick={() => handleBuyMascot(m.id, m.name, m.cost)}
                      className={`flex-1 rounded-xl py-2.5 px-3 text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                        equipped
                          ? 'bg-[#55B8A7] text-white'
                          : owned
                            ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] hover:opacity-95'
                            : spendable >= m.cost
                              ? 'bg-[#F5C84C] text-[#1E2B3B] hover:brightness-95'
                              : 'bg-[var(--piu-surface-muted)] text-[var(--piu-text-muted)]'
                      }`}
                    >
                      {equipped
                        ? 'Equipada'
                        : owned
                          ? 'Equipar'
                          : `Comprar (${m.cost} pt)`}
                    </button>
                    {equipped && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateMascot({ mascotId: 'none' });
                          flash('Mascota desequipada. Continua sent teva per sempre!');
                        }}
                        className="rounded-xl border border-[var(--piu-border)] px-3 py-2 text-xs font-semibold text-[var(--piu-text-muted)] hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                      >
                        Treure
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[var(--piu-text-muted)]">
            Totes les mascotes que compres queden vinculades per sempre al teu compte (sincronitzades entre web i app Android).
          </p>
        </div>
      )}

      {/* TAB: COLORS */}
      {tab === 'colors' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-2 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 flex flex-col items-center justify-center gap-4 text-center">
            <MascotAvatar
              mascotId={profile.mascotId === 'none' ? 'piu' : profile.mascotId}
              variant="static"
              blendColor={colorDraft}
              blendStrength={profile.mascotBlendStrength ?? 85}
              accessory={profile.mascotAccessory}
              size={148}
              floating
              interactiveSound
            />
            <div>
              <p className="text-xs font-semibold text-[#55B8A7]">Previsualització de color</p>
              <p className="text-sm font-mono font-bold text-[var(--piu-navy)] mt-0.5">{colorDraft}</p>
            </div>
            <div className="w-full max-w-xs space-y-1.5 text-start">
              <div className="flex justify-between text-xs font-semibold">
                <span>Intensitat del tint</span>
                <span className="tabular-nums">{profile.mascotBlendStrength ?? 85}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={profile.mascotBlendStrength ?? 85}
                onChange={(e) => onUpdateMascot({ mascotBlendStrength: Number(e.target.value) })}
                className="w-full accent-[#55B8A7]"
              />
            </div>
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--piu-navy)]">Estudi de colors</h2>
              <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                El color Original (#FFFFFF) és gratuït. Cada color nou costa {COLOR_UNLOCK_COST} pt i queda guardat per sempre al teu compte per a totes les teves mascotes.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {IMAGE_BLEND_PRESETS.map((preset) => {
                const owned = ownedColors.includes(preset.hex.toUpperCase());
                const active = (profile.mascotBlendColor || '#FFFFFF').toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyColor(preset.hex)}
                    className={`rounded-xl border p-3 text-start transition-colors cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]'
                        : 'border-[var(--piu-border)] hover:bg-[var(--piu-surface-muted)]'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[var(--piu-navy)] truncate">
                        {preset.label}
                      </span>
                      <span className="block text-[10px] font-semibold text-[var(--piu-text-muted)]">
                        {owned ? 'Propietat' : `${COLOR_UNLOCK_COST} pt`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[var(--piu-border)] space-y-3">
              <p className="text-xs font-bold text-[var(--piu-navy)]">Color personalitzat (HEX)</p>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="color"
                  value={/^#[0-9A-F]{6}$/.test(colorDraft) ? colorDraft : '#7DD3FC'}
                  onChange={(e) => setColorDraft(e.target.value.toUpperCase())}
                  className="w-11 h-10 rounded-xl border border-[var(--piu-border)] cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={colorDraft}
                  maxLength={7}
                  onChange={(e) => setColorDraft(e.target.value.toUpperCase())}
                  placeholder="#7DD3FC"
                  className="w-32 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-xs font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleApplyColor(colorDraft)}
                  className="rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] text-xs font-bold px-4 py-2.5 cursor-pointer"
                >
                  {ownedColors.includes(colorDraft)
                    ? 'Aplicar color'
                    : `Desbloquejar (${COLOR_UNLOCK_COST} pt)`}
                </button>
              </div>
              {ownedColors.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-[var(--piu-text-muted)] me-1">
                    Els teus colors:
                  </span>
                  {ownedColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() => handleApplyColor(hex)}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        (profile.mascotBlendColor || '#FFFFFF').toUpperCase() === hex
                          ? 'ring-2 ring-[#55B8A7] border-white'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CONGELADORS */}
      {tab === 'congeladors' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[var(--piu-navy)] flex items-center gap-2">
                  <Snowflake className="w-5 h-5 text-sky-500" />
                  Congeladors de ratxa
                </h2>
                <p className="text-xs text-[var(--piu-text-muted)] mt-1 leading-relaxed">
                  Protegeixen la teva ratxa els dies que no puguis estudiar. Cada congelador val{' '}
                  <strong>{STREAK_FREEZE_COST} pt</strong>.
                </p>
              </div>
              <span className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-300/50 px-3 py-1.5 text-sm font-extrabold text-sky-700 dark:text-sky-300 tabular-nums shrink-0">
                {ownedFreezes} / {MAX_STREAK_FREEZES}
              </span>
            </div>

            <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 space-y-2 text-xs">
              <p className="font-bold text-[var(--piu-navy)]">Cost progressiu per dia congelat</p>
              <p className="text-[var(--piu-text-muted)]">
                El 1r dia que congeles necessites 1 congelador, el 2n dia en necessites 2, el 3r dia 3, i així successivament.
              </p>
              <div className="grid grid-cols-4 gap-2 pt-2">
                {[1, 2, 3, 4].map((dayNum) => {
                  const isNext = dayNum === nextFreezeCost;
                  const alreadyUsed = dayNum < nextFreezeCost;
                  return (
                    <div
                      key={dayNum}
                      className={`rounded-lg border p-2 text-center ${
                        isNext
                          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 font-bold text-sky-700 dark:text-sky-300'
                          : alreadyUsed
                            ? 'border-[#55B8A7]/40 bg-[var(--piu-teal-soft)]/50 text-[var(--piu-text-muted)]'
                            : 'border-[var(--piu-border)] text-[var(--piu-text-muted)]'
                      }`}
                    >
                      <span className="block text-[10px]">Dia {dayNum}</span>
                      <span className="block text-sm font-extrabold tabular-nums">
                        {dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={ownedFreezes >= MAX_STREAK_FREEZES}
                onClick={handleBuyFreeze}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm py-3 px-4 cursor-pointer disabled:opacity-50"
              >
                <Snowflake className="w-4 h-4" />
                Comprar (+1) · {STREAK_FREEZE_COST} pt
              </button>
              <button
                type="button"
                disabled={isTodayCompleted || isTodayFrozen || ownedFreezes < nextFreezeCost}
                onClick={handleActivateFreeze}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold text-sm py-3 px-4 cursor-pointer disabled:opacity-50"
              >
                {isTodayCompleted
                  ? 'Ratxa d’avui feta'
                  : isTodayFrozen
                    ? 'Avui ja congelat'
                    : `Congelar avui (${nextFreezeCost})`}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[var(--piu-navy)]">Estat actual de la teva ratxa</h3>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                <p className="text-[11px] font-semibold text-[var(--piu-text-muted)]">Dies congelats usats</p>
                <p className="text-2xl font-extrabold text-[var(--piu-navy)] tabular-nums mt-1">
                  {profile.streakFreezeDaysUsed || 0}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4">
                <p className="text-[11px] font-semibold text-[var(--piu-text-muted)]">Proper dia costarà</p>
                <p className="text-2xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums mt-1">
                  {nextFreezeCost}
                </p>
                <p className="text-[10px] text-[var(--piu-text-muted)]">
                  ({nextFreezeCost * STREAK_FREEZE_COST} pt equiv.)
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-[var(--piu-yellow-soft)] border border-[#F5C84C]/50 p-3.5 text-xs text-[var(--piu-navy)] leading-relaxed">
              Si completes l&apos;objectiu diari d&apos;estudi, no gastes cap congelador. I els minuts d&apos;estudi ara <strong>s&apos;acumulen</strong> durant tot el dia encara que facis pauses!
            </div>
            {ownedFreezes < nextFreezeCost && !isTodayCompleted && !isTodayFrozen && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Necessites {nextFreezeCost - ownedFreezes} congelador(s) més per protegir el proper dia.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB: PLANS */}
      {tab === 'plans' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[var(--piu-navy)]">Plans i subscripcions</h2>
              <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
                Simulació del model freemium proposat per al projecte inJUè. Sense targetes ni pagaments reals.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#92400E] dark:text-[#F5C84C] bg-[var(--piu-yellow-soft)] rounded-lg px-3 py-1.5 self-start sm:self-auto">
              Preus orientatius de simulació
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {SIMULATED_PLANS.map((plan) => {
              const active = plan.id === currentPlanId;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 ${
                    active
                      ? 'border-[#55B8A7] bg-[var(--piu-teal-soft)]/50'
                      : plan.highlighted
                        ? 'border-[#F5C84C] bg-[var(--piu-surface)]'
                        : 'border-[var(--piu-border)] bg-[var(--piu-surface)]'
                  }`}
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-[var(--piu-text-muted)]">
                        {plan.audience}
                        {plan.highlighted ? ' · Recomanat' : ''}
                      </p>
                      <h3 className="text-xl font-extrabold text-[var(--piu-navy)] mt-0.5">
                        {plan.name}
                      </h3>
                      <p className="text-xs text-[var(--piu-text-muted)]">{plan.tagline}</p>
                    </div>
                    <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                      {plan.demoPrice}
                    </p>
                    <ul className="space-y-2 text-xs text-[var(--piu-text)]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#55B8A7] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={active}
                    onClick={() => handlePlanClick(plan.id, plan.name)}
                    className={`w-full rounded-xl py-2.5 px-4 text-sm font-bold transition-all cursor-pointer disabled:cursor-default ${
                      active
                        ? 'bg-[#55B8A7] text-white'
                        : 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] hover:opacity-95'
                    }`}
                  >
                    {active ? 'Pla actiu (simulació)' : `Provar ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: PATROCINADORS */}
      {tab === 'patrocinadors' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-[var(--piu-navy)]">
              Patrocinadors educatius ({FICTIONAL_SPONSORS.length})
            </h2>
            <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
              Marques completament fictícies que il·lustren patrocinis educatius no intrusius dins la botiga.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FICTIONAL_SPONSORS.map((sp) => (
              <div
                key={sp.id}
                className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: sp.accent }}
                    />
                    <span className="text-[11px] font-semibold text-[var(--piu-text-muted)]">
                      Patrocinador fictici
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--piu-navy)] mt-3">{sp.name}</h3>
                  <p className="text-xs text-[#55B8A7] font-medium">{sp.category}</p>
                  <p className="text-xs text-[var(--piu-text-muted)] mt-2 leading-relaxed">
                    {sp.tagline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSponsor(sp)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--piu-border)] py-2 text-xs font-semibold hover:bg-[var(--piu-surface-muted)] cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                  Veure detall
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedSponsor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={selectedSponsor.name}
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-6 space-y-4 shadow-xl piu-enter">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[var(--piu-navy)]">{selectedSponsor.name}</h3>
              <button
                type="button"
                onClick={() => setSelectedSponsor(null)}
                className="p-2 rounded-lg hover:bg-[var(--piu-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-semibold text-[#55B8A7]">{selectedSponsor.category}</p>
            <p className="text-sm text-[var(--piu-text)] leading-relaxed">
              {selectedSponsor.tagline}
            </p>
            <p className="text-xs rounded-xl bg-[var(--piu-yellow-soft)] p-3 text-[var(--piu-navy)]">
              {selectedSponsor.offer} Cap acord comercial real existeix amb aquesta marca inventada.
            </p>
            <button
              type="button"
              onClick={() => setSelectedSponsor(null)}
              className="w-full rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm py-2.5 cursor-pointer"
            >
              Entesos
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
