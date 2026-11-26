import { describe, expect, it } from "vitest";
import { MATERIAS } from "@/lib/types";
import { LEYES } from "@/lib/data/leyes";
import { PAUTAS } from "@/lib/data/pautas";
import { ARTICULOS } from "@/lib/data/articulos";
import { RUTA_ALIMENTOS } from "@/lib/data/alimentos";

describe("datos legales copiados del original", () => {
  it("cubre exactamente las 4 materias en pautas y artículos", () => {
    const materias = [...MATERIAS].sort();
    expect(Object.keys(PAUTAS).sort()).toEqual(materias);
    expect(Object.keys(ARTICULOS).sort()).toEqual(materias);
  });

  it("contiene las 8 leyes, empezando por el Código Civil", () => {
    expect(LEYES).toHaveLength(8);
    expect(LEYES[0].nombre).toBe("Código Civil");
  });

  it("solo usa URLs https", () => {
    const urls = [...LEYES.map((l) => l.url), ...Object.values(ARTICULOS).flat().map((a) => a.url)];
    for (const u of urls) expect(u).toMatch(/^https:\/\//);
  });

  it("tiene la cantidad de artículos por materia del original", () => {
    expect(ARTICULOS.Familia).toHaveLength(6);
    expect(ARTICULOS.Laboral).toHaveLength(3);
    expect(ARTICULOS.Civil).toHaveLength(2);
    expect(ARTICULOS.Penal).toHaveLength(2);
  });

  it("conserva pautas y ruta de alimentos", () => {
    expect(PAUTAS.Familia.pasos).toHaveLength(5);
    expect(RUTA_ALIMENTOS.pasos).toHaveLength(6);
    expect(RUTA_ALIMENTOS.prueba.map((p) => p.hecho)).toEqual([
      "Filiación",
      "Necesidades",
      "Capacidad económica",
      "Aportes",
    ]);
  });
});
