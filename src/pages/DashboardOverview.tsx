import { useState } from 'react';
import { format } from 'date-fns';
import { IconPlayerPlay, IconQrcode, IconFileText, IconPlus, IconAlertTriangle, IconMessage, IconCalendarEvent, IconStar, IconSparkles } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf, viewHref } from '@/config/plan';
import { APP_IDS } from '@/types/app';
import { extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { AbschlussbewertungQr } from '@/components/widgets/JoinQr';
import { Button } from '@/components/ui/button';
import type { EnrichedInteraktionen } from '@/types/enriched';

type Filter = 'all' | 'ohneFeedback' | 'offen';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { setVeranstaltungen, fetchAll } = data;
  const clock = useClock();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const enrichedVeranstaltungen = data.veranstaltungen.slice().sort((a, b) => (b.fields.datum ?? '').localeCompare(a.fields.datum ?? ''));
  const veranstaltung = enrichedVeranstaltungen.find(v => v.record_id === selectedId) ?? enrichedVeranstaltungen[0] ?? null;
  const vId = veranstaltung?.record_id ?? null;
  const activeId = extractRecordId(veranstaltung?.fields.aktive_interaktion);

  // ONE shared advance helper: activate an interaktion — hero, card button and overlay footer all use it
  const activate = (i: EnrichedInteraktionen): string | undefined => {
    if (!veranstaltung) return tx('Bitte zuerst eine Veranstaltung wählen.');
    const previous = activeId;
    // the QR tab opens inside the click, before anything async
    window.open(viewHref('qr-code', veranstaltung.record_id), '_blank');
    const go = flowActionFor('veranstaltungen', 'aktive_interaktion', veranstaltung.record_id, i.record_id);
    if (!go) { crud.veranstaltungen.openEdit(veranstaltung); return undefined; }
    setVeranstaltungen(prev => prev.map(v => v.record_id === veranstaltung.record_id
      ? { ...v, fields: { ...v.fields, aktive_interaktion: createRecordUrl(APP_IDS.INTERAKTIONEN, i.record_id) } } : v));
    go();
    undoToast(tx`„${i.fields.frage ?? ''}“ ist jetzt aktiv`, previous ? () => {
      setVeranstaltungen(prev => prev.map(v => v.record_id === veranstaltung.record_id
        ? { ...v, fields: { ...v.fields, aktive_interaktion: createRecordUrl(APP_IDS.INTERAKTIONEN, previous) } } : v));
      flowActionFor('veranstaltungen', 'aktive_interaktion', veranstaltung.record_id, previous)?.();
    } : undefined);
    return undefined;
  };

  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type === 'interaktionen' && top.record.record_id !== activeId && top.record.fields.veranstaltung) {
        const rec = top.record;
        return { label: tx('Aktivieren & QR-Code zeigen'), onClick: () => { activate(rec); } };
      }
      if (top.type === 'zusammenfassungen' && !top.record.fields.ki_antwort) {
        const go = flowActionFor('zusammenfassungen', 'ki_antwort', top.record.record_id);
        if (go) return { label: tx('KI-Antwort einfügen'), onClick: go };
      }
      return undefined;
    },
  });
  const enrichedInteraktionen = crud.enriched.interaktionen;
  const enrichedZusammenfassungen = crud.enriched.zusammenfassungen;
  const enrichedAbschlussbewertungen = crud.enriched.abschlussbewertungen;

  const interaktionen = enrichedInteraktionen
    .filter(i => extractRecordId(i.fields.veranstaltung) === vId)
    .sort((a, b) => (a.fields.reihenfolge ?? 0) - (b.fields.reihenfolge ?? 0));
  const feedbackCount = new Map<string, number>();
  data.feedbacks.forEach(f => {
    const id = extractRecordId(f.fields.interaktion);
    if (id) feedbackCount.set(id, (feedbackCount.get(id) ?? 0) + 1);
  });
  const latestSummary = new Map<string, (typeof enrichedZusammenfassungen)[number]>();
  enrichedZusammenfassungen.forEach(z => {
    const id = extractRecordId(z.fields.interaktion);
    if (!id) return;
    const cur = latestSummary.get(id);
    if (!cur || (z.createdat ?? '') > (cur.createdat ?? '')) latestSummary.set(id, z);
  });
  const fbOf = (i: EnrichedInteraktionen) => feedbackCount.get(i.record_id) ?? 0;
  const ohneFeedback = interaktionen.filter(i => fbOf(i) === 0);
  const offen = interaktionen.filter(i => fbOf(i) > 0 && !latestSummary.has(i.record_id));
  const shown = filter === 'ohneFeedback' ? ohneFeedback : filter === 'offen' ? offen : interaktionen;
  const aktiv = interaktionen.find(i => i.record_id === activeId) ?? null;

  const ids = new Set(interaktionen.map(i => i.record_id));
  const ohneKi = enrichedZusammenfassungen.filter(z => ids.has(extractRecordId(z.fields.interaktion) ?? '') && !z.fields.ki_antwort?.trim());
  const bewertungen = enrichedAbschlussbewertungen.filter(b => extractRecordId(b.fields.veranstaltung) === vId);

  const total = data.feedbacks.filter(f => ids.has(extractRecordId(f.fields.interaktion) ?? '')).length;
  const context = !veranstaltung
    ? tx('Lege deine erste Veranstaltung an und bereite die Interaktionen vor.')
    : aktiv
      ? tx`${veranstaltung.fields.titel ?? ''}: Aktiv ist „${aktiv.fields.frage ?? ''}“ — bisher ${countOf('feedbacks', total, appLabel('feedbacks'))}.`
      : tx`Bei ${veranstaltung.fields.titel ?? ''} ist noch keine Interaktion aktiv.`;

  const chip = (active: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-card hover:bg-muted'}`;

  const hero = !veranstaltung ? (
    <div className="rounded-[27px] border bg-card p-8 flex flex-col items-center gap-3 text-center">
      <IconCalendarEvent size={48} className="text-muted-foreground" />
      <p className="text-muted-foreground max-w-md">{tx('Eine Veranstaltung ist dein Rahmen: darin liegen die Interaktionen in fester Reihenfolge.')}</p>
      {crud.veranstaltungen.canWrite && <Button onClick={() => crud.veranstaltungen.openCreate({})}>{tx('Erste Veranstaltung anlegen')}</Button>}
    </div>
  ) : interaktionen.length > 0 && !aktiv ? (
    <HeroBanner icon={<IconAlertTriangle size={18} />} action={{ label: tx('Erste Interaktion aktivieren'), onClick: () => { activate(interaktionen[0]); } }}>
      {tx`Bei ${veranstaltung.fields.titel ?? ''} ist noch keine Interaktion aktiv — die Teilnehmenden sehen „Gleich geht es los“.`}
    </HeroBanner>
  ) : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
            <p className="text-muted-foreground">{context}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {crud.veranstaltungen.canWrite && (
              <Button variant="outline" onClick={() => crud.veranstaltungen.openCreate({})}>
                <IconPlus size={16} className="shrink-0" />{tx('Veranstaltung')}
              </Button>
            )}
            {veranstaltung && crud.interaktionen.canWrite && (
              <Button onClick={() => crud.interaktionen.openCreate({ veranstaltung: veranstaltung.record_id, reihenfolge: interaktionen.length + 1 })}>
                <IconPlus size={16} className="shrink-0" />{tx('Interaktion')}
              </Button>
            )}
          </div>
        </div>
        {enrichedVeranstaltungen.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
            {enrichedVeranstaltungen.map(v => (
              <button key={v.record_id} role="tab" aria-selected={v.record_id === vId} className={chip(v.record_id === vId)}
                onClick={() => { setSelectedId(v.record_id); setFilter('all'); }}>
                {v.fields.titel}{v.fields.datum ? ` · ${formatDate(v.fields.datum)}` : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      <DashboardGrid
        variant="split"
        hero={hero}
        kpis={veranstaltung && interaktionen.length > 0 ? (
          <StatStrip>
            <StatStripItem
              title={tx('Ohne Feedback')} value={ohneFeedback.length}
              tone={ohneFeedback.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => f === 'ohneFeedback' ? 'all' : 'ohneFeedback')} active={filter === 'ohneFeedback'}
            />
            <StatStripItem
              title={tx('Noch nicht zusammengefasst')} value={offen.length}
              tone={offen.length > 0 ? 'primary' : 'default'}
              onClick={() => setFilter(f => f === 'offen' ? 'all' : 'offen')} active={filter === 'offen'}
            />
            <StatStripItem title={appLabel('abschlussbewertungen')} value={bewertungen.length} icon={<IconStar size={16} className="text-muted-foreground" />} />
          </StatStrip>
        ) : undefined}
        aside={veranstaltung ? (
          <>
            <WorkList
              title={tx('KI-Antwort fehlt noch')}
              icon={<IconSparkles size={16} />}
              items={ohneKi.map(z => {
                const go = flowActionFor('zusammenfassungen', 'ki_antwort', z.record_id);
                return {
                  id: z.record_id,
                  title: z.interaktionName || tx('Zusammenfassung'),
                  secondLine: <span className="text-muted-foreground">{formatDate(z.fields.erstellt_am)}</span>,
                  action: go ? { label: tx('Einfügen'), onClick: go } : undefined,
                };
              })}
              onItemClick={id => { const z = enrichedZusammenfassungen.find(r => r.record_id === id); if (z) crud.zusammenfassungen.openDetail(z); }}
              empty={{ text: tx('Alle Zusammenfassungen haben eine KI-Antwort.') }}
            />
            <WorkList
              title={appLabel('abschlussbewertungen')}
              icon={<IconStar size={16} />}
              items={bewertungen.map(b => ({
                id: b.record_id,
                title: b.fields.kuerzel ?? '—',
                secondLine: <span className="text-muted-foreground line-clamp-2">{b.fields.referenzstatement || b.fields.besonders_toll || b.fields.verbesserung || ''}</span>,
              }))}
              onItemClick={id => { const b = enrichedAbschlussbewertungen.find(r => r.record_id === id); if (b) crud.abschlussbewertungen.openDetail(b); }}
              empty={{ text: tx('Noch keine Abschlussbewertung — zeige am Ende des Abends den QR-Code.') }}
            />
            <div className="rounded-[27px] border bg-card p-4 flex flex-col items-center gap-2 overflow-hidden">
              <p className="font-medium text-sm">{tx('Abschlussbewertung einsammeln')}</p>
              <AbschlussbewertungQr recordId={veranstaltung.record_id} size={150} />
            </div>
          </>
        ) : undefined}
        primary={
          <div className="space-y-3">
            {/* layout: Kanban/Calendar rejected — interactions are an ordered script (no status lookup, no date); each card carries its two actions */}
            {veranstaltung && shown.length === 0 && (
              <div className="rounded-[27px] border bg-card p-8 text-center text-muted-foreground">
                {interaktionen.length === 0 ? tx('Noch keine Interaktion vorbereitet.') : tx('Keine Interaktion in diesem Filter.')}
              </div>
            )}
            {shown.map(i => {
              const isActive = i.record_id === activeId;
              const fb = fbOf(i);
              const summary = latestSummary.get(i.record_id);
              return (
                <div key={i.record_id} className={`rounded-[27px] border bg-card p-4 sm:p-5 overflow-hidden ${isActive ? 'border-primary ring-2 ring-primary/30' : ''}`}>
                  <div className="flex items-start gap-3">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${isActive ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                      {i.fields.reihenfolge ?? '–'}
                    </div>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => crud.interaktionen.openDetail(i)}>
                      <p className="font-medium line-clamp-2">{i.fields.frage}</p>
                      {i.fields.erlaeuterung && <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{i.fields.erlaeuterung}</p>}
                      <p className="text-xs mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {isActive && <span className="font-semibold text-primary">{tx('Aktiv')}</span>}
                        <span className="inline-flex items-center gap-1 text-muted-foreground"><IconMessage size={14} className="shrink-0" />{countOf('feedbacks', fb, appLabel('feedbacks'))}</span>
                        {summary && <span className="text-muted-foreground">{summary.fields.ki_antwort?.trim() ? tx('Zusammengefasst, KI-Antwort da') : tx('Zusammengefasst')}</span>}
                      </p>
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant={isActive ? 'outline' : 'default'} onClick={() => {
                      if (isActive) window.open(viewHref('qr-code', veranstaltung?.record_id), '_blank');
                      else activate(i);
                    }}>
                      {isActive ? <IconQrcode size={16} className="mr-1 shrink-0" /> : <IconPlayerPlay size={16} className="mr-1 shrink-0" />}
                      {isActive ? tx('QR-Code zeigen') : tx('Aktivieren')}
                    </Button>
                    {summary ? (
                      <Button size="sm" variant="outline" asChild>
                        <a href={`#/ansicht/zusammenfassung?record=${summary.record_id}`} target="_blank" rel="noopener">
                          <IconFileText size={16} className="mr-1 shrink-0" />{tx('Zusammenfassen')}
                        </a>
                      </Button>
                    ) : crud.zusammenfassungen.canWrite ? (
                      <Button size="sm" variant="outline" onClick={() => crud.zusammenfassungen.openCreate({
                        interaktion: i.record_id,
                        erstellt_am: format(clock, "yyyy-MM-dd'T'HH:mm"),
                      })}>
                        <IconFileText size={16} className="mr-1 shrink-0" />{tx('Zusammenfassen')}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        }
      />
      {crud.surfaces}
    </div>
  );
}
