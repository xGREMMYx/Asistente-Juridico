import { expect, it } from "vitest";
import { crearRelojDiario } from "@/lib/reloj-diario";

it("devuelve la misma instancia durante el día y una nueva al cambiar de día", () => {
  let ahora = new Date(2026, 10, 26, 22, 0);
  const reloj = crearRelojDiario(() => ahora);
  const lunes = reloj.obtener();
  ahora = new Date(2026, 10, 26, 23, 59);
  expect(reloj.obtener()).toBe(lunes);
  ahora = new Date(2026, 10, 27, 0, 1);
  const martes = reloj.obtener();
  expect(martes).not.toBe(lunes);
  expect(martes.getDate()).toBe(27);
});
