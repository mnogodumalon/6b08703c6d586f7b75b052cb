import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicShell } from '@/components/PublicShell';
import { Bound } from '@/components/blocks/Bound';
import { FieldErrorSummary } from '@/components/blocks/FieldErrorSummary';
import { LoadProblem } from '@/components/blocks/LoadProblem';
import { Button } from '@/components/ui/button';
import {
  loadPublicPagesConfig, getPublicRecord, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { createPublicPort } from '@/lib/journey/publicPort';
import {
  useStepForm, useJourneySubmit, useVisitorKey, fieldText,
  type JourneyRecord,
} from '@/lib/journey';
import { tx } from '@/i18n';

const SLUG = 'abschlussbewertung';

function linkedId(): string | null {
  const q = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(q).get('veranstaltung');
}

export default function Abschlussbewertung() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [dead, setDead] = useState(false);
  const [problem, setProblem] = useState(false);
  const [veranstaltung, setVeranstaltung] = useState<JourneyRecord | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const id = linkedId();
  const kuerzel = useVisitorKey();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setProblem(false);
    loadPublicPagesConfig(SLUG).then(async c => {
      if (cancelled) return;
      const p = c?.pages[SLUG] ?? null;
      setCfg(c);
      setPage(p);
      const ep = p?.endpoints?.find(e => e.op === 'list');
      if (c && p && ep && id) {
        try {
          const r = await getPublicRecord(c, p, ep.app_id, id);
          if (!cancelled) setVeranstaltung({ id: r.id, fields: r.fields, createdAt: r.created_at ?? null });
        } catch (e) {
          if (!cancelled) {
            if (e instanceof PageUnavailableError) setDead(true);
            else setProblem(true);
          }
        }
      }
      if (!cancelled) setLoading(false);
    }).catch(() => {
      if (!cancelled) { setLoading(false); setProblem(true); }
    });
    return () => { cancelled = true; };
  }, [id, reloadKey]);

  const port = useMemo(() => (cfg && page ? createPublicPort(cfg, page) : null), [cfg, page]);

  const f = useStepForm('abschlussbewertungen', {
    fields: ['besonders_toll', 'verbesserung', 'referenzstatement', 'email', 'einwilligung'],
    required: {},
    autoComplete: true,
  });
  const plan = useMemo(() => [
    {
      key: 'bewertung',
      entity: 'abschlussbewertungen' as const,
      form: f,
      primary: true,
      values: () => ({ kuerzel }),
    },
  ], [f, kuerzel]);
  const submit = useJourneySubmit(
    port ?? ({} as NonNullable<typeof port>),
    plan,
    { draftKey: `abschlussbewertung-${id ?? 'x'}` },
  );

  if (loading) return <PublicShell loading />;
  if (!cfg || !page) return <PublicShell unavailable />;

  if (dead) {
    return (
      <PublicShell title={page.title}>
        <p>{tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.')}</p>
      </PublicShell>
    );
  }
  if (problem) {
    return (
      <PublicShell title={page.title}>
        <LoadProblem onRetry={() => setReloadKey(k => k + 1)} />
      </PublicShell>
    );
  }
  if (!id || !veranstaltung || !port) {
    return (
      <PublicShell title={page.title}>
        <p>{tx('Dieser Link ist unvollständig. Bitte scanne den QR-Code der Veranstaltung noch einmal.')}</p>
      </PublicShell>
    );
  }

  const titel = fieldText(veranstaltung, 'titel');

  if (submit.result) {
    return (
      <PublicShell title={page.title}>
        <div data-journey-success="" className="space-y-4">
          <p className="text-lg font-semibold">{tx('Danke für deine Bewertung!')}</p>
          <p>{tx('Dein Kürzel für diese Veranstaltung:')} <strong className="font-mono tracking-widest">{kuerzel}</strong></p>
          <Link className="text-primary underline underline-offset-2" to={`/public/feedback?veranstaltung=${id}`}>
            {tx('Zurück zum Feedback')}
          </Link>
        </div>
      </PublicShell>
    );
  }

  const withoutConsent = String(f.get('email') ?? '').trim() !== '' && !f.get('einwilligung');

  return (
    <PublicShell title={page.title} description={titel}>
      <form
        className="space-y-5"
        onSubmit={async e => {
          e.preventDefault();
          if (f.validate()) await submit.run();
        }}
      >
        <Bound form={f} name="besonders_toll" rows={4} />
        <Bound form={f} name="verbesserung" rows={4} />
        <Bound form={f} name="referenzstatement" rows={3} hint={tx('Ein, zwei Sätze, die wir weitergeben dürfen.')} />
        <Bound form={f} name="email" hint={tx('Freiwillig – für deine persönliche Auswertung.')} />
        <Bound form={f} name="einwilligung" />
        {withoutConsent && (
          <p className="text-sm text-muted-foreground">{tx('Ohne Häkchen speichern wir deine E-Mail nicht.')}</p>
        )}
        <FieldErrorSummary forms={[f]} />
        {submit.error && !submit.offline && (
          <p role="alert" className="text-sm text-destructive">{tx('Das Senden hat nicht geklappt. Bitte versuche es noch einmal.')}</p>
        )}
        {submit.offline && (
          <p className="text-sm text-muted-foreground">{tx('Keine Verbindung — deine Eingaben sind gesichert.')}</p>
        )}
        <Button type="submit" className="min-h-11 w-full" disabled={submit.submitting}>
          {tx('Bewertung absenden')}
        </Button>
      </form>
    </PublicShell>
  );
}
