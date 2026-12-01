-- LEX Chile · esquema inicial (Fase 1)
-- Cada fila pertenece a un usuario; Row Level Security impide leer o escribir datos ajenos.
-- Plazos y audiencias van como jsonb dentro de la causa (igual que lib/types.ts) para simplificar la sincronización.

-- La clave es (user_id, id): los id los genera el cliente (también sin conexión) y pueden repetirse entre usuarios
-- (p. ej. al importar los datos de ejemplo).
create table public.causas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  caratula text not null,
  rol text,
  materia text not null check (materia in ('Familia', 'Laboral', 'Civil', 'Penal')),
  tribunal text not null,
  estado text not null check (estado in ('activa', 'en_espera', 'terminada')),
  cliente text not null,
  fecha_ingreso text not null,
  notas text,
  plazos jsonb not null default '[]'::jsonb check (jsonb_typeof(plazos) = 'array'),
  audiencias jsonb not null default '[]'::jsonb check (jsonb_typeof(audiencias) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.actividad (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  tipo text not null check (tipo in ('analisis', 'escrito')),
  materia text not null check (materia in ('Familia', 'Laboral', 'Civil', 'Penal')),
  titulo text not null,
  fecha text not null,
  causa_id text,
  modo text check (modo in ('ia', 'local')),
  contenido text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index actividad_user_id_fecha_idx on public.actividad (user_id, fecha desc);

-- Uso mensual de IA por usuario (mes = 'YYYY-MM' en hora de Chile).
create table public.uso_ia (
  user_id uuid not null references auth.users (id) on delete cascade,
  mes text not null,
  cantidad integer not null default 0,
  primary key (user_id, mes)
);

-- updated_at lo fija el servidor.
create function public.tocar_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger causas_updated_at before insert or update on public.causas
  for each row execute function public.tocar_updated_at();
create trigger actividad_updated_at before insert or update on public.actividad
  for each row execute function public.tocar_updated_at();

alter table public.causas enable row level security;
alter table public.actividad enable row level security;
alter table public.uso_ia enable row level security;

create policy "causas propias" on public.causas
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "actividad propia" on public.actividad
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- uso_ia solo se lee desde el cliente; se escribe únicamente con consumir_cuota_ia.
create policy "uso propio (lectura)" on public.uso_ia
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Suma 1 al uso del mes si no supera el límite. Atómico: dos peticiones simultáneas no superan el tope.
-- Devuelve el uso tras consumir, o -1 si la cuota ya estaba agotada.
create function public.consumir_cuota_ia(limite integer) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  mes_actual text := to_char(now() at time zone 'America/Santiago', 'YYYY-MM');
  resultado integer;
begin
  if uid is null then
    raise exception 'sin sesión' using errcode = '42501';
  end if;
  if limite < 1 then
    return -1;
  end if;

  insert into public.uso_ia (user_id, mes, cantidad)
  values (uid, mes_actual, 1)
  on conflict (user_id, mes) do update
    set cantidad = public.uso_ia.cantidad + 1
    where public.uso_ia.cantidad < limite
  returning cantidad into resultado;

  return coalesce(resultado, -1);
end;
$$;

revoke all on function public.consumir_cuota_ia(integer) from public, anon;
grant execute on function public.consumir_cuota_ia(integer) to authenticated;

-- Devuelve un análisis consumido cuando la IA falló, para no cobrarle al usuario un error ajeno.
-- Solo el servidor (clave secreta) puede llamarla: si la ejecutara el usuario, podría reiniciar su cuota.
create function public.devolver_cuota_ia(uid uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.uso_ia
    set cantidad = cantidad - 1
    where user_id = uid
      and mes = to_char(now() at time zone 'America/Santiago', 'YYYY-MM')
      and cantidad > 0;
end;
$$;

revoke all on function public.devolver_cuota_ia(uuid) from public, anon, authenticated;
grant execute on function public.devolver_cuota_ia(uuid) to service_role;
