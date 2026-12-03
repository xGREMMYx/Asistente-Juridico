-- LEX Chile · cifrado de datos de clientes (Fase 2)
--
-- Los campos sensibles se cifran en el servidor (app/api/datos) con AES-256-GCM antes de llegar aquí.
-- Cada usuario tiene su propia clave de datos, guardada solo "envuelta" (cifrada) por la clave maestra
-- (variable CIFRADO_CLAVE_MAESTRA o OpenBao Transit). Eliminar la cuenta borra su clave: sus datos,
-- incluidos los respaldos, quedan ilegibles.
--
-- Orden de despliegue: 1) esta migración  2) desplegar la app  3) npm run cifrado:migrar
--                      4) 0003_validar_cifrado.sql

-- 1. Clave de datos por usuario ------------------------------------------------------------------
create table public.claves_usuario (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  clave_envuelta text not null check (length(clave_envuelta) between 20 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger claves_usuario_updated_at before update on public.claves_usuario
  for each row execute function public.tocar_updated_at();

alter table public.claves_usuario enable row level security;

-- El usuario puede leer su clave (envuelta: inútil sin la clave maestra) y crearla una sola vez.
-- No puede modificarla ni borrarla: eso solo lo hacen los scripts con la clave secreta.
create policy "clave propia (lectura)" on public.claves_usuario
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "clave propia (creación)" on public.claves_usuario
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- 2. Plazos y audiencias pasan de jsonb a texto (cifrado; JSON adentro) ---------------------------
alter table public.causas
  drop constraint if exists causas_plazos_check,
  drop constraint if exists causas_audiencias_check;

alter table public.causas
  alter column plazos drop default,
  alter column audiencias drop default;

alter table public.causas
  alter column plazos type text using plazos::text,
  alter column audiencias type text using audiencias::text;

-- 3. La base de datos exige el formato cifrado ("lx1.") en las columnas sensibles ------------------
-- NOT VALID: se aplica a toda escritura nueva, pero no rechaza las filas antiguas hasta que
-- `npm run cifrado:migrar` las cifre y se ejecute 0003_validar_cifrado.sql.
alter table public.causas
  add constraint causas_caratula_cifrada check (caratula like 'lx1.%') not valid,
  add constraint causas_cliente_cifrado check (cliente like 'lx1.%') not valid,
  add constraint causas_rol_cifrado check (rol is null or rol like 'lx1.%') not valid,
  add constraint causas_notas_cifradas check (notas is null or notas like 'lx1.%') not valid,
  add constraint causas_plazos_cifrados check (plazos like 'lx1.%') not valid,
  add constraint causas_audiencias_cifradas check (audiencias like 'lx1.%') not valid;

alter table public.actividad
  add constraint actividad_titulo_cifrado check (titulo like 'lx1.%') not valid,
  add constraint actividad_contenido_cifrado check (contenido like 'lx1.%') not valid;
