/**
 * Feedbacks zusammenfassen — 4-Schritt-Wizard.
 * Steps: 1) Interaktion (der Veranstaltung) wählen → 2) Text aus Vorprompt, Feedbacks mit Kürzel und Endprompt zusammensetzen
 *        → 3) Text durchgehen und bei Bedarf ändern (auch bildschirmfüllend) → 4) Prüfen & speichern.
 * Reads: interaktionen (Pick), veranstaltungen (Name auf der Karte), feedbacks (live, der gewählten Interaktion).
 * Writes: zusammenfassungen (interaktion, erstellt_am, gesamttext) — über useFeedbacksZusammenfassenFlow.
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconArrowsMaximize, IconRefresh, IconX } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldRef, refFilter, useLiveList } from '@/lib/journey';
import { useFeedbacksZusammenfassenFlow } from '@/lib/journey/flows/FeedbacksZusammenfassen';
import { tx } from '@/i18n';

export default function FeedbacksZusammenfassenPage() {
  const [step, setStep] = useState(1);
  const [text, setText] = useState('');
  const [edited, setEdited] = useState(false);
  const [full, setFull] = useState(false);
  // the plan reads the text at submit time — always the current one
  const textRef = useRef('');
  textRef.current = text;

  const flow = useFeedbacksZusammenfassenFlow({
    steps: { interaktion: 1 },
    items: {
      interaktion: (r, ctx) => ({
        id: r.id,
        title: fieldText(r, 'frage'),
        subtitle: [ctx.ref('veranstaltung'), fieldText(r, 'reihenfolge') ? tx`Frage ${fieldText(r, 'reihenfolge')}` : '']
          .filter(Boolean).join(' · '),
      }),
    },
    compute: { gesamttext: () => textRef.current },
  });

  const interaktionId = (flow.forms.zusammenfassungen.get('interaktion') as string | null | undefined) || '';
  const interaktion = interaktionId ? flow.picks.interaktion.recordOf(interaktionId) : undefined;

  const feedbacksLive = useLiveList(flow.port, 'feedbacks', {
    intervalMs: 0,
    list: { filter: interaktionId ? refFilter('interaktion', interaktionId) : undefined },
    enabled: Boolean(interaktionId),
  });
  const feedbacks = useMemo(
    () => feedbacksLive.records
      .filter(r => fieldRef(r, 'interaktion') === interaktionId)
      .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')),
    [feedbacksLive.records, interaktionId],
  );

  const composed = useMemo(() => {
    if (!interaktion) return '';
    const parts: string[] = [];
    const vor = fieldText(interaktion, 'vorprompt').trim();
    const end = fieldText(interaktion, 'endprompt').trim();
    if (vor) parts.push(vor);
    const lines = feedbacks.map(f => `${fieldText(f, 'kuerzel').trim()}: ${fieldText(f, 'feedbacktext').trim()}`);
    if (lines.length) parts.push(lines.join('\n\n'));
    if (end) parts.push(end);
    return parts.join('\n\n');
  }, [interaktion, feedbacks]);

  // a new pick starts a fresh text
  useEffect(() => { setEdited(false); }, [interaktionId]);
  // the composed text follows the sources until the moderator changes it
  useEffect(() => { if (!edited) setText(composed); }, [composed, edited]);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full]);

  const recompose = () => { setEdited(false); setText(composed); };
  const onEdit = (v: string) => { setText(v); setEdited(true); };
  const preview = text.length > 160 ? `${text.slice(0, 160)}…` : text;

  const editor = (rows: number, className: string) => (
    <Textarea value={text} onChange={e => onEdit(e.target.value)} rows={rows} className={className}
      aria-label={tx('Gesamttext')} />
  );

  return (
    <IntentWizardShell title={tx('Feedbacks zusammenfassen')} currentStep={step} onStepChange={setStep}
      forms={flow.formList} draftKey={flow.draftKey}
      intro={{ description: tx('Alle Feedbacks einer Interaktion mit Vor- und Endprompt zu einem Text zusammenführen.'), needs: [tx('Die Interaktion, deren Feedbacks du zusammenfassen willst')] }}>
      <WizardStep label={tx('Interaktion')} heading={tx('Interaktion wählen')}
        description={tx('Wähle die Frage einer Veranstaltung, deren Feedbacks zusammengeführt werden sollen.')}>
        <EntitySelectStep {...flow.picks.interaktion.select} {...flow.pick('interaktion')}
          searchPlaceholder={tx('Frage suchen …')} />
        <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Text zusammensetzen')} />
      </WizardStep>

      <WizardStep label={tx('Zusammensetzen')} needs={['interaktion']}
        description={tx('Vorprompt, alle Feedbacks mit Kürzel und Endprompt werden der Reihe nach zusammengesetzt.')}>
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-4 space-y-2 overflow-hidden">
            <p className="text-sm font-medium break-words">{interaktion ? fieldText(interaktion, 'frage') : ''}</p>
            <p className="text-sm text-muted-foreground">
              {feedbacksLive.loading && !feedbacksLive.loaded
                ? tx('Feedbacks werden geladen …')
                : tx`${feedbacks.length} Feedbacks gefunden`}
            </p>
            {interaktion && !fieldText(interaktion, 'vorprompt').trim() && (
              <p className="text-xs text-muted-foreground">{tx('Diese Interaktion hat keinen Vorprompt.')}</p>
            )}
            {interaktion && !fieldText(interaktion, 'endprompt').trim() && (
              <p className="text-xs text-muted-foreground">{tx('Diese Interaktion hat keinen Endprompt.')}</p>
            )}
            {feedbacksLive.error && <p className="text-sm text-destructive">{tx('Die Feedbacks konnten nicht geladen werden.')}</p>}
          </div>
          <div className="rounded-2xl border bg-secondary/40 p-4 text-sm whitespace-pre-wrap break-words max-h-64 overflow-auto">
            {composed || tx('Noch kein Text — die Interaktion hat weder Prompts noch Feedbacks.')}
          </div>
        </div>
        <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(1)} nextStepLabel={tx('Text bearbeiten')}
          nextDisabled={feedbacksLive.loading && !feedbacksLive.loaded} />
      </WizardStep>

      <WizardStep label={tx('Bearbeiten')} needs={['interaktion']}
        description={tx('Geh den Text durch und ändere ihn bei Bedarf. Du kannst ihn auch bildschirmfüllend öffnen.')}>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setFull(true)}>
              <IconArrowsMaximize size={16} className="shrink-0" />
              <span>{tx('Bildschirmfüllend')}</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={recompose}>
              <IconRefresh size={16} className="shrink-0" />
              <span>{tx('Neu zusammenführen')}</span>
            </Button>
          </div>
          {editor(16, 'min-h-[50vh] w-full')}
        </div>
        <StepNav onBack={() => setStep(2)}
          onNext={() => (text.trim() ? true : tx('Der Text darf nicht leer sein.'))}
          nextStepLabel={tx('Prüfen')} />
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep forms={flow.formList} submit={flow.submit}
            items={[{ key: 'gesamttext', label: tx('Gesamttext'), value: preview || '—' }]}
            whatHappensNext={tx('Der Text wird als neue Zusammenfassung gespeichert. Du kannst das beliebig oft wiederholen.')} />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit}
          next={[
            { label: tx('KI-Antwort speichern'), href: '#/intents/ki-antwort-speichern' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}>
          <div className="rounded-2xl border bg-secondary/40 p-4 text-sm whitespace-pre-wrap break-words max-h-80 overflow-auto">
            {fieldText(flow.submit.result.primary, 'gesamttext')}
          </div>
        </SuccessStep>
      )}

      {full && createPortal(
        <div className="fixed inset-0 z-[var(--z-overlay)] flex flex-col bg-background p-4 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{tx('Gesamttext')}</h2>
            <Button type="button" onClick={() => setFull(false)}>
              <IconX size={16} className="shrink-0" />
              <span>{tx('Schließen')}</span>
            </Button>
          </div>
          {editor(30, 'flex-1 w-full resize-none text-base')}
        </div>,
        document.body,
      )}
    </IntentWizardShell>
  );
}
