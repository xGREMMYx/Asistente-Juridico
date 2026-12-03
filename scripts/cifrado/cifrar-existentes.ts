/**
 * Cifra las filas guardadas antes de la migración 0002. Idempotente: salta lo ya cifrado y se puede
 * repetir si se corta. Uso: npm run cifrado:migrar [-- --simular]
 */
import { crearAlmacenClaves } from "@/lib/cifrado/claves-usuario";
import {
  cifrarActividad,
  cifrarCausa,
  descifrarActividad,
  descifrarCausa,
  filaNecesitaCifrado,
  type FilaCausaCifrada,
} from "@/lib/datos/filas-cifradas";
import type { FilaActividad } from "@/lib/datos/filas";
import { clienteAdmin, gestorObligatorio, paginas } from "./comun";

type ConUsuario<T> = T & { user_id: string };

export async function principal(args: string[]) {
  const simular = args.includes("--simular");
  const supabase = clienteAdmin();
  const almacen = crearAlmacenClaves(gestorObligatorio());
  const resumen = { causas: { revisadas: 0, cifradas: 0 }, actividad: { revisadas: 0, cifradas: 0 } };
  console.log(simular ? "Modo simulación: no se escribe nada.\n" : "Cifrando datos existentes…\n");

  const cols = "user_id, id, caratula, rol, materia, tribunal, estado, cliente, fecha_ingreso, notas, plazos, audiencias";
  for await (const filas of paginas<ConUsuario<FilaCausaCifrada>>(supabase, "causas", cols, ["user_id", "id"])) {
    for (const f of filas) {
      resumen.causas.revisadas++;
      if (!filaNecesitaCifrado("causas", f)) continue;
      resumen.causas.cifradas++;
      if (simular) continue;
      const clave = await almacen.obtener(supabase, f.user_id);
      // Descifrar primero normaliza filas a medio migrar (algunos campos ya cifrados).
      const cifrada = cifrarCausa(clave, f.user_id, descifrarCausa(clave, f.user_id, f));
      const { error } = await supabase.from("causas").update(cifrada).eq("user_id", f.user_id).eq("id", f.id);
      if (error) throw new Error(`Causa ${f.id}: ${error.message}`);
    }
  }

  const colsA = "user_id, id, tipo, materia, titulo, fecha, causa_id, modo, contenido";
  for await (const filas of paginas<ConUsuario<FilaActividad>>(supabase, "actividad", colsA, ["user_id", "id"])) {
    for (const f of filas) {
      resumen.actividad.revisadas++;
      if (!filaNecesitaCifrado("actividad", f)) continue;
      resumen.actividad.cifradas++;
      if (simular) continue;
      const clave = await almacen.obtener(supabase, f.user_id);
      const cifrada = cifrarActividad(clave, f.user_id, descifrarActividad(clave, f.user_id, f));
      const { error } = await supabase.from("actividad").update(cifrada).eq("user_id", f.user_id).eq("id", f.id);
      if (error) throw new Error(`Actividad ${f.id}: ${error.message}`);
    }
  }

  const verbo = simular ? "por cifrar" : "cifradas";
  console.log(`Causas:    ${resumen.causas.revisadas} revisadas, ${resumen.causas.cifradas} ${verbo}`);
  console.log(`Actividad: ${resumen.actividad.revisadas} revisadas, ${resumen.actividad.cifradas} ${verbo}`);
  if (!simular) console.log("\n✓ Listo. Ahora ejecuta supabase/migrations/0003_validar_cifrado.sql en el SQL Editor.");
}
