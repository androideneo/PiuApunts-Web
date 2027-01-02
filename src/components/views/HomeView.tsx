import {
  ArrowRight,
  BellOff,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  Lock,
  Pause,
  Play,
  Sparkles,
  Square,
  Store,
  Trophy,
} from 'lucide-react';
import { WEEKLY_ACTIVITY_SAMPLE } from '../../data/seedData';
import { getTranslations } from '../../i18n/translations';
import type {
  AppLanguage,
  CalendarEventItem,
  ChallengeItem,
  NavSection,
  StudyTask,
  SubjectData,
  UserProfile,
} from '../../types/piu';
import { calculateLevelInfo } from '../../utils/academicLogic';
import { getTodayKey } from '../../utils/gamification';
import { MascotAvatar } from '../MascotAvatar';

interface HomeViewProps {
  profile: UserProfile;
  language?: AppLanguage;
  subjects: SubjectData[];
  tasks: StudyTask[];
  events: CalendarEventItem[];
  challenges: ChallengeItem[];
  studySessionActive?: boolean;
  studyPaused?: boolean;
  studySecondsRemaining?: number;
  studySessionTotalSec?: number;
  dailyAccumulatedSec?: number;
  browserNotificationsEnabled?: boolean;
  onStartStudySession?: () => void;
  onPauseStudySession?: () => void;
  onResumeStudySession?: () => void;
  onStopAndSaveStudySession?: () => void;
  onCancelStudySession?: () => void;
  onEnableBrowserNotifications?: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onSelectSubject: (subjectId: string) => void;
  onStartDailyChallenge: () => void;
  onToggleTaskStatus: (taskId: string) => void;
}

