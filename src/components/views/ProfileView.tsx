import { useState } from 'react';
import { Award, CheckCircle2, Clock, Flame, Save, School, Trophy } from 'lucide-react';
import { CATALUNYA_LOCATIONS, EDUCATION_STAGES } from '../../data/catalunya';
import { INJUÈ_TEAM, MASCOT_ASSETS, SURVEY_REAL_RESULTS } from '../../data/seedData';
import { getTranslations } from '../../i18n/translations';
import type { AppLanguage, SubjectData, UserProfile } from '../../types/piu';
import { calculateLevelInfo } from '../../utils/academicLogic';
import { MascotAvatar } from '../MascotAvatar';

interface ProfileViewProps {
  profile: UserProfile;
  language?: AppLanguage;
  subjects: SubjectData[];
  notesCount: number;
  completedTasksCount: number;
  onUpdateProfile: (next: UserProfile) => void;
}

export function ProfileView({
  profile,
  language = 'ca',
  subjects,
  notesCount,
  completedTasksCount,
  onUpdateProfile,
}: ProfileViewProps) {
  const t = getTranslations(language);
  const [fullName, setFullName] = useState(profile.fullName);
  const [stage, setStage] = useState(profile.stage);
  const [course, setCourse] = useState(profile.course);
  const [school, setSchool] = useState(profile.school);
  const [schoolLocation, setSchoolLocation] = useState(profile.schoolLocation || '');
  const [province, setProvince] = useState(profile.province);
  const [comarca, setComarca] = useState(profile.comarca);
  const [municipality, setMunicipality] = useState(profile.municipality);
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(profile.dailyStudyMinutes || 25);
  const [savedMsg, setSavedMsg] = useState('');

  const comarques = Object.keys(CATALUNYA_LOCATIONS[province] || {});
  const municipalities = CATALUNYA_LOCATIONS[province]?.[comarca] || [];
  const stageCourses =
    EDUCATION_STAGES.find((s) => s.stage === stage)?.courses || EDUCATION_STAGES[0].courses;
  const levelInfo = calculateLevelInfo(profile.points);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ...profile,
      fullName: fullName.trim() || profile.fullName,
      stage,
      course,
      school: school.trim() || profile.school,
      province,
      comarca,
      municipality,
      dailyStudyMinutes: Math.max(5, Math.min(180, dailyStudyMinutes)),
      schoolLocation: schoolLocation.trim() || `${municipality}, ${comarca} (${province})`,
      isDemoData: false,
    });
    setSavedMsg('Perfil actualitzat.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const maxToolCount = Math.max(...SURVEY_REAL_RESULTS.aiToolsUsage.map((t) => t.count), 1);

  return (
    <div className="space-y-6 piu-enter">
      {/* Header card */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <MascotAvatar
          mascotId={profile.mascotId}
          variant="static"
          useProfilePhoto
          roundedClassName="rounded-full"
          tint={profile.mascotTint}
          blendColor={profile.mascotBlendColor}
          blendStrength={profile.mascotBlendStrength}
          accessory={profile.mascotAccessory}
          size={88}
          floating
          interactiveSound
        />
        <div className="flex-1 text-center sm:text-left min-w-0">
          <p className="text-xs font-semibold text-[#55B8A7]">
            {profile.isDemoData ? 'Perfil de mostra editable' : 'Perfil personal'} · {profile.email}
          </p>
          <h1 className="text-2xl font-extrabold text-[var(--piu-navy)] mt-0.5">
            {profile.fullName}
          </h1>
          <p className="text-sm text-[var(--piu-text-muted)] mt-1 flex flex-wrap items-center justify-center sm:justify-start gap-x-2">
            <School className="w-4 h-4 shrink-0" />
            <span>{profile.school}</span>
            <span>·</span>
            <span>{profile.schoolLocation || `${profile.municipality} (${profile.comarca})`}</span>
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-[var(--piu-border)] text-left">
            <div>
              <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                Ratxa
              </p>
              <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                {profile.streak} d
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-[#55B8A7]" />
                Punts
              </p>
              <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                {profile.points}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-[#F5C84C]" />
                Nivell
              </p>
              <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                {levelInfo.level}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#55B8A7]" />
                Apunts / Tasques
              </p>
              <p className="text-lg font-extrabold text-[var(--piu-navy)] tabular-nums">
                {notesCount} / {completedTasksCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Edit Form */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--piu-navy)]">Dades acadèmiques i ubicació</h2>
          {savedMsg && (
            <span className="text-xs font-semibold text-[#55B8A7]">{savedMsg}</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Nom complet
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Centre educatiu
            </label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Etapa
            </label>
            <select
              value={stage}
              onChange={(e) => {
                const next = e.target.value;
                setStage(next);
                const firstCourse = EDUCATION_STAGES.find((s) => s.stage === next)?.courses[0];
                if (firstCourse) setCourse(firstCourse);
              }}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            >
              {EDUCATION_STAGES.map((s) => (
                <option key={s.stage} value={s.stage}>
                  {s.stage}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Curs
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            >
              {stageCourses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Província
            </label>
            <select
              value={province}
              onChange={(e) => {
                const nextProv = e.target.value;
                setProvince(nextProv);
                const firstCom = Object.keys(CATALUNYA_LOCATIONS[nextProv] || {})[0] || '';
                setComarca(firstCom);
                setMunicipality(CATALUNYA_LOCATIONS[nextProv]?.[firstCom]?.[0] || '');
              }}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            >
              {Object.keys(CATALUNYA_LOCATIONS).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Comarca
            </label>
            <select
              value={comarca}
              onChange={(e) => {
                const nextCom = e.target.value;
                setComarca(nextCom);
                setMunicipality(CATALUNYA_LOCATIONS[province]?.[nextCom]?.[0] || '');
              }}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            >
              {comarques.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              Municipi
            </label>
            <select
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            >
              {municipalities.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-semibold text-[var(--piu-text-muted)] block mb-1">
              {t.directSchoolLocation}
            </label>
            <input
              type="text"
              value={schoolLocation}
              onChange={(e) => setSchoolLocation(e.target.value)}
              placeholder={t.directSchoolLocationPlaceholder}
              className="w-full rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[var(--piu-navy)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#55B8A7]" />
                Objectiu diari d&apos;estudi per activar la ratxa
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)] mt-0.5">
                Tria quants minuts vols dedicar cada dia al temporitzador d&apos;estudi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {[15, 25, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDailyStudyMinutes(mins)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer border ${
                    dailyStudyMinutes === mins
                      ? 'bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] border-transparent'
                      : 'border-[var(--piu-border)] text-[var(--piu-navy)]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
              <input
                type="number"
                min={5}
                max={180}
                value={dailyStudyMinutes}
                onChange={(e) => setDailyStudyMinutes(Math.max(5, Math.min(180, Number(e.target.value) || 25)))}
                className="w-16 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2 py-1 text-xs font-bold text-center tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#F5C84C] text-[#1E2B3B] font-bold text-sm px-5 py-2.5 hover:brightness-95 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {t.saveChanges}
          </button>
        </div>
      </form>

      {/* About PiuApunts & inJUè Project */}
      <section className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 sm:p-7 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
          <div className="space-y-3">
            <p className="text-xs font-bold text-[#55B8A7]">
              Premis inJUè · Institut Salvador Vilaseca (Reus)
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--piu-navy)]">
              Sobre PiuApunts
            </h2>
            <p className="text-sm text-[var(--piu-text-muted)] leading-relaxed">
              PiuApunts neix de quatre estudiants de 4t d&apos;ESO de l&apos;Institut Salvador Vilaseca de Reus (Baix Camp) per unir organització escolar, apunts amb IA educativa i gamificació saludable en una sola plataforma en català.
            </p>
            <div className="space-y-1.5 text-xs text-[var(--piu-text)] pt-1">
              <p>
                <strong>ODS principals:</strong> ODS 4 (Educació de qualitat) i ODS 9 (Indústria, innovació i infraestructures).
              </p>
              <p>
                <strong>ODS relacionats (bases inJUè ESO):</strong> ODS 8 (Treball digne) i ODS 11 (Ciutats i comunitats sostenibles).
              </p>
              <p className="text-[var(--piu-text-muted)]">
                Col·laboracions previstes / prospectives (encara no confirmades): Start.cat, URV, REDESSA i Ajuntament de Reus.
              </p>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-[var(--piu-border)] bg-[var(--piu-canvas)]">
            <img
              src={MASCOT_ASSETS.sketchesBanner}
              alt="Esbossos originals a mà de PiuApunts i personatges conceptuals"
              className="w-full h-auto object-cover"
            />
            <p className="px-3 py-2 text-[11px] text-[var(--piu-text-muted)]">
              Esbossos originals del projecte (Pollibro, Plumagrafica, Waka Paint, Gatia i Borradog).
            </p>
          </div>
        </div>

        {/* Team */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {INJUÈ_TEAM.map((m) => (
            <div
              key={m.name}
              className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3.5"
            >
              <p className="text-sm font-bold text-[var(--piu-navy)]">{m.name}</p>
              <p className="text-xs text-[var(--piu-text-muted)] mt-0.5">{m.role}</p>
            </div>
          ))}
        </div>

        {/* Real 17-response Student Survey Data */}
        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-5 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[var(--piu-navy)]">
              Resultats reals de l&apos;enquesta a estudiants ({SURVEY_REAL_RESULTS.totalResponses} respostes)
            </h3>
            <p className="text-xs text-[var(--piu-text-muted)] mt-0.5 tabular-nums">
              Període: {SURVEY_REAL_RESULTS.period} · Dades agregades del formulari real del projecte.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Valoració 4–5 / 5</p>
              <p className="text-2xl font-extrabold text-[var(--piu-navy)]">
                {SURVEY_REAL_RESULTS.rating5 + SURVEY_REAL_RESULTS.rating4} / {SURVEY_REAL_RESULTS.totalResponses}
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                {SURVEY_REAL_RESULTS.rating5} amb 5 · {SURVEY_REAL_RESULTS.rating4} amb 4 · 0 menys de 4
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Ho troba útil</p>
              <p className="text-2xl font-extrabold text-[var(--piu-navy)]">
                {SURVEY_REAL_RESULTS.usefulYes} Sí
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                {SURVEY_REAL_RESULTS.usefulProbably} Probablement · {SURVEY_REAL_RESULTS.usefulDontKnow} No ho sé
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Prefereix gamificat</p>
              <p className="text-2xl font-extrabold text-[var(--piu-navy)]">
                {SURVEY_REAL_RESULTS.styleGamified} / {SURVEY_REAL_RESULTS.totalResponses}
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                {SURVEY_REAL_RESULTS.styleTraditional} tradicional · {SURVEY_REAL_RESULTS.styleOther} altre
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--piu-text-muted)]">Vol multidispositiu</p>
              <p className="text-2xl font-extrabold text-[var(--piu-navy)]">
                {SURVEY_REAL_RESULTS.multiDeviceYes} Sí
              </p>
              <p className="text-[11px] text-[var(--piu-text-muted)]">
                {SURVEY_REAL_RESULTS.multiDeviceProbably} Probablement · {SURVEY_REAL_RESULTS.multiDeviceDontKnow} No ho sé
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[var(--piu-border)]">
            <p className="text-xs font-bold text-[var(--piu-navy)]">
              Eines d&apos;IA que ja utilitzen els estudiants enquestats (resposta múltiple)
            </p>
            <div className="space-y-2">
              {SURVEY_REAL_RESULTS.aiToolsUsage.map((item) => (
                <div key={item.name} className="grid grid-cols-[150px_1fr_36px] items-center gap-3 text-xs">
                  <span className="truncate text-[var(--piu-text)]">{item.name}</span>
                  <div className="h-2.5 rounded-full bg-[var(--piu-border)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#55B8A7]"
                      style={{ width: `${Math.round((item.count / maxToolCount) * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono font-bold text-right text-[var(--piu-navy)] tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
