-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Raum" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projektId" TEXT NOT NULL,
    "geschoss" TEXT NOT NULL DEFAULT '',
    "bezeichnung" TEXT NOT NULL,
    "flaecheM2" REAL,
    "sortierung" INTEGER NOT NULL,
    CONSTRAINT "Raum_projektId_fkey" FOREIGN KEY ("projektId") REFERENCES "Projekt" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Raum" ("bezeichnung", "flaecheM2", "id", "projektId", "sortierung") SELECT "bezeichnung", "flaecheM2", "id", "projektId", "sortierung" FROM "Raum";
DROP TABLE "Raum";
ALTER TABLE "new_Raum" RENAME TO "Raum";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
