import { expect, it } from "vitest";
import { coincide, normalizar } from "@/lib/texto";

it("normaliza mayúsculas y tildes", () => {
  expect(normalizar("  Pérez CÓDIGO ")).toBe("perez codigo");
});
it("coincide busca en cualquiera de los campos", () => {
  expect(coincide("perez", ["Pérez con Soto", undefined])).toBe(true);
  expect(coincide("codigo penal", ["Código Penal"])).toBe(true);
  expect(coincide("zzz", ["Pérez"])).toBe(false);
  expect(coincide("", ["x"])).toBe(true);
});
