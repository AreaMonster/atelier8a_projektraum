"use client";

// Inputs for the value of an item, by type. Text inputs save on blur; buttons save immediately.

import { useState } from "react";
import { EINHEIT, parseZahl, zahlFuerEingabe } from "@/lib/format";
import {
  listenEintraege,
  neueId,
  type Datumsbereich,
  type Fachplaner,
  type Knoten,
  type ListenEintrag,
} from "@/lib/struktur";
import { DatumFeld, EinheitEingabe, JaNeinAuswahl } from "./Felder";

export type WertSetzen = (w: unknown, erledigtVorschlagen?: boolean) => void;

export function WertEingabe({ knoten, wert, onWert }: { knoten: Knoten; wert: unknown; onWert: WertSetzen }) {
  switch (knoten.typ) {
    case "janein":
      return (
        <JaNeinAuswahl
          wert={typeof wert === "boolean" ? wert : null}
          label={knoten.label}
          onChange={(w) => onWert(w, w === true)}
        />
      );
    case "text":
      return <TextWert wert={typeof wert === "string" ? wert : ""} label={knoten.label} onWert={onWert} />;
    case "textlang":
      return <TextlangWert wert={typeof wert === "string" ? wert : ""} label={knoten.label} onWert={onWert} />;
    case "zahl":
    case "m":
    case "m3":
    case "chf":
      return <ZahlWert knoten={knoten} wert={typeof wert === "number" ? wert : null} onWert={onWert} />;
    case "datum":
      return (
        <DatumFeld
          wert={typeof wert === "string" ? wert : null}
          label={knoten.label}
          onChange={(iso) => onWert(iso, !!iso)}
        />
      );
    case "datumsbereich": {
      const b = (wert as Datumsbereich | null) ?? { von: null, bis: null };
      const setze = (neu: Datumsbereich) => onWert(neu.von || neu.bis ? neu : null);
      return (
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <DatumFeld wert={b.von} label="von" onChange={(von) => setze({ ...b, von })} />
          <span className="leise">–</span>
          <DatumFeld wert={b.bis} label="bis" onChange={(bis) => setze({ ...b, bis })} />
        </span>
      );
    }
    case "fachplaner":
      return <FachplanerWert wert={(wert as Fachplaner | null) ?? null} onWert={onWert} />;
    case "auswahl":
      return <AuswahlWert knoten={knoten} wert={typeof wert === "string" ? wert : null} onWert={onWert} />;
    case "liste":
      return <ListeWert knoten={knoten} wert={listenEintraege(wert)} onWert={onWert} />;
    default:
      return null;
  }
}

function TextWert({ wert, label, onWert }: { wert: string; label: string; onWert: WertSetzen }) {
  const [text, setText] = useState(wert);
  return (
    <input
      type="text"
      className="wert-feld breit"
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text.trim() !== wert && onWert(text.trim() || null)}
    />
  );
}

function TextlangWert({ wert, label, onWert }: { wert: string; label: string; onWert: WertSetzen }) {
  const [text, setText] = useState(wert);
  return (
    <textarea
      className="wert-lang"
      aria-label={label}
      rows={Math.max(3, text.split("\n").length + 1)}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text.trim() !== wert && onWert(text.trim() || null)}
    />
  );
}

function ZahlWert({ knoten, wert, onWert }: { knoten: Knoten; wert: number | null; onWert: WertSetzen }) {
  const [text, setText] = useState(zahlFuerEingabe(wert));
  const [ungueltig, setUngueltig] = useState(false);
  return (
    <span className="wert-feld">
      <EinheitEingabe
        einheit={EINHEIT[knoten.typ]}
        vorne={knoten.typ === "chf"}
        aria-label={knoten.label}
        aria-invalid={ungueltig || undefined}
        title={ungueltig ? "Bitte eine gültige Zahl eingeben." : undefined}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const n = parseZahl(text);
          if (n === undefined || (n !== null && n < 0)) {
            setUngueltig(true);
            return;
          }
          setUngueltig(false);
          setText(zahlFuerEingabe(n));
          if (n !== wert) onWert(n);
        }}
      />
      {ungueltig && <span className="feld-fehler" style={{ display: "block" }}>Ungültige Zahl.</span>}
    </span>
  );
}

