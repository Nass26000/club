// Fabrique les icônes de CLUB XI : un « XI » vert citron sur le noir profond
// de la charte. Aucune dépendance : le PNG est écrit à la main.
//
// Lancer :  node outils/icones/generer-icones.mjs
//
// Les couleurs viennent de docs/DESIGN.md (D4) : fond #050A09, accent #5AF502.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const FOND = [0x05, 0x0a, 0x09];
const ACCENT = [0x5a, 0xf5, 0x02];

// ---------- écriture du PNG ----------

const tableCrc = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(donnees) {
  let c = 0xffffffff;
  for (const octet of donnees) c = tableCrc[(c ^ octet) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloc(type, donnees) {
  const entete = Buffer.alloc(4);
  entete.writeUInt32BE(donnees.length, 0);
  const corps = Buffer.concat([Buffer.from(type, "latin1"), donnees]);
  const somme = Buffer.alloc(4);
  somme.writeUInt32BE(crc32(corps), 0);
  return Buffer.concat([entete, corps, somme]);
}

function ecrirePng(chemin, largeur, hauteur, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largeur, 0);
  ihdr.writeUInt32BE(hauteur, 4);
  ihdr[8] = 8; // 8 bits par canal
  ihdr[9] = 6; // RVB + alpha
  const lignes = [];
  for (let y = 0; y < hauteur; y++) {
    lignes.push(Buffer.from([0]));
    lignes.push(pixels.subarray(y * largeur * 4, (y + 1) * largeur * 4));
  }
  const fichier = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc("IHDR", ihdr),
    bloc("IDAT", deflateSync(Buffer.concat(lignes), { level: 9 })),
    bloc("IEND", Buffer.alloc(0)),
  ]);
  mkdirSync(dirname(chemin), { recursive: true });
  writeFileSync(chemin, fichier);
  console.log(`écrit : ${chemin} · ${largeur}×${hauteur}`);
}

// ---------- dessin du « XI » ----------

function distanceAuSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const longueur2 = dx * dx + dy * dy;
  const t =
    longueur2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / longueur2));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Le « XI » dans un repère quelconque : deux diagonales et une barre, penchées
 * vers la droite comme le Montserrat Black Italique de la charte.
 */
function glypheXI() {
  const hauteur = 100;
  const epaisseur = 23;
  const largeurX = 72;
  const ecart = 20;
  const penche = 17; // italique

  const xIBas = largeurX + ecart + epaisseur / 2;

  return {
    epaisseur,
    segments: [
      [0, hauteur, largeurX + penche, 0],
      [penche, 0, largeurX, hauteur],
      [xIBas + penche, 0, xIBas, hauteur],
    ],
  };
}

/** Place le glyphe dans un carré de `taille` pixels, avec `marge` tout autour. */
function segmentsXI(taille, marge) {
  const { segments, epaisseur } = glypheXI();
  const rayon = epaisseur / 2;

  const xs = segments.flatMap(([ax, , bx]) => [ax, bx]);
  const ys = segments.flatMap(([, ay, , by]) => [ay, by]);
  const gauche = Math.min(...xs) - rayon;
  const droite = Math.max(...xs) + rayon;
  const haut = Math.min(...ys) - rayon;
  const bas = Math.max(...ys) + rayon;

  const disponible = taille * (1 - 2 * marge);
  const echelle = disponible / Math.max(droite - gauche, bas - haut);
  const decalageX = (taille - (droite - gauche) * echelle) / 2 - gauche * echelle;
  const decalageY = (taille - (bas - haut) * echelle) / 2 - haut * echelle;

  return {
    epaisseur: epaisseur * echelle,
    segments: segments.map(([ax, ay, bx, by]) => [
      ax * echelle + decalageX,
      ay * echelle + decalageY,
      bx * echelle + decalageX,
      by * echelle + decalageY,
    ]),
  };
}

function dessiner(taille, marge) {
  const pixels = Buffer.alloc(taille * taille * 4);
  const { segments, epaisseur } = segmentsXI(taille, marge);
  const rayon = epaisseur / 2;
  const sousEchantillons = 3;

  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      let couverture = 0;
      for (let sy = 0; sy < sousEchantillons; sy++) {
        for (let sx = 0; sx < sousEchantillons; sx++) {
          const px = x + (sx + 0.5) / sousEchantillons;
          const py = y + (sy + 0.5) / sousEchantillons;
          let dedans = false;
          for (const [ax, ay, bx, by] of segments) {
            if (distanceAuSegment(px, py, ax, ay, bx, by) <= rayon) {
              dedans = true;
              break;
            }
          }
          if (dedans) couverture++;
        }
      }
      const part = couverture / (sousEchantillons * sousEchantillons);
      const p = (y * taille + x) * 4;
      for (let canal = 0; canal < 3; canal++) {
        pixels[p + canal] = Math.round(FOND[canal] * (1 - part) + ACCENT[canal] * part);
      }
      pixels[p + 3] = 0xff;
    }
  }
  return pixels;
}

const racine = process.cwd();
const aFabriquer = [
  { chemin: join(racine, "public/icones/icone-192.png"), taille: 192, marge: 0.17 },
  { chemin: join(racine, "public/icones/icone-512.png"), taille: 512, marge: 0.17 },
  { chemin: join(racine, "public/icones/icone-maskable-512.png"), taille: 512, marge: 0.28 },
  { chemin: join(racine, "src/app/icon.png"), taille: 64, marge: 0.14 },
  { chemin: join(racine, "src/app/apple-icon.png"), taille: 180, marge: 0.17 },
];

for (const { chemin, taille, marge } of aFabriquer) {
  ecrirePng(chemin, taille, taille, dessiner(taille, marge));
}
