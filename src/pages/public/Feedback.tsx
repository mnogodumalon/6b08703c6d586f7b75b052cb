import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import { Button } from '@/components/ui/button';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import {
  loadPublicPagesConfig, prepareChallenge, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  useStepForm, useJourneySubmit, useLiveList, useVisitorKey,
  newRecordKey, rememberSubmission, freshRef, fieldRef, fieldText, fieldNumber,
} from '@/lib/journey';
import { tx } from '@/i18n';

const SLUG = 'feedback';

export default function Feedback() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
        setLoading(false);
      })
      .catch(e => {
        if (e instanceof PageUnavailableError) setUnavailable(true);
        setLoading(false);
      });
  }, []);

  if (loading || unavailable || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <FeedbackBody cfg={cfg} page={page} />;
}

function FeedbackBody({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const [params] = useSearchParams();
  const linkedId = params.get('veranstaltung');
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const kuerzel = useVisitorKey({ length: 5 });
  const key = useRef(newRecordKey());

  const events = useLiveList(port, 'veranstaltungen', { intervalMs: 20000, enabled: !!linkedId });
  const questions = useLiveList(port, 'interaktionen', { intervalMs: 0, enabled: !!linkedId });

  const event = events.records.find(r => r.id === linkedId) ?? null;
  const pointerId = event ? fieldRef(event, 'aktive_interaktion') : null;
  const active = pointerId
    ? questions.records.find(r => r.id === pointerId && fieldRef(r, 'veranstaltung') === linkedId) ?? null
    : null;
  const shownId = useRef<string | null>(null);
  shownId.current = active?.id ?? null;

  // The pointer moved to a question we have not loaded yet: read the questions again (once per pointer value).
  const reloaded = useRef<string | null>(null);
  useEffect(() => {
    if (pointerId && questions.loaded && !active && reloaded.current !== pointerId) {
      reloaded.current = pointerId;
      void questions.reload();
    }
  }, [pointerId, questions, active]);

  const f = useStepForm('feedbacks', {
    fields: ['feedbacktext'],
    required: { feedbacktext: true },
    autoComplete: true,
  });

  const submit = useJourneySubmit(
    port,
    [{
      key: 'feedback',
      entity: 'feedbacks',
      form: f,
      primary: true,
      values: () => ({ interaktion: shownId.current ?? '', kuerzel: kuerzel, absende_id: key.current }),
    }],
    {
      draftKey: `feedback-${linkedId ?? 'ohne'}`,
      check: async () => {
        if (!linkedId) return tx('Dieser Link ist unvollständig.');
        const current = await freshRef(port, 'veranstaltungen', linkedId, 'aktive_interaktion');
        return current && current === shownId.current ? null : tx('Inzwischen ist eine andere Frage dran.');
      },
    },
  );

  const send = async () => {
    if (!f.validate()) return;
    const res = await submit.run();
    if (res) {
      rememberSubmission('feedbacks', Object.values(res.records).map(r => r.id), key.current, { linkedId });
    }
  };

  const another = () => {
    key.current = newRecordKey();
    f.reset();
    submit.reset();
  };

  if (!linkedId) {
    return (
      <PublicShell title={page.title}>
        <p className="text-sm text-muted-foreground">
          {tx('Bitte scanne den QR-Code der Veranstaltung, um Feedback zu geben.')}
        </p>
      </PublicShell>
    );
  }
  if (!events.loaded && events.error) {
    return <PublicShell title={page.title}><LoadProblem onRetry={events.reload} /></PublicShell>;
  }
  if (!events.loaded || !questions.loaded) {
    return <PublicShell loading />;
  }
  if (!event) {
    return (
      <PublicShell title={page.title}>
        <p className="text-sm text-muted-foreground">
          {tx('Dieser Link passt zu keiner Veranstaltung. Scanne bitte den QR-Code noch einmal.')}
        </p>
      </PublicShell>
    );
  }

  if (submit.result) {
    return (
      <PublicShell title={page.title}>
        <div data-journey-success="" className="space-y-5">
          <p className="text-base font-medium">{tx('Danke für dein Feedback!')}</p>
          <div className="rounded-xl border bg-muted/40 p-4 text-center">
            <p className="text-sm text-muted-foreground">{tx('Dein Kürzel')}</p>
            <p className="text-3xl font-bold tracking-widest">{kuerzel}</p>
          </div>
          <div className="flex flex-col gap-3">
            <Button type="button" variant="outline" className="min-h-11" data-journey-again="" onClick={another}>
              {tx('Weiteres Feedback geben')}
            </Button>
            <Link
              to={`/public/abschlussbewertung?veranstaltung=${linkedId}`}
              className="text-sm text-primary underline underline-offset-4 min-h-11 inline-flex items-center"
            >
              {tx('Zur Abschlussbewertung')}
            </Link>
          </div>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell title={fieldText(event, 'titel') || page.title}>
      {!active ? (
        <p className="text-sm text-muted-foreground">
          {tx('Gerade ist keine Frage geöffnet. Diese Seite aktualisiert sich von selbst.')}
        </p>
      ) : (
        <form
          className="space-y-5"
          onFocus={() => prepareChallenge(cfg, page, 'POST', `/apps/${page.endpoints?.find(e => e.op === 'create')?.app_id ?? ''}/records`)}
          onSubmit={e => { e.preventDefault(); void send(); }}
        >
          <div className="space-y-2">
            {fieldNumber(active, 'reihenfolge') != null && (
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {tx`Frage ${fieldNumber(active, 'reihenfolge') ?? 0}`}
              </p>
            )}
            <h2 className="text-lg font-semibold whitespace-pre-line">{fieldText(active, 'frage')}</h2>
            {fieldText(active, 'erlaeuterung') && (
              <p className="text-sm text-muted-foreground whitespace-pre-line">{fieldText(active, 'erlaeuterung')}</p>
            )}
          </div>
          <Bound form={f} name="feedbacktext" rows={5} />
          <FieldErrorSummary forms={[f]} />
          {submit.error && <p role="alert" className="text-sm text-destructive">{submit.error.message}</p>}
          {submit.offline && (
            <p className="text-sm text-muted-foreground">{tx('Keine Verbindung — deine Eingabe ist gesichert und wird gesendet.')}</p>
          )}
          {submit.limited && (
            <p className="text-sm text-muted-foreground">{tx('Gerade viele Teilnehmende … wir senden gleich noch einmal.')}</p>
          )}
          <Button type="submit" className="w-full min-h-11" disabled={submit.submitting}>
            {tx('Feedback absenden')}
          </Button>
        </form>
      )}
    </PublicShell>
  );
}
