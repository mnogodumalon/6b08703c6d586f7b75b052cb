/**
 * KI-Antwort speichern — 3-Schritt-Wizard.
 * Steps: 1) Zusammenfassung wählen → 2) Antwort der KI einfügen → 3) Prüfen & speichern.
 * Reads: zusammenfassungen (Interaktion, erstellt_am, gesamttext, ki_antwort). Writes: zusammenfassungen.ki_antwort (update, via useKiAntwortSpeichernFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate } from '@/lib/journey';
import { useKiAntwortSpeichernFlow } from '@/lib/journey/flows/KiAntwortSpeichern';
import { tx } from '@/i18n';

export default function KiAntwortSpeichernPage() {
  const [step, setStep] = useState(1);
  const flow = useKiAntwortSpeichernFlow({
    steps: { zusammenfassungen: 1, ki_antwort: 2 },
    items: {
      zusammenfassungen: (r, ctx) => ({
        id: r.id,
        title: ctx.ref('interaktion') ?? tx('Ohne Interaktion'),
        subtitle: [fieldDate(r, 'erstellt_am'), fieldText(r, 'ki_antwort') ? tx('Antwort vorhanden') : tx('Noch ohne Antwort')]
          .filter(Boolean)
          .join(' · '),
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('KI-Antwort speichern')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Hinterlege die Antwort des Chatbots bei der passenden Zusammenfassung.'),
        needs: [tx('Die Antwort der KI als Text')],
      }}
    >
      <WizardStep label={tx('Zusammenfassung')} description={tx('Zu welcher Zusammenfassung gehört die Antwort?')}>
        <EntitySelectStep
          {...flow.picks.zusammenfassungen.select}
          {...flow.pick('zusammenfassungen')}
          searchPlaceholder={tx('Zusammenfassung suchen …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Antwort der KI')}
        description={tx('Füge die Antwort des Chatbots hier ein.')}
        needs={['zusammenfassungen']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.zusammenfassungen} name="ki_antwort" rows={10} />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Speichern')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Antwort wird bei der Zusammenfassung gespeichert.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Feedbacks zusammenfassen'), href: '#/intents/feedbacks-zusammenfassen' },
            { label: tx('Interaktion aktivieren'), href: '#/intents/interaktion-aktivieren' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
