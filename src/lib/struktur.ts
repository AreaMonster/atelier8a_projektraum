// Pure helpers for the checklist structure (usable on server and client).

export const ITEM_TYPEN = [
  "checkliste",
  "janein",
  "text",
  "textlang",
  "zahl",
  "m",
  "m3",
  "chf",
  "datum",
  "datumsbereich",
  "fachplaner",
  "auswahl",
  "liste",
] as const;
export type ItemTyp = (typeof ITEM_TYPEN)[number];

/**
 * phase:    checklist with status per item, counts towards progress
 * formular: values only, edited in the project form (Eckdaten)
 * direkt:   values only, edited directly on the project page
 */
export const ABSCHNITT_ARTEN = ["phase", "formular", "direkt"] as const;
export type AbschnittArt = (typeof ABSCHNITT_ARTEN)[number];

export const STATUS_WERTE = ["offen", "erledigt", "nicht_relevant"] as const;
export type Status = (typeof STATUS_WERTE)[number];

export const STATUS_LABEL: Record<Status, string> = {
  offen: "offen",
  erledigt: "erledigt",
  nicht_relevant: "nicht relevant",
};

export const OBJEKTARTEN = ["Neubau", "Anbau", "Umbau", "Sanierung"] as const;

/** Show an item only when another item has one of the given values. */
export interface Bedingung {
  key: string;
  ist: string | string[];
}

/** Shape of an item in config/checkliste.json */
export interface ConfigItem {
  key: string;
  label: string;
  typ?: ItemTyp;
  gruppe?: boolean;
  nummeriert?: boolean;
  hinweis?: string;
  optionen?: string[];
  andere?: boolean;
  hinzufuegen?: string;
  wenn?: Bedingung;
  children?: ConfigItem[];
}

export interface ConfigAbschnitt {
  key: string;
  titel: string;
  art: AbschnittArt;
  items: ConfigItem[];
}

export interface Knoten {
  key: string;
  label: string;
  typ: ItemTyp;
  gruppe: boolean;
  nummeriert: boolean;
  /** Numbering level (1. → a. → i.); unnumbered headings do not add a level. */
  ebene: number;
  /** Number when every item is visible; use sichtbareKnoten() for the displayed one. */
  nummer: string | null;
  /** Visual indentation level. */
  tiefe: number;
  hinweis: string | null;
  optionen: string[];
  andere: boolean;
  hinzufuegen: string | null;
  wenn: { key: string; ist: string[] } | null;
  children: Knoten[];
}

export interface Abschnitt {
  key: string;
  titel: string;
  art: AbschnittArt;
  phase: boolean;
  knoten: Knoten[];
}

export interface Fachplaner {
  firma: string;
  kontakt: string;
}

export interface Datumsbereich {
  von: string | null;
  bis: string | null;
}

/** One entry of a "liste" item (e.g. an Auflage). Status/date/note are only used in phases. */
export interface ListenEintrag {
  id: string;
  text: string;
  status?: Status;
  datum?: string | null;
  notiz?: string | null;
}

export interface EintragDaten {
  status: Status;
  datum: string | null;
  notiz: string | null;
  wert: unknown;
}

export type Eintraege = Record<string, EintragDaten>;

export const LEERER_EINTRAG: EintragDaten = { status: "offen", datum: null, notiz: null, wert: null };

// ---------------------------------------------------------------------------
// Numbering: 1. → a. → i. → 1. → a. …

