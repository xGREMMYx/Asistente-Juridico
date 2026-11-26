import { describe, expect, it } from "vitest";
import { generarPlantilla } from "@/lib/plantilla-escrito";

describe("plantilla de escrito", () => {
  it("usa marcadores cuando faltan datos", () => {
    const t = generarPlantilla({ tipo: "Demanda", tribunal: "", peticion: "" });
    expect(t.startsWith("EN LO PRINCIPAL: DEMANDA")).toBe(true);
    expect(t).toContain("S.J.L. [TRIBUNAL COMPETENTE]");
    expect(t).toContain("[Indicar peticiones concretas]");
  });
  it("usa el tribunal y la petición ingresados", () => {
    const t = generarPlantilla({ tipo: "Solicitud", tribunal: "Juzgado de Familia de Talca", peticion: "Fijar alimentos" });
    expect(t).toContain("S.J.L. Juzgado de Familia de Talca");
    expect(t).toContain("III. PETICIONES\nFijar alimentos");
  });
});
