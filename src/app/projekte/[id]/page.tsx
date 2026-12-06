import Link from "next/link";
import { notFound } from "next/navigation";
import { KonfigFehler } from "@/components/KonfigFehler";
import { ProjektAktionen } from "@/components/ProjektAktionen";
import { ProjektArbeitsbereich } from "@/components/ProjektArbeitsbereich";
import { holeStruktur } from "@/lib/checkliste";
import { bauherrschaftName, eintraegeAus, ladeProjekt } from "@/lib/projekte";

export const dynamic = "force-dynamic";

export default async function ProjektDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = holeStruktur();
  if (!s.ok) return <KonfigFehler meldung={s.fehler} />;
  const p = await ladeProjekt(id);
  if (!p) notFound();

  const eintraege = eintraegeAus(p.eintraege);
  const { eintraege: _roh, ...ohneEintraege } = p;
  const untertitel = [p.objektart, p.objektadresse, bauherrschaftName(p) && `Bauherrschaft: ${bauherrschaftName(p)}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Link href="/" className="zurueck">← Alle Projekte</Link>

      {p.archiviert && (
        <div className="hinweis-balken">
          <span>Dieses Projekt ist archiviert und erscheint nicht in der Projektliste.</span>
        </div>
      )}

      <div className="seitenkopf">
        <div>
          <div className="leise">{p.projektnummer}</div>
          <h1>{p.projektname || p.projektnummer}</h1>
          {untertitel && <p className="untertitel">{untertitel}</p>}
        </div>
        <ProjektAktionen id={p.id} projektnummer={p.projektnummer} archiviert={p.archiviert} />
      </div>

      <ProjektArbeitsbereich
        projekt={ohneEintraege}
        struktur={s.struktur}
        eintraegeInitial={eintraege}
        bearbeitenHref={`/projekte/${id}/bearbeiten`}
      />
    </>
  );
}
