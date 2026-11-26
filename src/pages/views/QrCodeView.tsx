/**
 * src/pages/views/QrCodeView.tsx — „QR-Code Feedback“: Vollbild-Ansicht für den Beamer.
 *
 * ROUTE   #/ansicht/qr-code?record=<veranstaltung> — outside the dashboard chrome.
 * LIVE    refreshes every 5 s through useLiveRecords.
 * SHOWS   the interaktionen record that veranstaltungen.aktive_interaktion points at, with Frage + Erläuterung
 *         above the QR code of the public feedback page. Nothing active → „Gleich geht es los“.
 */
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx, appLabel } from '@/i18n';
import { countOf } from '@/config/plan';
import { extractRecordId } from '@/services/livingAppsService';
import { FeedbackQr } from '@/components/widgets/JoinQr';

export default function QrCodeView() {
  // opened for ONE record (`#/ansicht/qr-code?record=<id>`, the overview's „Vollbild“/„QR“ link) → that one;
  // else the control record set LAST (several may each carry a mark — the latest choice wins)
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const veranstaltungenControl = useLiveRecords('veranstaltungen', { intervalMs: 5000, query: pinned
    ? { filter: `r.id == "${pinned}"`, limit: 1 }
    : { filter: "r.v_aktive_interaktion is not None", orderby: ['r.updatedat desc', 'r.id desc'], limit: 1 } });
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 5000 });

  const veranstaltung = veranstaltungenControl.records[0] ?? null;
  const activeId = extractRecordId(veranstaltung?.fields.aktive_interaktion);
  const aktiv = activeId ? interaktionen.records.find(i => i.record_id === activeId) ?? null : null;
  const siblings = veranstaltung
    ? interaktionen.records
        .filter(i => extractRecordId(i.fields.veranstaltung) === veranstaltung.record_id)
        .sort((a, b) => (a.fields.reihenfolge ?? 0) - (b.fields.reihenfolge ?? 0))
    : [];
  const position = aktiv ? siblings.findIndex(i => i.record_id === aktiv.record_id) + 1 : 0;
  const failed = (veranstaltungenControl.error && veranstaltungenControl.records.length === 0)
    || (interaktionen.error && interaktionen.records.length === 0);
  const unauthorized = veranstaltungenControl.unauthorized || interaktionen.unauthorized;
  const live = !veranstaltungenControl.stale && !interaktionen.stale && !failed;
  const loading = veranstaltungenControl.loading || interaktionen.loading;

  return (
    <main className="min-h-dvh bg-background p-6 sm:p-10 text-foreground flex flex-col">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-muted-foreground" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>
            {veranstaltung?.fields.titel ?? tx('QR-Code Feedback')}
          </p>
          {aktiv && siblings.length > 0 && (
            <p className="text-muted-foreground" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>
              {tx`Interaktion ${position} von ${siblings.length}`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4" style={{ fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' }}>
          <span className="inline-flex items-center gap-2 font-medium">
            <span className={`inline-block h-3 w-3 rounded-full ${live ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            {live ? tx('Live') : tx('Verbindung unterbrochen')}
          </span>
          <span className="text-muted-foreground">{countOf('interaktionen', siblings.length, appLabel('interaktionen'))}</span>
        </div>
      </header>

      {failed && (
        <p role="alert" data-live-error className="mt-8 text-destructive" style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>
          {unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}

      {!failed && !loading && !aktiv && (
        <div className="flex-1 flex items-center justify-center text-center">
          <p className="font-semibold" data-nothing-marked style={{ fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' }}>
            {veranstaltung ? tx('Gleich geht es los') : tx('Nichts ausgewählt.')}
          </p>
        </div>
      )}

      {aktiv && veranstaltung && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 text-center">
          <div className="max-w-5xl space-y-4">
            <h1 className="font-semibold leading-tight" style={{ fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' }}>
              {aktiv.fields.frage}
            </h1>
            {aktiv.fields.erlaeuterung && (
              <p className="text-muted-foreground whitespace-pre-line" style={{ fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' }}>
                {aktiv.fields.erlaeuterung}
              </p>
            )}
          </div>
          <FeedbackQr recordId={veranstaltung.record_id} size="34vh" />
        </div>
      )}
    </main>
  );
}
