import { describe, expect, it, vi } from "vitest";
import { enTandas, ErrorApiDatos, remotoApi } from "@/lib/sync/remoto-api";
import { MAX_ACTIVIDAD } from "@/lib/store";

function fetchFalso(respuesta: () => Response = () => new Response(null, { status: 204 })) {
  return vi.fn<(url: string | URL | Request, init?: RequestInit) => Promise<Response>>(async () => respuesta());
}

describe("enTandas", () => {
  it("corta por cantidad y por tamaño", () => {
    expect(enTandas([1, 2, 3, 4, 5], 2).map((t) => t.length)).toEqual([2, 2, 1]);
    expect(enTandas(["aaaa", "bbbb", "cc"], 100, 10).map((t) => t.length)).toEqual([1, 2]);
    // Un registro más grande que el tope va solo, no se pierde.
    expect(enTandas(["x".repeat(50)], 100, 10)).toHaveLength(1);
    expect(enTandas([])).toEqual([]);
  });
});

describe("remotoApi", () => {
  it("envía el token y el cuerpo a /api/datos", async () => {
    const pedir = fetchFalso();
    await remotoApi(async () => "tok", { pedir }).subirCausas([{ id: "c1" } as never]);
    const [url, init] = pedir.mock.calls[0];
    expect(url).toBe("/api/datos");
    expect(init?.method).toBe("PUT");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(init?.body))).toEqual({ causas: [{ id: "c1" }] });
  });

  it("al sincronizar pide solo la actividad reciente; al exportar, todo", async () => {
    const pedir = fetchFalso(() => Response.json({ causas: [], actividad: [] }));
    const r = remotoApi(async () => "tok", { pedir });
    await r.descargar();
    await r.descargarTodo();
    expect(pedir.mock.calls.map((c) => c[0])).toEqual([`/api/datos?limite=${MAX_ACTIVIDAD}`, "/api/datos"]);
  });

  it("lanza ante errores para que la cola se conserve y se reintente", async () => {
    await expect(remotoApi(async () => null, { pedir: fetchFalso() }).borrarCausas(["c1"])).rejects.toMatchObject({ status: 401 });
    const caido = remotoApi(async () => "tok", { pedir: fetchFalso(() => new Response(null, { status: 503 })) });
    await expect(caido.subirActividad([{ id: "x" } as never])).rejects.toBeInstanceOf(ErrorApiDatos);
    const raro = remotoApi(async () => "tok", { pedir: fetchFalso(() => Response.json({ causas: "no" })) });
    await expect(raro.descargar()).rejects.toBeInstanceOf(ErrorApiDatos);
  });
});