const ROEMISCH: [number, string][] = [
  [1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"],
  [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
];

function roemisch(n: number): string {
  let s = "";
  for (const [wert, zeichen] of ROEMISCH) {
    while (n >= wert) {
      s += zeichen;
      n -= wert;
    }
  }
  return s;
}

function buchstabe(n: number): string {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(97 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function nummerFuer(position: number, ebene: number): string {
  switch (ebene % 3) {
    case 0:
      return `${position}.`;
    case 1:
      return `${buchstabe(position)}.`;
    default:
      return `${roemisch(position)}.`;
  }
}

function baueKnoten(items: ConfigItem[], tiefe: number, ebene: number): Knoten[] {
  let position = 0;
  return items.map((item) => {
    const nummeriert = item.nummeriert !== false;
    if (nummeriert) position++;
    return {
      key: item.key,
      label: item.label,
      typ: item.typ ?? "checkliste",
      gruppe: item.gruppe === true,
      nummeriert,
      ebene,
      nummer: nummeriert ? nummerFuer(position, ebene) : null,
      tiefe,
      hinweis: item.hinweis ?? null,
      optionen: item.optionen ?? [],
      andere: item.andere === true,
      hinzufuegen: item.hinzufuegen ?? null,
      wenn: item.wenn ? { key: item.wenn.key, ist: [item.wenn.ist].flat() } : null,
      children: baueKnoten(item.children ?? [], tiefe + 1, nummeriert ? ebene + 1 : ebene),
    };
  });
}

export function baueStruktur(abschnitte: ConfigAbschnitt[]): Abschnitt[] {
  return abschnitte.map((a) => ({
    key: a.key,
    titel: a.titel,
    art: a.art,
    phase: a.art === "phase",
    knoten: baueKnoten(a.items, 0, 0),
  }));
}

export function alleKnoten(knoten: Knoten[]): Knoten[] {
  return knoten.flatMap((k) => [k, ...alleKnoten(k.children)]);
}

export function phasenTitel(a: Abschnitt): string {
  return a.phase ? `Phase: ${a.titel}` : a.titel;
}

// ---------------------------------------------------------------------------
// Conditions

/** An item with a condition is shown when the referenced value matches – or while it is still empty. */
export function sichtbar(k: Knoten, e: Eintraege): boolean {
  if (!k.wenn) return true;
  const wert = e[k.wenn.key]?.wert;
  if (wert === null || wert === undefined || wert === "") return true;
  return k.wenn.ist.includes(String(wert));
}

/** Visible items with their displayed number (hidden items do not leave gaps). */
export function sichtbareKnoten(knoten: Knoten[], e: Eintraege): { k: Knoten; nummer: string | null }[] {
  let position = 0;
  return knoten
    .filter((k) => sichtbar(k, e))
    .map((k) => ({ k, nummer: k.nummeriert ? nummerFuer(++position, k.ebene) : null }));
}

export function listenEintraege(wert: unknown): ListenEintrag[] {
  return Array.isArray(wert) ? (wert as ListenEintrag[]) : [];
}

/** Short id for list entries (crypto.randomUUID is unavailable on plain http in the office network). */
export function neueId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------------------------------------------------------------------------
// Progress

export interface Fortschritt {
  erledigt: number;
  relevant: number;
  gesamt: number;
  prozent: number;
}

function zaehleStatus(status: Status, acc: Fortschritt) {
  acc.gesamt++;
  if (status !== "nicht_relevant") acc.relevant++;
  if (status === "erledigt") acc.erledigt++;
}

function zaehle(knoten: Knoten[], e: Eintraege, acc: Fortschritt) {
  for (const k of knoten) {
    if (!sichtbar(k, e)) continue;
    if (k.typ === "liste") {
      // Each entry counts on its own; the list itself is a heading.
      for (const eintrag of listenEintraege(e[k.key]?.wert)) zaehleStatus(eintrag.status ?? "offen", acc);
    } else if (!k.gruppe) {
      // Group headings are not counted themselves, only their sub-items.
      zaehleStatus(e[k.key]?.status ?? "offen", acc);
    }
    zaehle(k.children, e, acc);
  }
}

function mitProzent(f: Omit<Fortschritt, "prozent">): Fortschritt {
  let prozent: number;
  if (f.relevant > 0) prozent = Math.round((f.erledigt / f.relevant) * 100);
  else prozent = f.gesamt > 0 ? 100 : 0;
  return { ...f, prozent };
}

export function fortschritt(knoten: Knoten[], e: Eintraege): Fortschritt {
  const acc = { erledigt: 0, relevant: 0, gesamt: 0, prozent: 0 };
  zaehle(knoten, e, acc);
  return mitProzent(acc);
}

export function gesamtFortschritt(struktur: Abschnitt[], e: Eintraege): Fortschritt {
  const acc = { erledigt: 0, relevant: 0, gesamt: 0, prozent: 0 };
  for (const a of struktur) if (a.phase) zaehle(a.knoten, e, acc);
  return mitProzent(acc);
}

/** Derived status of a group heading or a list. */
export function gruppenStatus(k: Knoten, e: Eintraege): Status {
  const f = fortschritt([{ ...k, gruppe: true, wenn: null }], e);
  if (f.gesamt === 0) return "offen";
  if (f.relevant === 0) return "nicht_relevant";
  return f.erledigt === f.relevant ? "erledigt" : "offen";
}

/** First phase that is not complete; "Abgeschlossen" if all are. */
export function aktuellePhase(struktur: Abschnitt[], e: Eintraege): string {
  for (const a of struktur) {
    if (a.phase && fortschritt(a.knoten, e).prozent < 100) return a.titel;
  }
  return "Abgeschlossen";
}

// ---------------------------------------------------------------------------
// Raumprogramm by floor

/** Suggestions for the floor field; any other text is allowed too. */
export const GESCHOSSE = ["UG", "EG", "OG", "1. OG", "2. OG", "3. OG", "DG"];

/** Sort key: 2. UG < UG < EG < OG / 1. OG < 2. OG < … < DG < other < without floor. */
function geschossRang(g: string): number {
  const s = g.trim().toUpperCase();
  if (s === "") return 10000;
  let m = /^(\d+)\.?\s*UG$/.exec(s);
  if (m) return -Number(m[1]);
  if (s === "UG" || s === "KG") return -1;
  if (s === "EG") return 0;
  if (s === "OG") return 1;
  m = /^(\d+)\.?\s*OG$/.exec(s);
  if (m) return Number(m[1]);
  if (s === "DG") return 1000;
  return 5000;
}

/** Groups rooms by floor in building order, keeping the entered order within a floor. */
export function raeumeNachGeschoss<R extends { geschoss: string }>(raeume: R[]): { geschoss: string; raeume: R[] }[] {
  const gruppen = new Map<string, R[]>();
  for (const r of raeume) {
    const g = r.geschoss.trim();
    gruppen.set(g, [...(gruppen.get(g) ?? []), r]);
  }
  return [...gruppen.entries()]
    .sort(([a], [b]) => geschossRang(a) - geschossRang(b))
    .map(([geschoss, rs]) => ({ geschoss, raeume: rs }));
}
