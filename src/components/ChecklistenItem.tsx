"use client";

import { useState } from "react";
import { formatDatum } from "@/lib/format";
import {
  LEERER_EINTRAG,
  STATUS_LABEL,
  STATUS_WERTE,
  fortschritt,
  gruppenStatus,
  listenEintraege,
  neueId,
  nummerFuer,
  sichtbareKnoten,
  type EintragDaten,
  type Eintraege,
  type Knoten,
  type ListenEintrag,
  type Status,
} from "@/lib/struktur";
import { DatumFeld } from "./Felder";
import { WertEingabe } from "./WertEingabe";

interface ItemProps {
  knoten: Knoten;
  nummer: string | null;
  eintraege: Eintraege;
  fehler: Record<string, string>;
  onAendern: (key: string, daten: EintragDaten) => void;
}

type ListenProps = Omit<ItemProps, "knoten" | "nummer"> & { knoten: Knoten[]; ebene: number };

export function ChecklistenListe({ knoten, ebene, ...rest }: ListenProps) {
  const sichtbar = sichtbareKnoten(knoten, rest.eintraege);
  if (sichtbar.length === 0) return null;
  return (
    <ul className={`item-liste ebene-${ebene}`}>
      {sichtbar.map(({ k, nummer }) => (
        <ChecklistenItem key={k.key} knoten={k} nummer={nummer} {...rest} />
      ))}
    </ul>
  );
}

function Titel({ nummer, k }: { nummer: string | null; k: Knoten }) {
  return (
    <div className="item-titel">
      {nummer && <span className="nr">{nummer}</span>}
      <span className="item-label">{k.label}</span>
    </div>
  );
}

function GruppenStatus({ k, eintraege }: { k: Knoten; eintraege: Eintraege }) {
  const status = gruppenStatus(k, eintraege);
  const f = fortschritt([{ ...k, gruppe: true, wenn: null }], eintraege);
  return (
    <span className={`gruppen-status ${status}`}>
      {status === "nicht_relevant" ? "nicht relevant" : `${f.erledigt} von ${f.relevant} erledigt`}
    </span>
  );
}

function ChecklistenItem({ knoten: k, nummer, eintraege, fehler, onAendern }: ItemProps) {
  const [detailsOffen, setDetailsOffen] = useState(false);
  const kinder = (
    <ChecklistenListe knoten={k.children} ebene={k.tiefe + 1} eintraege={eintraege} fehler={fehler} onAendern={onAendern} />
  );
  const hinweis = k.hinweis && <div className="item-hinweis">{k.hinweis}</div>;

  if (k.gruppe) {
    return (
      <li className={`item item-gruppe status-${gruppenStatus(k, eintraege)}`}>
        <div className="item-zeile">
          <Titel nummer={nummer} k={k} />
          <GruppenStatus k={k} eintraege={eintraege} />
        </div>
        {hinweis}
        {kinder}
      </li>
    );
  }

  const e = eintraege[k.key] ?? LEERER_EINTRAG;

  if (k.typ === "liste") {
    return (
      <li className={`item item-gruppe status-${gruppenStatus(k, eintraege)}`}>
        <div className="item-zeile">
          <Titel nummer={nummer} k={k} />
          {listenEintraege(e.wert).length > 0 && <GruppenStatus k={k} eintraege={eintraege} />}
        </div>
        {hinweis}
        <PunktListe
          k={k}
          eintraege={listenEintraege(e.wert)}
          onSpeichern={(liste) => onAendern(k.key, { ...e, wert: liste.length > 0 ? liste : null })}
        />
        {fehler[k.key] && <div className="item-fehler" role="alert">{fehler[k.key]}</div>}
        {kinder}
      </li>
    );
  }

  const setze = (patch: Partial<EintragDaten>) => onAendern(k.key, { ...e, ...patch });
  const setzeWert = (wert: unknown, erledigtVorschlagen = false) =>
    setze({ wert, ...(erledigtVorschlagen && e.status === "offen" ? { status: "erledigt" as Status } : {}) });

  return (
    <li className={`item status-${e.status}`}>
      <div className="item-zeile">
        <Titel nummer={nummer} k={k} />
        <div className="item-steuerung">
          <WertEingabe knoten={k} wert={e.wert} onWert={setzeWert} />
          <StatusAuswahl wert={e.status} onChange={(status) => setze({ status })} label={k.label} />
          <DetailsKnopf offen={detailsOffen} nurNotiz={k.typ === "datum"} hatDetails={!!(e.datum || e.notiz)} onClick={() => setDetailsOffen((o) => !o)} />
        </div>
      </div>
      {hinweis}
      <Details
        id={k.key}
        label={k.label}
        offen={detailsOffen}
        mitDatum={k.typ !== "datum"}
        datum={e.datum}
        notiz={e.notiz}
        onSetze={setze}
      />
      {fehler[k.key] && <div className="item-fehler" role="alert">{fehler[k.key]}</div>}
      {kinder}
    </li>
  );
}

