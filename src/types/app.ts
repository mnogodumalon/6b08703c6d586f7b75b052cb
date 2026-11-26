// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Interaktionen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    veranstaltung?: RecordUrl; // applookup -> URL zu 'Veranstaltungen' Record
    reihenfolge?: number;
    frage?: string;
    erlaeuterung?: string;
    vorprompt?: string;
    endprompt?: string;
  };
}

export interface Veranstaltungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    ort?: string;
    beschreibung?: string;
    aktive_interaktion?: RecordUrl; // applookup -> URL zu 'Interaktionen' Record
  };
}

export interface Feedbacks {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    interaktion?: RecordUrl; // applookup -> URL zu 'Interaktionen' Record
    kuerzel?: string;
    feedbacktext?: string;
    absende_id?: string;
  };
}

export interface Zusammenfassungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    erstellt_am?: string; // Format: YYYY-MM-DD oder ISO String
    gesamttext?: string;
    ki_antwort?: string;
    interaktion?: RecordUrl; // applookup -> URL zu 'Interaktionen' Record
  };
}

export interface Abschlussbewertungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    kuerzel?: string;
    besonders_toll?: string;
    verbesserung?: string;
    referenzstatement?: string;
    email?: string;
    einwilligung?: boolean;
    veranstaltung?: RecordUrl; // applookup -> URL zu 'Veranstaltungen' Record
  };
}

export const APP_IDS = {
  INTERAKTIONEN: '6b0870229a9f5b0ee86f5fc8',
  VERANSTALTUNGEN: '6b0870279e711bbe9c9df8d1',
  FEEDBACKS: '6b087028be093d9788ffc659',
  ZUSAMMENFASSUNGEN: '6b08702847b6b2c58a4d3a5d',
  ABSCHLUSSBEWERTUNGEN: '6b08702960b4b1af05ed743e',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'interaktionen': {
    'veranstaltung': 'applookup/select',
    'reihenfolge': 'number',
    'frage': 'string/textarea',
    'erlaeuterung': 'string/textarea',
    'vorprompt': 'string/textarea',
    'endprompt': 'string/textarea',
  },
  'veranstaltungen': {
    'titel': 'string/text',
    'datum': 'date/datetimeminute',
    'ort': 'string/text',
    'beschreibung': 'string/textarea',
    'aktive_interaktion': 'applookup/select',
  },
  'feedbacks': {
    'interaktion': 'applookup/select',
    'kuerzel': 'string/text',
    'feedbacktext': 'string/textarea',
    'absende_id': 'string/text',
  },
  'zusammenfassungen': {
    'erstellt_am': 'date/datetimeminute',
    'gesamttext': 'string/textarea',
    'ki_antwort': 'string/textarea',
    'interaktion': 'applookup/select',
  },
  'abschlussbewertungen': {
    'kuerzel': 'string/text',
    'besonders_toll': 'string/textarea',
    'verbesserung': 'string/textarea',
    'referenzstatement': 'string/textarea',
    'email': 'string/email',
    'einwilligung': 'bool',
    'veranstaltung': 'applookup/select',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
  'interaktionen': [
    { field: 'aktive_interaktion', entity: 'veranstaltungen' },
    { field: 'interaktion', entity: 'feedbacks' },
    { field: 'interaktion', entity: 'zusammenfassungen' },
  ],
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateInteraktionen = StripLookup<Interaktionen['fields']>;
export type CreateVeranstaltungen = StripLookup<Veranstaltungen['fields']>;
export type CreateFeedbacks = StripLookup<Feedbacks['fields']>;
export type CreateZusammenfassungen = StripLookup<Zusammenfassungen['fields']>;
export type CreateAbschlussbewertungen = StripLookup<Abschlussbewertungen['fields']>;