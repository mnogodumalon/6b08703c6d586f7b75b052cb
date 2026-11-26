/**
 * Interaktion aktivieren — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Eine ihrer Interaktionen wählen → 3) Prüfen & aktivieren (QR-Code öffnet im eigenen Tab).
 * Reads: veranstaltungen, interaktionen. Writes: veranstaltungen.aktive_interaktion (update, via useInteraktionAktivierenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useEffect, useRef, useState } from 'react';
import { IconQrcode } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldDate, fieldRef } from '@/lib/journey';
import { useInteraktionAktivierenFlow } from '@/lib/journey/flows/InteraktionAktivieren';
import { viewHref } from '@/config/plan';
import { tx } from '@/i18n';

export default function InteraktionAktivierenPage() {
  const [step, setStep] = useState(1);
  const flow = useInteraktionAktivierenFlow({
    steps: { veranstaltungen: 1, aktive_interaktion: 2 },
    items: {
      veranstaltungen: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: fieldDate(r, 'datum') ?? undefined,
      }),
      aktive_interaktion: r => ({
        id: r.id,
        title: fieldText(r, 'frage'),
        subtitle: fieldText(r, 'erlaeuterung') || undefined,
        stats: [{ label: tx('Reihenfolge'), value: fieldNumber(r, 'reihenfolge') ?? '–' }],
      }),
    },
    where: {
      aktive_interaktion: r => {
        const eventId = flow.targets.veranstaltungen?.record?.id;
        return !eventId || fieldRef(r, 'veranstaltung') === eventId;
      },
    },
  });

  const resultId = flow.submit.result?.primary.id ?? null;
  const qrHref = resultId ? viewHref('qr-code', resultId) : null;

  // open the QR view once, right after the activation succeeded
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (qrHref && opened.current !== qrHref) {
      opened.current = qrHref;
      window.open(qrHref, '_blank');
    }
  }, [qrHref]);

  return (
    <IntentWizardShell
      title={tx('Interaktion aktivieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{ description: tx('Setze eine Interaktion live und zeige den QR-Code zum Feedback.'), needs: [tx('Die Veranstaltung'), tx('Die Interaktion, die jetzt dran ist')] }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Für welche Veranstaltung willst du eine Interaktion aktivieren?')}>
        <EntitySelectStep
          {...flow.picks.veranstaltungen.select}
          {...flow.pick('veranstaltungen')}
          searchPlaceholder={tx('Titel der Veranstaltung …')}
        />
      </WizardStep>
      <WizardStep label={tx('Interaktion')} description={tx('Welche Interaktion soll jetzt aktiv sein?')} needs={['veranstaltungen']}>
        <EntitySelectStep
          {...flow.picks.aktive_interaktion.select}
          {...flow.pick('aktive_interaktion')}
          searchPlaceholder={tx('Frage suchen …')}
          emptyText={tx('Diese Veranstaltung hat noch keine Interaktion.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Aktivieren')}
            whatHappensNext={tx('Die Interaktion wird die aktive der Veranstaltung. Der QR-Code öffnet sich in einem eigenen Tab.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          whatHappensNext={tx('Der QR-Code läuft bildschirmfüllend im eigenen Tab.')}
          next={[
            { label: tx('Feedbacks zusammenfassen'), href: '#/intents/feedbacks-zusammenfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        >
          {qrHref && (
            <a
              href={qrHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium hover:bg-secondary"
            >
              <IconQrcode size={16} className="shrink-0" />
              {tx('QR-Code erneut öffnen')}
            </a>
          )}
        </SuccessStep>
      )}
    </IntentWizardShell>
  );
}
