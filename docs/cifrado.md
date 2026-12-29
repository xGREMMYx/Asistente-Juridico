# Cifrado de datos de clientes

LEX Chile cifra en el servidor los datos que identifican a los clientes antes de guardarlos en Supabase. Esta guía explica cómo funciona, cómo activarlo y cómo pasar más adelante a **OpenBao** en un servidor propio.

## Cómo funciona

```
Navegador ──► /api/datos (Next.js) ──► Supabase: solo texto cifrado (lx1.…)
                    │
                    └─► Proveedor de clave maestra
                          · local:   CIFRADO_CLAVE_MAESTRA (fase de pruebas, Vercel)
                          · openbao: OpenBao Transit (servidor propio)
```

- **Cifrado de sobre** (*envelope encryption*). Cada usuario tiene su propia **clave de datos** (AES-256) y con ella se cifran sus registros. Esa clave se guarda en `claves_usuario` solo **envuelta**, es decir, cifrada con la **clave maestra**.
- **Cifrado por campo** con AES-256-GCM, que también detecta cualquier alteración. Cada valor queda atado a su usuario, tabla, registro y campo: si se copia a otra fila, no se descifra.
- **Qué se cifra:** en las causas, la carátula, el rol, el cliente, las notas, los plazos y las audiencias. En la actividad, el título y el contenido. En el chat, el título y todos los mensajes de cada conversación. Queda en claro lo que no identifica a nadie y sirve para ordenar: materia, estado, tribunal, fechas y tipo.
- **La base de datos se protege sola:** sus restricciones rechazan cualquier escritura en claro en esas columnas, venga de donde venga.
- **Borrado definitivo:** al eliminar una cuenta se borra su clave de datos. Sus registros, también los que queden en respaldos, ya no se pueden leer.

### Qué protege y qué no

| Protege contra | No protege contra |
|---|---|
| Filtración o robo de la base de datos o de sus respaldos | Alguien con acceso al servidor de la app **y** a la clave maestra (tú, como operador, puedes descifrar) |
| Acceso indebido al panel de Supabase | El texto que se envía a Claude o Gemini al usar el chat o pedir un análisis (sale en claro hacia el proveedor de IA) |
| Copiar datos cifrados de una fila o de un usuario a otro | La copia en caché del navegador del abogado (se borra al cerrar sesión) |

## Activar el cifrado (instalación nueva)

1. Genera la clave maestra:
   ```bash
   npm run cifrado:generar-clave
   ```
2. **Guarda una copia fuera del servidor**, por ejemplo en un gestor de contraseñas o en un sobre en la caja fuerte. **Si se pierde la clave maestra, los datos no se pueden recuperar.**
3. En Vercel → **Settings → Environment Variables**, agrega `CIFRADO_CLAVE_MAESTRA` (marcada como *Sensitive*). Para desarrollo, agrégala también en `.env.local`.
4. En el SQL Editor de Supabase, ejecuta `supabase/migrations/0002_cifrado.sql` y luego `0003_validar_cifrado.sql`.
5. Despliega la app.

Sin `CIFRADO_CLAVE_MAESTRA`, la API responde 503 y **no guarda nada**. Los cambios quedan en la cola del dispositivo hasta que el cifrado esté configurado.

## Activar el cifrado en una instalación con datos

Sigue este orden; cada paso es seguro de repetir:

1. Configura `CIFRADO_CLAVE_MAESTRA` en Vercel y en `.env.local` (pasos 1 a 3 de la sección anterior). En `.env.local` necesitas además `SUPABASE_SECRET_KEY`.
2. Ejecuta `0002_cifrado.sql` en Supabase. Desde este momento la base de datos rechaza escrituras en claro, así que despliega la app nueva enseguida.
3. Despliega la app. Las filas antiguas se siguen leyendo con normalidad y cada una se cifra la próxima vez que se modifica.
4. Cifra lo que queda:
   ```bash
   npm run cifrado:migrar -- --simular   # muestra cuántas filas faltan, sin escribir
   npm run cifrado:migrar
   ```
5. Ejecuta `0003_validar_cifrado.sql`. Si falla, todavía quedan filas en claro: repite el paso 4.

> Una pestaña abierta con la versión anterior de la app puede fallar al sincronizar hasta que se recargue. No pierde cambios: quedan en la cola del dispositivo.

## Rotar la clave maestra local