/** Entries of a "liste" item inside a phase (e.g. Auflagen): each with its own text, status, date and note. */
function PunktListe({
  k,
  eintraege,
  onSpeichern,
}: {
  k: Knoten;
  eintraege: ListenEintrag[];
  onSpeichern: (liste: ListenEintrag[]) => void;
}) {
  // New entries stay local until they have a text.
  const [neu, setNeu] = useState<string[]>([]);
  const alle = [...eintraege, ...neu.map((id) => ({ id, text: "" }))];

  function aendere(id: string, patch: Partial<ListenEintrag>) {
    const vorhanden = eintraege.some((x) => x.id === id);
    if (!vorhanden) {
      if (!patch.text?.trim()) return;
      setNeu((n) => n.filter((x) => x !== id));
      onSpeichern([...eintraege, { id, text: "", status: "offen", datum: null, notiz: null, ...patch }]);
      return;
    }
    onSpeichern(eintraege.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  function entferne(eintrag: ListenEintrag) {
    if (!eintraege.some((x) => x.id === eintrag.id)) {
      setNeu((n) => n.filter((x) => x !== eintrag.id));
      return;
    }
    if (eintrag.text && !window.confirm(`«${eintrag.text}» entfernen?`)) return;
    onSpeichern(eintraege.filter((x) => x.id !== eintrag.id));
  }

  return (
    <div className={`item-liste ebene-${k.tiefe + 1}`}>
      <ul className="item-liste">
        {alle.map((eintrag, i) => (
          <PunktZeile
            key={eintrag.id}
            eintrag={eintrag}
            nummer={nummerFuer(i + 1, k.ebene + 1)}
            label={k.label}
            onAendern={(patch) => aendere(eintrag.id, patch)}
            onEntfernen={() => entferne(eintrag)}
          />
        ))}
      </ul>
      <div className="item-zeile">
        <button type="button" className="btn" onClick={() => setNeu((n) => [...n, neueId()])}>
          + {k.hinzufuegen ?? "Eintrag hinzufügen"}
        </button>
      </div>
    </div>
  );
}

function PunktZeile({
  eintrag,
  nummer,
  label,
  onAendern,
  onEntfernen,
}: {
  eintrag: ListenEintrag;
  nummer: string;
  label: string;
  onAendern: (patch: Partial<ListenEintrag>) => void;
  onEntfernen: () => void;
}) {
  const [text, setText] = useState(eintrag.text);
  const [detailsOffen, setDetailsOffen] = useState(false);
  const status = eintrag.status ?? "offen";

  return (
    <li className={`item status-${status}`}>
      <div className="item-zeile">
        <div className="item-titel">
          <span className="nr">{nummer}</span>
          <input
            type="text"
            className="punkt-text"
            aria-label={`${label} ${nummer}`}
            placeholder="Bezeichnung"
            autoFocus={!eintrag.text}
            value={text}
            onChange={(ev) => setText(ev.target.value)}
            onBlur={() => text.trim() !== eintrag.text && onAendern({ text: text.trim() })}
          />
        </div>
        <div className="item-steuerung">
          <StatusAuswahl wert={status} onChange={(s) => onAendern({ status: s })} label={eintrag.text || label} />
          <DetailsKnopf offen={detailsOffen} nurNotiz={false} hatDetails={!!(eintrag.datum || eintrag.notiz)} onClick={() => setDetailsOffen((o) => !o)} />
          <button type="button" className="btn btn-text" title="Entfernen" aria-label={`${eintrag.text || label} entfernen`} onClick={onEntfernen}>
            ✕
          </button>
        </div>
      </div>
      <Details
        id={eintrag.id}
        label={eintrag.text || label}
        offen={detailsOffen}
        mitDatum
        datum={eintrag.datum ?? null}
        notiz={eintrag.notiz ?? null}
        onSetze={(patch) => onAendern(patch)}
      />
    </li>
  );
}

function DetailsKnopf({
  offen,
  nurNotiz,
  hatDetails,
  onClick,
}: {
  offen: boolean;
  nurNotiz: boolean;
  hatDetails: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="btn btn-text klein details-knopf"
      aria-expanded={offen}
      onClick={onClick}
      title={nurNotiz ? "Notiz" : "Datum und Notiz"}
    >
      {nurNotiz ? "Notiz" : "Datum/Notiz"} {offen ? "▴" : "▾"}
      {hatDetails && !offen && <span style={{ color: "var(--akzent)" }}>•</span>}
    </button>
  );
}

function Details({
  id,
  label,
  offen,
  mitDatum,
  datum,
  notiz,
  onSetze,
}: {
  id: string;
  label: string;
  offen: boolean;
  mitDatum: boolean;
  datum: string | null;
  notiz: string | null;
  onSetze: (patch: { datum?: string | null; notiz?: string | null }) => void;
}) {
  if (!offen) {
    if (!datum && !notiz) return null;
    return (
      <div className="item-notiz-vorschau">
        {datum && mitDatum && formatDatum(datum)}
        {datum && mitDatum && notiz && " · "}
        {notiz}
      </div>
    );
  }
  return (
    <div className="item-details">
      {mitDatum && (
        <div className="feld">
          <span className="feld-label">Datum</span>
          <DatumFeld wert={datum} label={`Datum ${label}`} onChange={(d) => onSetze({ datum: d })} />
        </div>
      )}
      <div className="feld" style={mitDatum ? undefined : { gridColumn: "1 / -1" }}>
        <label htmlFor={`notiz-${id}`}>Notiz</label>
        <NotizFeld id={`notiz-${id}`} wert={notiz} onSpeichern={(n) => onSetze({ notiz: n })} />
      </div>
    </div>
  );
}

function StatusAuswahl({ wert, onChange, label }: { wert: Status; onChange: (s: Status) => void; label: string }) {
  return (
    <span className="seg status" role="group" aria-label={`Status ${label}`}>
      {STATUS_WERTE.map((s) => (
        <button
          key={s}
          type="button"
          data-wert={s}
          aria-pressed={wert === s}
          onClick={() => wert !== s && onChange(s)}
        >
          {STATUS_LABEL[s]}
        </button>
      ))}
    </span>
  );
}

function NotizFeld({ id, wert, onSpeichern }: { id: string; wert: string | null; onSpeichern: (n: string | null) => void }) {
  const [text, setText] = useState(wert ?? "");
  return (
    <textarea
      id={id}
      rows={2}
      placeholder="Notiz hinzufügen …"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const neu = text.trim() || null;
        if (neu !== (wert ?? null)) onSpeichern(neu);
      }}
    />
  );
}
