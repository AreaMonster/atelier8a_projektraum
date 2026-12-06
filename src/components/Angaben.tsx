"use client";

// Editable value section (art "direkt"), e.g. Projektgrundlagen or Nutzungsvereinbarung.
// Top-level items are blocks with a heading; their children are label/input rows.

import { LEERER_EINTRAG, sichtbareKnoten, type EintragDaten, type Eintraege, type Knoten } from "@/lib/struktur";
import { WertEingabe } from "./WertEingabe";

interface Props {
  knoten: Knoten[];
  eintraege: Eintraege;
  fehler: Record<string, string>;
  onAendern: (key: string, daten: EintragDaten) => void;
}

export function AngabenAbschnitt({ knoten, ...rest }: Props) {
  return (
    <div className="angaben">
      {sichtbareKnoten(knoten, rest.eintraege).map(({ k, nummer }) => (
        <section key={k.key} className="angaben-block">
          <h3 className="angaben-titel">
            {nummer && <span className="nr">{nummer}</span>}
            {k.label}
          </h3>
          {k.hinweis && <p className="angaben-hinweis">{k.hinweis}</p>}
          {k.children.length > 0 ? (
            sichtbareKnoten(k.children, rest.eintraege).map(({ k: c, nummer: n }) => (
              <AngabeFeld key={c.key} k={c} nummer={n} {...rest} />
            ))
          ) : (
            <Eingabe k={k} {...rest} />
          )}
        </section>
      ))}
    </div>
  );
}

function AngabeFeld({ k, nummer, ...rest }: Omit<Props, "knoten"> & { k: Knoten; nummer: string | null }) {
  const lang = k.typ === "textlang" || k.typ === "liste";
  return (
    <div className={lang ? "angaben-feld angaben-feld-lang" : "angaben-feld"}>
      <div>
        <div className="angaben-label">
          {nummer && <span className="nr">{nummer}</span>}
          <span>{k.label}</span>
        </div>
        {k.hinweis && <p className="angaben-hinweis">{k.hinweis}</p>}
      </div>
      <Eingabe k={k} {...rest} />
    </div>
  );
}

function Eingabe({ k, eintraege, fehler, onAendern }: Omit<Props, "knoten"> & { k: Knoten }) {
  const e = eintraege[k.key] ?? LEERER_EINTRAG;
  return (
    <div>
      <WertEingabe knoten={k} wert={e.wert} onWert={(wert) => onAendern(k.key, { ...e, wert })} />
      {fehler[k.key] && <div className="feld-fehler" role="alert">{fehler[k.key]}</div>}
    </div>
  );
}
