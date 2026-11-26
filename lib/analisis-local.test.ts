import { describe, expect, it } from "vitest";
import { analizarLocal, esCasoAlimentos, informeLocalATexto } from "@/lib/analisis-local";
import { ARTICULOS } from "@/lib/data/articulos";

describe("pauta local", () => {
  it("detecta casos de alimentos solo en Familia", () => {
    expect(esCasoAlimentos("Familia", "quiere fijar pensión de alimentos")).toBe(true);
    expect(esCasoAlimentos("Laboral", "pensión")).toBe(false);
  });
  it("agrega la ruta de alimentos cuando corresponde", () => {
    expect(analizarLocal("Familia", "fijar pensión por primera vez").rutaAlimentos).not.toBeNull();
    expect(analizarLocal("Civil", "deuda impaga de arriendo").rutaAlimentos).toBeNull();
  });
  it("incluye los artículos de la materia y 5 preguntas pendientes", () => {
    const i = analizarLocal("Civil", "deuda impaga de arriendo");
    expect(i.articulos).toEqual(ARTICULOS.Civil);
    expect(i.preguntas).toHaveLength(5);
  });
  it("el texto incluye citas con su URL oficial", () => {
    const t = informeLocalATexto(analizarLocal("Penal", "x".repeat(20)));
    expect(t).toContain("Código Procesal Penal, art. 173");
    expect(t).toContain("https://www.bcn.cl/leychile/navegar?idNorma=176595");
    expect(t).toContain("Preguntas pendientes");
  });
});