export function HomeView({
  profile,
  language = 'ca',
  subjects,
  tasks,
  events,
  challenges,
  studySessionActive = false,
  studyPaused = false,
  studySecondsRemaining = 0,
  studySessionTotalSec = 0,
  dailyAccumulatedSec = 0,
  browserNotificationsEnabled = false,
  onStartStudySession,
  onPauseStudySession,
  onResumeStudySession,
  onStopAndSaveStudySession,
  onCancelStudySession,
  onEnableBrowserNotifications,
  onNavigate,
  onSelectSubject,
  onStartDailyChallenge,
  onToggleTaskStatus,
}: HomeViewProps) {
  const t = getTranslations(language);
  const firstName = profile.fullName.trim().split(' ')[0] || 'estudiant';
  const levelInfo = calculateLevelInfo(profile.points);
  const todayKey = getTodayKey();
  const studiedToday = (profile.completedStreakDates || []).includes(todayKey) || profile.lastDailyClaimDate === todayKey;
  const targetMinutes = profile.dailyStudyMinutes || 25;

  const formatMmSs = (sec: number) => {
    const safe = Math.max(0, Math.floor(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const pendingTasks = tasks
    .filter((t) => t.status !== 'completada')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  const completedTodayCount = tasks.filter((t) => t.status === 'completada').length;
  const dailyDoneChallenges = challenges.filter(
    (c) => c.period === 'diari' && c.progress >= c.goal,
  ).length;
  const dailyTotalChallenges = challenges.filter((c) => c.period === 'diari').length || 3;
  const dailyGoalPct = studiedToday
    ? 100
    : Math.min(
        95,
        Math.round(((dailyDoneChallenges + Math.min(1, completedTodayCount)) / (dailyTotalChallenges + 1)) * 100),
      );

  const upcomingEvents = [...events]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const maxMinutes = Math.max(...WEEKLY_ACTIVITY_SAMPLE.map((d) => d.minutes), 30);
  const totalWeekMinutes = WEEKLY_ACTIVITY_SAMPLE.reduce((sum, d) => sum + d.minutes, 0);

  const formatDate = (iso: string) => {
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const months = ['gen.', 'feb.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.'];
    const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
    return `${Number(parts[2])} ${months[mIdx]}`;
  };

  const goalTotalSec = Math.max(60, targetMinutes * 60);
  const currentElapsedSec = studySessionActive
    ? Math.max(dailyAccumulatedSec, goalTotalSec - studySecondsRemaining)
    : dailyAccumulatedSec;
  const focusPct =
    studySessionActive && studySessionTotalSec > 0
      ? Math.min(100, Math.round(((studySessionTotalSec - studySecondsRemaining) / studySessionTotalSec) * 100))
      : Math.min(100, Math.round((currentElapsedSec / goalTotalSec) * 100));

  return (
    <div className="space-y-6 piu-enter">
      {/* Greeting & Mascot Hero */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <MascotAvatar
              mascotId={profile.mascotId}
              variant={studiedToday ? 'celebrating' : 'happy'}
              tint={profile.mascotTint}
              blendColor={profile.mascotBlendColor}
              blendStrength={profile.mascotBlendStrength}
              accessory={profile.mascotAccessory}
              size={84}
              floating
              interactiveSound
              alt={`Avatar ${profile.mascotName}`}
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#55B8A7]">
                {profile.course} · {profile.municipality}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--piu-navy)] tracking-tight mt-0.5">
                {t.greetingMorning}, {firstName}!
              </h1>
              <p className="text-sm text-[var(--piu-text-muted)] mt-1">
                {t.slogan}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartDailyChallenge}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-4 py-2.5 hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 shrink-0" />
              {t.dailyChallengeBtn}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('estudi-ia')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#26364A] dark:bg-[var(--piu-surface-muted)] dark:border dark:border-[var(--piu-border)] text-white dark:text-[var(--piu-text)] font-semibold text-sm px-4 py-2.5 hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#F5C84C] shrink-0" />
              {t.openAiBtn}
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-5 border-t border-[var(--piu-border)]">
          <div>
            <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#D97706]" />
              {t.streakLabel}
            </p>
            <p className="text-2xl font-extrabold text-[var(--piu-navy)] tabular-nums mt-0.5">
              {profile.streak} {t.daysUnit}
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#55B8A7]" />
              {t.pointsLabel}
            </p>
            <p className="text-2xl font-extrabold text-[var(--piu-navy)] tabular-nums mt-0.5">
              {profile.points} pts
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--piu-text-muted)]">
              Nivell {levelInfo.level} · {levelInfo.title}
            </p>
            <div className="mt-2 h-2 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
              <div
                className="h-full bg-[#F5C84C] transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-[var(--piu-text-muted)] tabular-nums mt-1">
              {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP cap al nivell {levelInfo.level + 1}
            </p>
          </div>

          <div>
            <p className="text-xs text-[var(--piu-text-muted)]">{t.dailyGoalLabel} ({targetMinutes} min)</p>
            <div className="mt-2 h-2 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
              <div
                className="h-full bg-[#55B8A7] transition-all duration-300"
                style={{ width: `${dailyGoalPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[var(--piu-text-muted)] tabular-nums mt-1">
              {studiedToday ? 'Ratxa activada avui 🔥' : `${dailyGoalPct}% · Falta sessió d'estudi`}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-column Bento */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 columns */}
        <div className="xl:col-span-2 space-y-6">
          {/* Quick access */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { id: 'apunts' as NavSection, label: 'Pujar apunts', icon: FileText, color: 'text-[#2563EB]' },
              { id: 'estudi-ia' as NavSection, label: 'Estudi i Mapes IA', icon: Sparkles, color: 'text-[#D97706]' },
              { id: 'tasques' as NavSection, label: 'Tasques', icon: ClipboardList, color: 'text-[#55B8A7]' },
              { id: 'calendari' as NavSection, label: 'Calendari', icon: Calendar, color: 'text-[#7C3AED]' },
              { id: 'plans' as NavSection, label: 'Botiga', icon: Store, color: 'text-[#EC4899]' },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => onNavigate(action.id)}
                  className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 text-left hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer group"
                >
                  <Icon className={`w-5 h-5 ${action.color} mb-2`} />
                  <p className="text-sm font-semibold text-[var(--piu-navy)] group-hover:underline">
                    {action.label}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Subjects quick grid */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--piu-navy)]">Les teves assignatures</h2>
                <p className="text-xs text-[var(--piu-text-muted)]">
                  Accedeix als temes, resums i tests interactius
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('assignatures')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer whitespace-nowrap"
              >
                Veure totes
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {subjects.slice(0, 6).map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => onSelectSubject(subj.id)}
                  className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-4 text-left hover:bg-[var(--piu-surface-muted)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subj.color }}
                      />
                      <span className="text-sm font-bold text-[var(--piu-navy)] truncate">
                        {subj.name}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-[var(--piu-text-muted)] tabular-nums shrink-0">
                      {subj.progress}%
                    </span>
                  </div>
                  <p className="text-xs text-[var(--piu-text-muted)] mt-1.5 truncate">
                    {subj.topics.length} temes · {subj.topics[0]?.title}
                  </p>
                  <div className="mt-3 h-1.5 rounded-full bg-[var(--piu-border)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${subj.progress}%`, backgroundColor: subj.color }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Pending Tasks */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--piu-navy)]">Tasques pendents</h2>
                <p className="text-xs text-[var(--piu-text-muted)]">
                  Marca les activitats a mesura que les acabis
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tasques')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer whitespace-nowrap"
              >
                Totes les tasques
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-sm text-[var(--piu-text-muted)] py-4">
                No tens cap tasca pendent ara mateix. Bona feina!
              </p>
            ) : (
              <div className="divide-y divide-[var(--piu-border)]">
                {pendingTasks.map((task) => {
                  const subj = subjects.find((s) => s.id === task.subjectId);
                  return (
                    <div key={task.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleTaskStatus(task.id)}
                        aria-label={`Marca "${task.title}" com a completada`}
                        className="mt-0.5 w-5 h-5 rounded-md border border-[var(--piu-border)] hover:border-[#55B8A7] flex items-center justify-center text-transparent hover:text-[#55B8A7] transition-colors cursor-pointer shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--piu-navy)]">
                          {task.title}
                        </p>
                        <p className="text-xs text-[var(--piu-text-muted)] mt-0.5 tabular-nums">
                          {subj?.shortName || 'General'} · Venciment: {formatDate(task.dueDate)} ·{' '}
                          <span
                            className={
                              task.priority === 'alta'
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : task.priority === 'mitjana'
                                  ? 'text-[#D97706] dark:text-[#F5C84C] font-semibold'
                                  : ''
                            }
                          >
                            Prioritat {task.priority}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Side Column */}
        <div className="space-y-6">
          {/* Weekly Activity Chart (pure SVG) */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--piu-navy)]">Activitat setmanal</h2>
                <p className="text-xs text-[var(--piu-text-muted)] tabular-nums">
                  {totalWeekMinutes} minuts acumulats · Dades de mostra
                </p>
              </div>
              <BookOpen className="w-4 h-4 text-[#55B8A7] shrink-0 mt-1" />
            </div>

            <svg
              viewBox="0 0 280 150"
              className="w-full h-40"
              role="img"
              aria-label="Gràfic d'activitat setmanal en minuts d'estudi"
            >
              {[0.25, 0.5, 0.75, 1].map((frac) => (
                <line
                  key={frac}
                  x1="0"
                  x2="280"
                  y1={120 - frac * 86}
                  y2={120 - frac * 86}
                  stroke="currentColor"
                  className="text-[var(--piu-border)]"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              ))}
              {WEEKLY_ACTIVITY_SAMPLE.map((item, idx) => {
                const barW = 24;
                const gap = 16;
                const x = 8 + idx * (barW + gap);
                const h = Math.max(8, Math.round((item.minutes / maxMinutes) * 82));
                const y = 120 - h;
                const isPeak = item.minutes === maxMinutes;
                return (
                  <g key={item.day}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={6}
                      fill={isPeak ? '#F5C84C' : '#55B8A7'}
                      opacity={isPeak ? 1 : 0.88}
                    />
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      className="fill-[var(--piu-navy)] tabular-nums"
                    >
                      {item.minutes}m
                    </text>
                    <text
                      x={x + barW / 2}
                      y="138"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      className="fill-[var(--piu-text-muted)]"
                    >
                      {item.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Focus Study Timer Card */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-yellow-soft)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#92400E] dark:text-[#F5C84C] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {studySessionActive ? "Sessió d'estudi en marxa" : "Temporitzador d'estudi diari"}
              </p>
              <span className="text-[11px] font-bold text-[var(--piu-navy)] tabular-nums">
                {targetMinutes} min/dia
              </span>
            </div>

            {studySessionActive ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[var(--piu-surface)] border border-[var(--piu-border)] p-4 text-center">
                  <p className="text-3xl font-extrabold text-[var(--piu-navy)] font-mono tabular-nums">
                    {formatMmSs(studySecondsRemaining)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#55B8A7] mt-1 tabular-nums">
                    {studyPaused ? 'En pausa · ' : ''}Acumulat avui: {formatMmSs(currentElapsedSec)} / {targetMinutes}:00
                  </p>
                  <div className="mt-2.5 h-2 rounded-full bg-[var(--piu-surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[#55B8A7] transition-all duration-500"
                      style={{ width: `${focusPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--piu-text-muted)] mt-2 flex items-center justify-center gap-1">
                    <Lock className="w-3 h-3 text-[#D97706]" />
                    El temps es guarda encara que aturis la sessió
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {studyPaused ? (
                    <button
                      type="button"
                      onClick={() => onResumeStudySession?.()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs py-2.5 px-3 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Reprèn
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPauseStudySession?.()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-xs py-2.5 px-3 cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pausa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (onStopAndSaveStudySession || onCancelStudySession)?.()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-surface)] text-xs font-semibold text-red-600 dark:text-red-400 px-3 py-2.5 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Atura i desa
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h3 className="text-base font-bold text-[var(--piu-navy)]">
                  {studiedToday
                    ? 'Objectiu d’avui completat 🔥'
                    : dailyAccumulatedSec > 0
                      ? `Continua des de ${formatMmSs(dailyAccumulatedSec)} (${targetMinutes} min)`
                      : `Estudia ${targetMinutes} min per sumar +1 ratxa i +15 pts`}
                </h3>
                {!studiedToday && dailyAccumulatedSec > 0 && (
                  <div className="mt-2 h-2 rounded-full bg-[var(--piu-surface)] overflow-hidden">
                    <div
                      className="h-full bg-[#55B8A7] transition-all duration-300"
                      style={{ width: `${focusPct}%` }}
                    />
                  </div>
                )}
                <p className="text-xs text-[var(--piu-text-muted)] mt-1.5 leading-relaxed">
                  Els minuts d&apos;estudi s&apos;acumulen durant tot el dia i no es perden si pauses o pares la sessió.
                </p>

                {!browserNotificationsEnabled && onEnableBrowserNotifications && (
                  <button
                    type="button"
                    onClick={() => void onEnableBrowserNotifications()}
                    className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#92400E] dark:text-[#F5C84C] hover:underline cursor-pointer"
                  >
                    <BellOff className="w-3.5 h-3.5" />
                    Activa avisos de navegador per rebre notificació en acabar
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onStartStudySession?.()}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] font-bold text-sm py-2.5 px-4 hover:opacity-95 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {studiedToday
                    ? 'Fer una sessió extra'
                    : dailyAccumulatedSec > 0
                      ? `Continua sessió (${formatMmSs(Math.max(0, goalTotalSec - dailyAccumulatedSec))} restants)`
                      : "Comença sessió d'estudi"}
                </button>
              </div>
            )}
          </section>

          {/* Upcoming dates */}
          <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[var(--piu-navy)]">Properes dates</h2>
              <button
                type="button"
                onClick={() => onNavigate('calendari')}
                className="text-xs font-semibold text-[#55B8A7] hover:underline cursor-pointer"
              >
                Calendari
              </button>
            </div>
            <div className="space-y-3">
              {upcomingEvents.map((ev) => {
                const subj = subjects.find((s) => s.id === ev.subjectId);
                return (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--piu-border)] last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--piu-navy)] truncate">
                        {ev.title}
                      </p>
                      <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">
                        {subj?.shortName || 'General'} · {ev.kind}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-[var(--piu-navy)] tabular-nums shrink-0">
                      {formatDate(ev.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
