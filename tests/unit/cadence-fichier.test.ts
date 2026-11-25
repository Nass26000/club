import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ErreurMesure, cadenceAcceptable } from "@/lib/metier";
import { lireCadence } from "@/lib/video/cadence";

const DOSSIER = join(process.cwd(), "tests/fixtures");

async function ouvrir(nom: string): Promise<Blob> {
  const octets = await readFile(join(DOSSIER, nom));
  return new Blob([new Uint8Array(octets)], { type: "video/mp4" });
}

describe("lireCadence (mp4box.js, sur un vrai fichier)", () => {
  it("lit 240 images/s dans la vidéo d'exemple filmée à 240 images/s", async () => {
    const cadences = await lireCadence(await ouvrir("detente-240ips.mp4"));
    expect(cadences.cadenceEnregistrement).toBe(240);
    expect(cadences.nombreImages).toBe(264);
    expect(cadenceAcceptable(cadences.cadenceEnregistrement, "detente")).toBe(true);
  });

  it("lit 30 images/s dans la vidéo ordinaire, et la mesure est alors refusée", async () => {
    const cadences = await lireCadence(await ouvrir("video-ordinaire-30ips.mp4"));
    expect(cadences.cadenceEnregistrement).toBe(30);
    expect(cadenceAcceptable(cadences.cadenceEnregistrement, "detente")).toBe(false);
  });

  it("refuse un fichier qui n'est pas une vidéo, au lieu de deviner une cadence", async () => {
    const pasUneVideo = new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])]);
    await expect(lireCadence(pasUneVideo)).rejects.toBeInstanceOf(ErreurMesure);
  });

  it("refuse un MP4 tronqué dont les métadonnées manquent", async () => {
    const octets = await readFile(join(DOSSIER, "detente-240ips.mp4"));
    const debutSeulement = new Blob([new Uint8Array(octets.subarray(0, 64))]);
    await expect(lireCadence(debutSeulement)).rejects.toBeInstanceOf(ErreurMesure);
  });
});