1. Genera una clave nueva. Pon la nueva en `CIFRADO_CLAVE_MAESTRA` y la anterior en `CIFRADO_CLAVES_ANTERIORES`, tanto en Vercel como en `.env.local`, y despliega.
2. Ejecuta `npm run cifrado:reenvolver`. Re-envuelve solo las claves de usuario, una por usuario; los datos no se tocan.
3. Ejecuta `npm run cifrado:reenvolver -- --simular`. Debe indicar 0 claves por re-envolver.
4. Quita `CIFRADO_CLAVES_ANTERIORES` y despliega.

## Pasar a OpenBao (servidor propio)

[OpenBao](https://openbao.org) es la bifurcación libre de HashiCorp Vault, mantenida por la Linux Foundation. Con su motor **Transit**, la clave maestra vive dentro de OpenBao y nunca sale de él: la app solo le pide envolver o abrir las claves de los usuarios.

### 1. Instalar y preparar OpenBao

Instálalo en tu servidor siguiendo [la guía oficial](https://openbao.org/docs/install/). Para producción necesitas:

- **HTTPS** en el listener.
- **Almacenamiento persistente** (por ejemplo `storage "raft"`) y respaldos de ese almacenamiento.
- **Desbloqueo** (*unseal*): tras cada reinicio, OpenBao arranca sellado y hay que desbloquearlo con las claves de `bao operator init` (o configurar auto-unseal). Mientras está sellado, **la app no puede leer ni guardar datos**.
- **Guardar fuera del servidor** las claves de desbloqueo y el token root que entrega `bao operator init`.

### 2. Motor Transit, clave y permisos mínimos

```bash
bao secrets enable transit
bao write -f transit/keys/lex-chile type=aes256-gcm96
```

Política `lex-chile-app.hcl`: solo permite envolver y abrir con esa clave y renovar su propio token. No permite exportar la clave maestra.

```hcl
path "transit/encrypt/lex-chile" {
  capabilities = ["update"]
}
path "transit/decrypt/lex-chile" {
  capabilities = ["update"]
}
path "auth/token/renew-self" {
  capabilities = ["update"]
}
```

```bash
bao policy write lex-chile-app lex-chile-app.hcl
bao token create -policy=lex-chile-app -no-default-policy -orphan -period=768h -field=token
```

El token es **periódico**: caduca si no se renueva dentro de su período (32 días). La app lo renueva sola como máximo una vez por hora cada vez que usa OpenBao; por eso la política incluye `renew-self`. Si la app pasa más de 32 días sin uso, el token caduca y hay que crear otro.

> Comprobado con OpenBao 2.7.3: con este token la app cifra y descifra, pero no puede usar otras claves de Transit ni exportar la clave maestra (responde 403).

### 3. Cambiar el proveedor

En el entorno de la app, **manteniendo `CIFRADO_CLAVE_MAESTRA`** mientras dure la migración:

```bash
CIFRADO_PROVEEDOR=openbao
OPENBAO_ADDR=https://bao.tu-dominio.cl:8200
OPENBAO_TOKEN=<token del paso 2>
OPENBAO_TRANSIT_CLAVE=lex-chile
```

Despliega. Las claves nuevas se envuelven con OpenBao y las antiguas se siguen abriendo con la clave local.

### 4. Re-envolver las claves existentes

```bash
npm run cifrado:reenvolver -- --simular
npm run cifrado:reenvolver
npm run cifrado:reenvolver -- --simular   # debe decir 0
```

Luego quita `CIFRADO_CLAVE_MAESTRA` del entorno, pero **conserva su copia de respaldo** hasta comprobar que todo funciona y que hay un respaldo de OpenBao.

### Rotación dentro de OpenBao

`bao write -f transit/keys/lex-chile/rotate` crea una nueva versión de la clave maestra. No requiere cambios en la app: Transit sigue abriendo las versiones anteriores mientras `min_decryption_version` lo permita.

## Problemas frecuentes

| Síntoma | Causa probable |
|---|---|
| La API responde 503 «Cifrado no configurado» | Falta `CIFRADO_CLAVE_MAESTRA`, o falta `OPENBAO_ADDR`/`OPENBAO_TOKEN` con `CIFRADO_PROVEEDOR=openbao` |
| 503 «Servicio de cifrado no disponible» | Clave maestra mal formada, OpenBao caído o sellado, o token caducado o sin permisos (ver logs del servidor) |
| 500 «Hay datos que no se pudieron descifrar» | Un dato fue alterado o se cambió la clave maestra sin declarar la anterior en `CIFRADO_CLAVES_ANTERIORES` |
| «La clave maestra que envolvió esta clave no está configurada» | Se rotó sin poner la clave anterior en `CIFRADO_CLAVES_ANTERIORES` |
| `0003_validar_cifrado.sql` falla | Quedan filas en claro: ejecuta `npm run cifrado:migrar` |