function FachplanerWert({ wert, onWert }: { wert: Fachplaner | null; onWert: WertSetzen }) {
  const [fp, setFp] = useState<Fachplaner>(wert ?? { firma: "", kontakt: "" });
  function speichern() {
    const firma = fp.firma.trim();
    const kontakt = fp.kontakt.trim();
    if (firma === (wert?.firma ?? "") && kontakt === (wert?.kontakt ?? "")) return;
    onWert(firma || kontakt ? { firma, kontakt } : null);
  }
  return (
    <span className="fachplaner-felder">
      <input
        type="text"
        placeholder="Name / Firma"
        aria-label="Name / Firma"
        value={fp.firma}
        onChange={(e) => setFp({ ...fp, firma: e.target.value })}
        onBlur={speichern}
      />
      <input
        type="text"
        placeholder="Kontakt"
        aria-label="Kontakt"
        value={fp.kontakt}
        onChange={(e) => setFp({ ...fp, kontakt: e.target.value })}
        onBlur={speichern}
      />
    </span>
  );
}

/**
 * Choice: segmented buttons for up to four options, otherwise a dropdown.
 * With "andere", an extra option reveals a free-text field; the text itself is stored as the value.
 */
function AuswahlWert({ knoten, wert, onWert }: { knoten: Knoten; wert: string | null; onWert: WertSetzen }) {
  const istAndere = wert !== null && !knoten.optionen.includes(wert);
  const [andereOffen, setAndereOffen] = useState(istAndere);
  const [andereText, setAndereText] = useState(istAndere ? wert : "");

  function waehle(option: string | null) {
    setAndereOffen(false);
    onWert(option === wert ? null : option);
  }

  const andereFeld = andereOffen && (
    <input
      type="text"
      className="wert-feld breit"
      aria-label={`${knoten.label}: andere`}
      placeholder="andere, bitte angeben"
      autoFocus={!istAndere}
      value={andereText}
      onChange={(e) => setAndereText(e.target.value)}
      onBlur={() => {
        const neu = andereText.trim() || null;
        if (neu !== (istAndere ? wert : null)) onWert(neu);
      }}
    />
  );

  if (knoten.optionen.length <= 4) {
    return (
      <span className="auswahl">
        <span className="seg" role="group" aria-label={knoten.label}>
          {knoten.optionen.map((o) => (
            <button key={o} type="button" aria-pressed={!andereOffen && wert === o} onClick={() => waehle(o)}>
              {o}
            </button>
          ))}
          {knoten.andere && (
            <button
              type="button"
              aria-pressed={andereOffen}
              onClick={() => {
                if (andereOffen) waehle(null);
                else setAndereOffen(true);
              }}
            >
              andere
            </button>
          )}
        </span>
        {andereFeld}
      </span>
    );
  }

  return (
    <span className="auswahl">
      <select
        className="wert-feld breit"
        aria-label={knoten.label}
        value={andereOffen ? "__andere" : (wert ?? "")}
        onChange={(e) => {
          if (e.target.value === "__andere") setAndereOffen(true);
          else waehle(e.target.value || null);
        }}
      >
        <option value="">– bitte wählen –</option>
        {knoten.optionen.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
        {knoten.andere && <option value="__andere">andere …</option>}
      </select>
      {andereFeld}
    </span>
  );
}

/** Free list of text entries (e.g. further wishes). Empty entries are not saved. */
function ListeWert({ knoten, wert, onWert }: { knoten: Knoten; wert: ListenEintrag[]; onWert: WertSetzen }) {
  const [eintraege, setEintraege] = useState<ListenEintrag[]>(wert);

  function speichern(neu: ListenEintrag[]) {
    const gefuellt = neu.filter((e) => e.text.trim()).map((e) => ({ ...e, text: e.text.trim() }));
    onWert(gefuellt.length > 0 ? gefuellt : null);
  }

  return (
    <div className="liste">
      {eintraege.map((e, i) => (
        <div className="liste-zeile" key={e.id}>
          <input
            type="text"
            aria-label={`${knoten.label} ${i + 1}`}
            autoFocus={!e.text && i === eintraege.length - 1}
            value={e.text}
            onChange={(ev) => setEintraege(eintraege.map((x) => (x.id === e.id ? { ...x, text: ev.target.value } : x)))}
            onBlur={() => speichern(eintraege)}
          />
          <button
            type="button"
            className="btn btn-text"
            title="Entfernen"
            aria-label={`${knoten.label} ${i + 1} entfernen`}
            onClick={() => {
              const neu = eintraege.filter((x) => x.id !== e.id);
              setEintraege(neu);
              speichern(neu);
            }}
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn"
        onClick={() => setEintraege([...eintraege, { id: neueId(), text: "" }])}
      >
        + {knoten.hinzufuegen ?? "Eintrag hinzufügen"}
      </button>
    </div>
  );
}
