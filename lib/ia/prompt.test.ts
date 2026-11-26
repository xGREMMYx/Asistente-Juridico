import { describe, expect, it } from "vitest";
import { construirPrompt } from "@/lib/ia/prompt";

describe("prompt de análisis", () => {
  it("entrega solo los artículos de la materia con su URL", () => {
    const p = construirPrompt("Familia", "Una madre quiere fijar alimentos para su hija.");
    expect(p.systemInstruction).toContain("Ley 19.968, art. 106");
    expect(p.systemInstruction).toContain("idParte=8651396");
    expect(construirPrompt("Laboral", "Despido sin carta de aviso.").systemInstruction).not.toContain("Código Procesal Penal");
  });
  it("pide marcar normas no listadas como a verificar y no inventar sentencias", () => {
    const { systemInstruction } = construirPrompt("Civil", "Deuda de arriendo impaga.");
    expect(systemInstruction).toContain("(a verificar)");
    expect(systemInstruction.toLowerCase()).toContain("no inventes");
  });
  it("incluye materia y hechos en el contenido", () => {
    const p = construirPrompt("Penal", "Estafa en una compra en línea.");
    expect(p.contents).toContain("Penal");
    expect(p.contents).toContain("Estafa en una compra en línea.");
  });
});
