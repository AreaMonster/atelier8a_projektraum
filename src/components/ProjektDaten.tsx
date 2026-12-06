// Read-only display of Stammdaten, Raumprogramm, Eckdaten and other value sections (also used in print view).

import type { Raum } from "@prisma/client";
import { formatFlaeche, wertAlsText } from "@/lib/format";
import type { ProjektMitDaten } from "@/lib/projekte";
import { listenEintraege, raeumeNachGeschoss, sichtbareKnoten, type Eintraege, type Knoten } from "@/lib/struktur";

function Feld({ titel, wert }: { titel: string; wert: string }) {
  return (
    <div className="daten-feld">
      <dt>{titel}</dt>
      <dd>{wert || <span className="daten-leer">–</span>}</dd>
    </div>
  );
}

export function Stammdaten({ p }: { p: Omit<ProjektMitDaten, "eintraege"> }) {
  return (
    <>
      <dl className="daten-raster" style={{ margin: 0 }}>
        <Feld titel="Projektnummer" wert={p.projektnummer} />
        <Feld titel="Projektname" wert={p.projektname} />
        <Feld titel="Parzellen Nr." wert={p.parzellenNr} />
        <Feld titel="Objektart" wert={p.objektart} />
        <Feld titel="Objektadresse" wert={p.objektadresse} />
      </dl>
      <h3 className="untertitel-klein">Bauherrschaft</h3>
      <dl className="daten-raster" style={{ margin: 0 }}>
        <Feld titel="Name, Vorname" wert={[p.bhName, p.bhVorname].filter(Boolean).join(", ")} />
        <Feld titel="Adresse" wert={p.bhAdresse} />
        <Feld titel="Telefon" wert={p.bhTelefon} />
        <Feld titel="Mail" wert={p.bhMail} />
      </dl>
      <h3 className="untertitel-klein">Raumprogramm</h3>
      <Raumprogramm raeume={p.raeume} />
    </>
  );
}

const summe = (raeume: Raum[]) => raeume.reduce((s, r) => s + (r.flaecheM2 ?? 0), 0);

export function Raumprogramm({ raeume }: { raeume: Raum[] }) {
  if (raeume.length === 0) return <p className="leise" style={{ margin: 0 }}>Kein Raumprogramm erfasst.</p>;
  const total = summe(raeume);
  const geschosse = raeumeNachGeschoss(raeume);
  // Without any floor entered, the table looks as before (no floor headings).
  const mitGeschossen = geschosse.some((g) => g.geschoss !== "");
  return (
    <table className="raum-tabelle">
      <thead>
        <tr>
          <th>Raum</th>
          <th className="zahl">Fläche</th>
        </tr>
      </thead>
      <tbody>
        {/* Flat list of keyed rows: keyed Fragments lose their key when rendered on the server. */}
        {geschosse.flatMap((g) => [
          ...(mitGeschossen
            ? [
                <tr key={`geschoss-${g.geschoss}`} className="raum-geschoss">
                  <td>{g.geschoss || "ohne Geschoss"}</td>
                  <td className="zahl">{formatFlaeche(summe(g.raeume))}</td>
                </tr>,
              ]
            : []),
          ...g.raeume.map((r) => (
            <tr key={r.id} className={mitGeschossen ? "raum-eingerueckt" : undefined}>
              <td>{r.bezeichnung}</td>
              <td className="zahl">{r.flaecheM2 !== null ? formatFlaeche(r.flaecheM2) : "–"}</td>
            </tr>
          )),
        ])}
      </tbody>
      <tfoot>
        <tr>
          <td>Total</td>
          <td className="zahl">{formatFlaeche(total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function EckdatenListe({ knoten, eintraege }: { knoten: Knoten[]; eintraege: Eintraege }) {
  return (
    <ul className="eck-liste">
      {knoten.map((k) => (
        <EckZeile key={k.key} k={k} eintraege={eintraege} />
      ))}
    </ul>
  );
}

function EckZeile({ k, eintraege }: { k: Knoten; eintraege: Eintraege }) {
  const text = wertAlsText(k.typ, eintraege[k.key]?.wert);
  return (
    <>
      <li className="eck-zeile">
        <span style={{ display: "flex", alignItems: "baseline", paddingLeft: `${k.tiefe * 2.2}em` }}>
          {k.nummer && <span className="nr">{k.nummer}</span>}
          <span>{k.label}</span>
        </span>
        <span className="eck-wert">{text || <span className="daten-leer">–</span>}</span>
      </li>
      {k.children.map((c) => (
        <EckZeile key={c.key} k={c} eintraege={eintraege} />
      ))}
    </>
  );
}

/** Read-only view of a section with art "direkt" (print view). */
export function AngabenAnsicht({ knoten, eintraege }: { knoten: Knoten[]; eintraege: Eintraege }) {
  return (
    <>
      {sichtbareKnoten(knoten, eintraege).map(({ k, nummer }) => (
        <div key={k.key} className="angaben-block">
          <h3 className="untertitel-klein">
            {nummer && <span className="nr">{nummer}</span>}
            {k.label}
          </h3>
          {k.children.length > 0 ? (
            <ul className="eck-liste">
              {sichtbareKnoten(k.children, eintraege).map(({ k: c, nummer: n }) => (
                <AngabeZeile key={c.key} k={c} nummer={n} eintraege={eintraege} />
              ))}
            </ul>
          ) : (
            <AngabeWert k={k} eintraege={eintraege} />
          )}
        </div>
      ))}
    </>
  );
}

function AngabeZeile({ k, nummer, eintraege }: { k: Knoten; nummer: string | null; eintraege: Eintraege }) {
  const lang = k.typ === "textlang" || k.typ === "liste";
  return (
    <li className={lang ? "eck-zeile eck-zeile-lang" : "eck-zeile"}>
      <span style={{ display: "flex", alignItems: "baseline" }}>
        {nummer && <span className="nr">{nummer}</span>}
        <span>{k.label}</span>
      </span>
      <AngabeWert k={k} eintraege={eintraege} />
    </li>
  );
}

function AngabeWert({ k, eintraege }: { k: Knoten; eintraege: Eintraege }) {
  const wert = eintraege[k.key]?.wert;
  if (k.typ === "liste") {
    const liste = listenEintraege(wert);
    if (liste.length === 0) return <span className="daten-leer">–</span>;
    return (
      <ul className="angaben-liste">
        {liste.map((e) => (
          <li key={e.id}>{e.text}</li>
        ))}
      </ul>
    );
  }
  const text = wertAlsText(k.typ, wert);
  const klasse = k.typ === "textlang" ? "angaben-text" : "eck-wert";
  return <span className={klasse}>{text || <span className="daten-leer">–</span>}</span>;
}
