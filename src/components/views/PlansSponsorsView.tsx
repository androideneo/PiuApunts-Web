import { useState } from 'react';
import { Check, Info, X } from 'lucide-react';
import { FICTIONAL_SPONSORS, SIMULATED_PLANS, type FictionalSponsor } from '../../data/seedData';
import type { PlanId } from '../../types/piu';

interface PlansSponsorsViewProps {
  currentPlanId: PlanId;
  onSelectPlan: (planId: PlanId) => void;
}

export function PlansSponsorsView({ currentPlanId, onSelectPlan }: PlansSponsorsViewProps) {
  const [selectedSponsor, setSelectedSponsor] = useState<FictionalSponsor | null>(null);
  const [planNotice, setPlanNotice] = useState('');

  const handlePlanClick = (planId: PlanId, name: string) => {
    onSelectPlan(planId);
    setPlanNotice(`Pla simulat actualitzat a «${name}». No s'ha realitzat cap cobrament real.`);
    setTimeout(() => setPlanNotice(''), 4000);
  };

  return (
    <div className="space-y-8 piu-enter">
      {/* Plans */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[var(--piu-navy)]">
              Plans i subscripcions
            </h1>
            <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
              Simulació del model freemium proposat per al projecte inJUè. Sense targetes ni pagaments reals.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#92400E] dark:text-[#F5C84C] bg-[var(--piu-yellow-soft)] rounded-lg px-3 py-1.5 self-start sm:self-auto">
            Preus orientatius de simulació
          </span>
        </div>

        {planNotice && (
          <div className="rounded-xl border border-[#55B8A7]/40 bg-[var(--piu-teal-soft)] px-4 py-2.5 text-sm font-medium text-[var(--piu-navy)]">
            {planNotice}
          </div>
        )}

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
                    <h2 className="text-xl font-extrabold text-[var(--piu-navy)] mt-0.5">
                      {plan.name}
                    </h2>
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

      {/* Sponsors */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[var(--piu-navy)]">
            Patrocinadors educatius (exemples ficticis)
          </h2>
          <p className="text-sm text-[var(--piu-text-muted)] mt-0.5">
            Aquestes marques són completament fictícies i només il·lustren com funcionarien patrocinis no intrusius en el model de negoci.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FICTIONAL_SPONSORS.map((sp) => (
            <div
              key={sp.id}
              className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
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
                Veure detall de demostració
              </button>
            </div>
          ))}
        </div>
      </section>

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
