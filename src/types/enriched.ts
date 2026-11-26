import type { Abschlussbewertungen, Feedbacks, Interaktionen, Veranstaltungen, Zusammenfassungen } from './app';

export type EnrichedInteraktionen = Interaktionen & {
  veranstaltungName: string;
};

export type EnrichedVeranstaltungen = Veranstaltungen & {
  aktive_interaktionName: string;
};

export type EnrichedFeedbacks = Feedbacks & {
  interaktionName: string;
};

export type EnrichedZusammenfassungen = Zusammenfassungen & {
  interaktionName: string;
};

export type EnrichedAbschlussbewertungen = Abschlussbewertungen & {
  veranstaltungName: string;
};
