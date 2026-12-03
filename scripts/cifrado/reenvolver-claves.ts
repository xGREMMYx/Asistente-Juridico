/**
 * Re-envuelve las claves de datos con el proveedor y la clave maestra vigentes. Los datos no se tocan.
 * Úsalo para:
 *   - pasar de la clave local a OpenBao (configura ambos y CIFRADO_PROVEEDOR=openbao), o
 *   - rotar la clave maestra local (nueva en CIFRADO_CLAVE_MAESTRA, la vieja en CIFRADO_CLAVES_ANTERIORES).
 * Idempotente. Uso: npm run cifrado:reenvolver [-- --simular]
 */
import { clienteAdmin, gestorObligatorio, paginas } from "./comun";

export async function principal(args: string[]) {
  const simular = args.includes("--simular");
  const supabase = clienteAdmin();
  const gestor = gestorObligatorio();
  let revisadas = 0;
  let cambiadas = 0;
  console.log(`Proveedor vigente: ${gestor.actual.nombre}${simular ? " (simulación: no se escribe nada)" : ""}\n`);

  for await (const filas of paginas<{ user_id: string; clave_envuelta: string }>(supabase, "claves_usuario", "user_id, clave_envuelta", ["user_id"])) {
    for (const f of filas) {
      revisadas++;
      if (gestor.actual.esVigente(f.clave_envuelta)) continue;
      cambiadas++;
      // Abrir antes de escribir: si la clave anterior no está configurada, falla sin tocar nada.
      const claveDatos = await gestor.desenvolver(f.clave_envuelta);
      if (simular) continue;
      const nueva = await gestor.actual.envolver(claveDatos);
      if (!(await gestor.desenvolver(nueva)).equals(claveDatos)) throw new Error(`Verificación fallida para ${f.user_id}`);
      const { error } = await supabase
        .from("claves_usuario")
        .update({ clave_envuelta: nueva })
        .eq("user_id", f.user_id)
        .eq("clave_envuelta", f.clave_envuelta);
      if (error) throw new Error(`Usuario ${f.user_id}: ${error.message}`);
    }
  }

  console.log(`Claves: ${revisadas} revisadas, ${cambiadas} ${simular ? "por re-envolver" : "re-envueltas"}`);
  if (!simular && cambiadas > 0) {
    console.log("\n✓ Listo. Puedes retirar la clave maestra anterior cuando ninguna clave la use (vuelve a ejecutar con --simular: debe decir 0).");
  }
}
