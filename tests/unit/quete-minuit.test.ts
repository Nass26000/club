import { describe, expect, it } from "vitest";

import { formaterDecompte, secondesAvantMinuit } from "@/lib/quete/minuit";

/** Un instant donné en heure universelle. */
const utc = (texte: string) => Date.parse(`${texte}Z`);

describe("le compte à rebours jusqu'à minuit, heure de Paris (D126)", () => {
  it("en hiver (UTC + 1) : 23:59:59 à Paris laisse une seconde", () => {
    expect(secondesAvantMinuit(utc("2026-12-16T22:59:59"))).toBe(1);
  });

  it("à minuit pile, une nouvelle journée entière commence", () => {
    expect(secondesAvantMinuit(utc("2026-12-16T23:00:00"))).toBe(24 * 3600);
  });

  it("en été (UTC + 2) : 6 h 51 à Paris laisse 17 h 09", () => {
    expect(secondesAvantMinuit(utc("2027-07-10T04:51:00"))).toBe(17 * 3600 + 9 * 60);
  });

  it("le jour du passage à l'heure d'été ne dure que 23 heures", () => {
    // 28 mars 2027, 0 h 00 à Paris = 27 mars 23 h 00 UTC.
    expect(secondesAvantMinuit(utc("2027-03-27T23:00:00"))).toBe(23 * 3600);
  });

  it("le jour du retour à l'heure d'hiver dure 25 heures", () => {
    // 31 octobre 2027, 0 h 00 à Paris = 30 octobre 22 h 00 UTC.
    expect(secondesAvantMinuit(utc("2027-10-30T22:00:00"))).toBe(25 * 3600);
  });

  it("s'écrit HH:MM:SS", () => {
    expect(formaterDecompte(86_312)).toBe("23:58:32");
    expect(formaterDecompte(165)).toBe("00:02:45");
    expect(formaterDecompte(-4)).toBe("00:00:00");
  });
});
