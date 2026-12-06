"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { eintragSpeichern } from "@/lib/actions";
import type { ProjektMitDaten } from "@/lib/projekte";
import {
  aktuellePhase,
  alleKnoten,
  fortschritt,
  gesamtFortschritt,
  phasenTitel,
  sichtbar,
  type Abschnitt,
  type EintragDaten,
  type Eintraege,
} from "@/lib/struktur";
import { AngabenAbschnitt } from "./Angaben";
import { ChecklistenListe } from "./ChecklistenItem";
import { Fortschritt } from "./Fortschritt";
import { EckdatenListe, Stammdaten } from "./ProjektDaten";

function istAusgefuellt(wert: unknown): boolean {
  if (wert === null || wert === undefined || wert === "") return false;
  return !Array.isArray(wert) || wert.length > 0;
}

/** Number of filled-in values of a value section, for its collapsed header. */
function ausgefuellt(a: Abschnitt, e: Eintraege) {
  const felder = alleKnoten(a.knoten).filter((k) => !k.gruppe && sichtbar(k, e));
  return { gefuellt: felder.filter((k) => istAusgefuellt(e[k.key]?.wert)).length, gesamt: felder.length };
}

/**
 * Overall progress, Stammdaten and all sections in config order: form sections (read-only here),
 * sections edited directly on the page, and the phase checklists. Everything autosaves.
 */
export function ProjektArbeitsbereich({
  projekt,
  struktur,
  eintraegeInitial,
  bearbeitenHref,
}: {
  projekt: Omit<ProjektMitDaten, "eintraege">;
  struktur: Abschnitt[];
  eintraegeInitial: Eintraege;
  bearbeitenHref: string;
}) {
  const projektId = projekt.id;
  const [eintraege, setEintraege] = useState<Eintraege>(eintraegeInitial);
  const [fehler, setFehler] = useState<Record<string, string>>({});
  const [ausstehend, setAusstehend] = useState(0);
  const [startPhase] = useState(() => aktuellePhase(struktur, eintraegeInitial));
  const version = useRef<Record<string, number>>({});

  async function aendern(key: string, daten: EintragDaten) {
    setEintraege((e) => ({ ...e, [key]: daten }));
    const v = (version.current[key] ?? 0) + 1;
    version.current[key] = v;
    setAusstehend((n) => n + 1);
    const r = await eintragSpeichern(projektId, key, daten);
    setAusstehend((n) => n - 1);
    if (version.current[key] !== v) return; // a newer change for this item is on its way
    setFehler((f) => {
      const { [key]: _, ...rest } = f;
      return r.ok ? rest : { ...rest, [key]: `${r.meldung} Bitte erneut versuchen.` };
    });
  }

  const gesamt = gesamtFortschritt(struktur, eintraege);
  const anzahlFehler = Object.keys(fehler).length;

  return (
    <>
      <div className="karte gesamt">
        <div>
          <div className="gesamt-label">Gesamtfortschritt</div>
          <Fortschritt prozent={gesamt.prozent} titel="Gesamtfortschritt" />
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="gesamt-label">Aktuelle Phase</div>
          <div>{aktuellePhase(struktur, eintraege)}</div>
        </div>
        <div className="klein leise">
          {gesamt.erledigt} von {gesamt.relevant} relevanten Punkten erledigt
          {gesamt.gesamt > gesamt.relevant && ` · ${gesamt.gesamt - gesamt.relevant} nicht relevant`}
        </div>
        <div className="klein leise" style={{ textAlign: "right" }} aria-live="polite">
          {anzahlFehler > 0 ? (
            <span style={{ color: "var(--fehler)" }}>Nicht alle Änderungen gespeichert</span>
          ) : ausstehend > 0 ? (
            "Speichert …"
          ) : (
            "Änderungen werden automatisch gespeichert"
          )}
        </div>
      </div>

      <details className="karte">
        <summary>
          <h2>Stammdaten</h2>
        </summary>
        <div className="karte-inhalt">
          <Stammdaten p={projekt} />
          <p className="klein leise" style={{ marginBottom: 0 }}>
            Änderungen über <Link href={bearbeitenHref}>Bearbeiten</Link>.
          </p>
        </div>
      </details>

      {struktur.map((a) => {
        if (a.art === "formular") {
          return (
            <details key={a.key} className="karte">
              <summary>
                <h2>{a.titel}</h2>
              </summary>
              <div className="karte-inhalt">
                <EckdatenListe knoten={a.knoten} eintraege={eintraege} />
                <p className="klein leise" style={{ marginBottom: 0 }}>
                  Änderungen über <Link href={bearbeitenHref}>Bearbeiten</Link>.
                </p>
              </div>
            </details>
          );
        }

        if (a.art === "direkt") {
          const { gefuellt, gesamt: felder } = ausgefuellt(a, eintraege);
          return (
            <details key={a.key} className="karte">
              <summary>
                <h2>{a.titel}</h2>
                <span className="klein leise">
                  {gefuellt} von {felder} ausgefüllt
                </span>
              </summary>
              <div className="karte-inhalt">
                <AngabenAbschnitt knoten={a.knoten} eintraege={eintraege} fehler={fehler} onAendern={aendern} />
              </div>
            </details>
          );
        }

        const f = fortschritt(a.knoten, eintraege);
        return (
          <details key={a.key} className="karte" open={a.titel === startPhase}>
            <summary>
              <h2>{phasenTitel(a)}</h2>
              <span className="klein leise">
                {f.erledigt} von {f.relevant} erledigt
              </span>
              <Fortschritt prozent={f.prozent} titel={`Fortschritt ${phasenTitel(a)}`} />
            </summary>
            <div className="karte-inhalt">
              <ChecklistenListe
                knoten={a.knoten}
                ebene={0}
                eintraege={eintraege}
                fehler={fehler}
                onAendern={aendern}
              />
            </div>
          </details>
        );
      })}
    </>
  );
}
