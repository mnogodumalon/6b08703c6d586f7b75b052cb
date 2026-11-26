/**
 * src/pages/views/ZusammenfassungView.tsx — „Zusammenfassung“: Vollbild-Ansicht für den Beamer.
 *
 * ROUTE   #/ansicht/zusammenfassung?record=<zusammenfassung> — outside the dashboard chrome.
 * SHOWS   Frage + Erläuterung of the interaktion above ONE editable text (Vorprompt, Feedbacks mit Kürzel,
 *         Endprompt) and a field for the KI-Antwort. Both save by themselves.
 */
import { useEffect, useRef } from 'react';
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { flowLinkFor } from '@/config/plan';
import { ViewTextEditor } from '@/components/blocks/ViewTextEditor';

export default function ZusammenfassungView() {
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 0 });
  const feedbacks = useLiveRecords('feedbacks', { intervalMs: 0 });
  const zusammenfassungen = useLiveRecords('zusammenfassungen', { intervalMs: 0 });
  // the record whose gesamttext this view edits — the one `?record=` names, never the first row (EF-30)
  const zusammenfassungenEdit = zusammenfassungen.records.find(r => r.record_id === pinned) ?? null;
  const interaktionId = extractRecordId(zusammenfassungenEdit?.fields.interaktion);
  const interaktion = interaktionId ? interaktionen.records.find(r => r.record_id === interaktionId) ?? null : null;
  const kiHref = zusammenfassungenEdit ? flowLinkFor('zusammenfassungen', 'ki_antwort', zusammenfassungenEdit.record_id) : null;
  const anyLoading = interaktionen.loading || feedbacks.loading || zusammenfassungen.loading;
  const sourcesReady = !anyLoading && !interaktionen.error && !feedbacks.error && !zusammenfassungen.error;
  const failed = [interaktionen, feedbacks, zusammenfassungen].find(x => x.error && x.records.length === 0);

  // Vorprompt, then every feedback of this interaktion oldest first with its Kürzel, then Endprompt
  const compose = () => {
    if (!sourcesReady || !interaktion) return null;
    const list = feedbacks.records
      .filter(f => extractRecordId(f.fields.interaktion) === interaktion.record_id)
      .sort((a, b) => (a.createdat ?? '').localeCompare(b.createdat ?? ''));
    const parts: string[] = [];
    if (interaktion.fields.vorprompt?.trim()) parts.push(interaktion.fields.vorprompt.trim());
    if (list.length > 0) {
      parts.push(list.map(f => `[${f.fields.kuerzel ?? '?????'}] ${(f.fields.feedbacktext ?? '').trim()}`).join('\n\n'));
    }
    if (interaktion.fields.endprompt?.trim()) parts.push(interaktion.fields.endprompt.trim());
    return parts.join('\n\n');
  };

  // a stored text that holds none of the interaktion's feedbacks is stale — compose it once on open
  // (the editor itself only composes an empty field)
  const autoDone = useRef<string | null>(null);
  useEffect(() => {
    if (!zusammenfassungenEdit || !interaktion || autoDone.current === zusammenfassungenEdit.record_id) return;
    const stored = String(zusammenfassungenEdit.fields.gesamttext ?? '');
    if (!stored.trim()) return;
    const texts = feedbacks.records
      .filter(f => extractRecordId(f.fields.interaktion) === interaktion.record_id)
      .map(f => (f.fields.feedbacktext ?? '').trim())
      .filter(Boolean);
    if (!sourcesReady || texts.length === 0) return;
    autoDone.current = zusammenfassungenEdit.record_id;
    if (texts.some(t => stored.includes(t))) return;
    const next = compose();
    if (!next || !next.trim()) return;
    const id = zusammenfassungenEdit.record_id;
    void LivingAppsService.updateZusammenfassungenEntry(id, { gesamttext: next })
      .then(() => zusammenfassungen.apply(id, { gesamttext: next }))
      .catch(err => { console.error('[ZusammenfassungView] gesamttext not saved', err); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per record, when its sources are ready
  }, [zusammenfassungenEdit?.record_id, interaktion?.record_id, sourcesReady, feedbacks.records.length]);

  return (
    <main className="min-h-dvh bg-background p-6 sm:p-10 text-foreground space-y-6">
      {!pinned && (
        <p data-view-no-record style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>
          {tx('Bitte über die Übersicht öffnen — diese Ansicht zeigt einen bestimmten Datensatz.')}
        </p>
      )}
      {failed && (
        <p role="alert" data-live-error className="text-destructive" style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>
          {failed.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}
      {pinned && !failed && !anyLoading && !zusammenfassungenEdit && (
        <p style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>{tx('Diese Zusammenfassung wurde nicht gefunden.')}</p>
      )}
      {interaktion && (
        <header className="space-y-2">
          <h1 className="font-semibold leading-tight whitespace-pre-line" style={{ fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' }}>
            {interaktion.fields.frage}
          </h1>
          {interaktion.fields.erlaeuterung && (
            <p className="text-muted-foreground whitespace-pre-line" style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>
              {interaktion.fields.erlaeuterung}
            </p>
          )}
        </header>
      )}
      {zusammenfassungenEdit && (
        <>
          <ViewTextEditor
            field="gesamttext"
            recordId={zusammenfassungenEdit.record_id}
            value={String(zusammenfassungenEdit.fields.gesamttext ?? '')}
            minHeight="38vh"
            save={async text => {
              await LivingAppsService.updateZusammenfassungenEntry(zusammenfassungenEdit.record_id, { gesamttext: text });
              zusammenfassungen.apply(zusammenfassungenEdit.record_id, { gesamttext: text });
            }}
            compose={compose}
            // read every source AGAIN before „Neu zusammenführen“ composes (keep — gate 31b)
            refresh={() => Promise.all([interaktionen.reload(), feedbacks.reload(), zusammenfassungen.reload()])}
            blocked={[interaktionen, feedbacks, zusammenfassungen].some(x => x.error) ? tx('Die Daten konnten nicht geladen werden — es wird nichts zusammengeführt oder gespeichert.') : null}
          />
          <section className="space-y-2">
            <h2 className="font-semibold" style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>{tx('Antwort der KI')}</h2>
            {zusammenfassungenEdit.fields.ki_antwort?.trim() ? (
              <p className="whitespace-pre-wrap rounded-2xl border bg-card p-5" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>
                {zusammenfassungenEdit.fields.ki_antwort}
              </p>
            ) : (
              <p className="text-muted-foreground" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>{tx('Noch keine Antwort der KI eingefügt.')}</p>
            )}
            {kiHref && (
              <a href={kiHref} target="_blank" rel="noopener" className="inline-flex rounded-full bg-primary px-5 py-2 font-medium text-primary-foreground" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>
                {tx('KI-Antwort einfügen oder ändern')}
              </a>
            )}
          </section>
        </>
      )}
    </main>
  );
}
