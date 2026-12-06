import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { DruckKnopf } from "@/components/DruckKnopf";
import { KonfigFehler } from "@/components/KonfigFehler";
import { Logo } from "@/components/Logo";
import { AngabenAnsicht, EckdatenListe, Stammdaten } from "@/components/ProjektDaten";
import { holeStruktur } from "@/lib/checkliste";
import { formatDatum, formatDatumZeit, wertAlsText } from "@/lib/format";
import { eintraegeAus, ladeProjekt } from "@/lib/projekte";
import {
  STATUS_LABEL,
  aktuellePhase,
  fortschritt,
  gesamtFortschritt,
  gruppenStatus,
  listenEintraege,
  nummerFuer,
  phasenTitel,
  sichtbareKnoten,
  type Eintraege,
  type Knoten,
  type Status,
} from "@/lib/struktur";

export const dynamic = "force-dynamic";

const SYMBOL: Record<Status, string> = { offen: "☐", erledigt: "☑", nicht_relevant: "–" };

export default async function Druckansicht({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = holeStruktur();
  if (!s.ok) return <KonfigFehler meldung={s.fehler} />;
  const p = await ladeProjekt(id);
  if (!p) notFound();

  const e = eintraegeAus(p.eintraege);
  const gesamt = gesamtFortschritt(s.struktur, e);

  return (
    <div className="druck">
      <div className="druck-werkzeug nicht-drucken">
        <Link href={`/projekte/${id}`} className="zurueck" style={{ margin: 0 }}>← Zurück zum Projekt</Link>
        <DruckKnopf />
      </div>

      <div className="druck-blatt">
        <header className="druck-kopf">
          <span className="logo logo-klein"><Logo /></span>
          <span>Projektraum · Projektblatt</span>
          <span>Stand {formatDatumZeit(new Date())}</span>
        </header>

        <div className="leise">{p.projektnummer}</div>
        <h1>{p.projektname || p.projektnummer}</h1>
        <p className="leise" style={{ marginTop: 4 }}>
          Aktuelle Phase: {aktuellePhase(s.struktur, e)} · Gesamtfortschritt {gesamt.prozent} % ({gesamt.erledigt} von{" "}
          {gesamt.relevant} Punkten erledigt)
          {p.archiviert && " · archiviert"}
        </p>

        <section className="druck-abschnitt">
          <h2>Stammdaten</h2>
          <Stammdaten p={p} />
        </section>

        {s.struktur.map((a) => {
            if (!a.phase) {
              return (
                <section key={a.key} className="druck-abschnitt">
                  <h2>{a.titel}</h2>
                  {a.art === "direkt" ? (
                    <AngabenAnsicht knoten={a.knoten} eintraege={e} />
                  ) : (
                    <EckdatenListe knoten={a.knoten} eintraege={e} />
                  )}
                </section>
              );
            }
            const f = fortschritt(a.knoten, e);
            return (
              <section key={a.key} className="druck-abschnitt">
                <h2>
                  {phasenTitel(a)}
                  <span className="leise klein" style={{ fontWeight: 400, marginLeft: 12 }}>
                    {f.erledigt} von {f.relevant} erledigt · {f.prozent} %
                  </span>
                </h2>
                <table className="druck-tabelle">
                  <thead>
                    <tr>
                      <th>Punkt</th>
                      <th>Wert</th>
                      <th>Status</th>
                      <th>Datum</th>
                      <th>Notiz</th>
                    </tr>
                  </thead>
                  <tbody>
                    <DruckZeilen knoten={a.knoten} e={e} />
                  </tbody>
                </table>
              </section>
            );
          })}
      </div>
    </div>
  );
}

const einzug = (tiefe: number) => ({ paddingLeft: `${0.4 + tiefe * 1.6}em` });

function DruckZeilen({ knoten, e }: { knoten: Knoten[]; e: Eintraege }) {
  return (
    <>
      {sichtbareKnoten(knoten, e).map(({ k, nummer }) => {
        const eintrag = e[k.key];
        const istListe = k.typ === "liste";
        const ueberschrift = k.gruppe || istListe;
        const status = ueberschrift ? gruppenStatus(k, e) : (eintrag?.status ?? "offen");
        return (
          <Fragment key={k.key}>
            <tr className={`${ueberschrift ? "druck-gruppe" : ""} status-${status}`}>
              <td style={einzug(k.tiefe)}>
                <span className="nr">{nummer}</span>
                <span className="druck-label">{k.label}</span>
              </td>
              <td>{ueberschrift ? "" : wertAlsText(k.typ, eintrag?.wert)}</td>
              <td className="druck-status">
                {SYMBOL[status]} {STATUS_LABEL[status]}
              </td>
              <td>{ueberschrift ? "" : formatDatum(eintrag?.datum)}</td>
              <td className="druck-notiz">{ueberschrift ? "" : eintrag?.notiz}</td>
            </tr>
            {istListe &&
              listenEintraege(eintrag?.wert).map((l, i) => {
                const st = l.status ?? "offen";
                return (
                  <tr key={l.id} className={`status-${st}`}>
                    <td style={einzug(k.tiefe + 1)}>
                      <span className="nr">{nummerFuer(i + 1, k.ebene + 1)}</span>
                      <span className="druck-label">{l.text}</span>
                    </td>
                    <td />
                    <td className="druck-status">
                      {SYMBOL[st]} {STATUS_LABEL[st]}
                    </td>
                    <td>{formatDatum(l.datum)}</td>
                    <td className="druck-notiz">{l.notiz}</td>
                  </tr>
                );
              })}
            <DruckZeilen knoten={k.children} e={e} />
          </Fragment>
        );
      })}
    </>
  );
}

