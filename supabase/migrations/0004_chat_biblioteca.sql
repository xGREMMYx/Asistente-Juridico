-- LEX Chile · chat con referencias (Fase 3)
--
-- 1. Biblioteca de documentos oficiales: la comparten todas las cuentas (solo lectura) y se carga
--    únicamente con `npm run documentos:cargar` (clave secreta).
-- 2. Conversaciones: privadas de cada usuario y cifradas por app/api antes de llegar aquí.

-- 1. Biblioteca -------------------------------------------------------------------------------------
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('jurisprudencia', 'normativa')),
  titulo text not null,
  organismo text not null,
  -- Rol de la causa o número de la norma (p. ej. «Rol 1234-2024», «Ley 19.968»).
  identificador text not null,
  -- Fecha de la sentencia o de la versión de la norma.
  fecha date not null,
  url_oficial text not null check (url_oficial like 'https://%'),
  -- Ruta del PDF en el bucket `documentos` y su SHA-256, para no cargarlo dos veces.
  archivo text not null unique,
  huella text not null unique,
  paginas integer not null check (paginas > 0),
  -- Al cargar una versión más nueva de una norma, la anterior deja de aparecer en las búsquedas,
  -- pero se conserva para que las conversaciones que la citaron puedan descargarla.
  vigente boolean not null default true,
  created_at timestamptz not null default now()
);

-- Quien busca «pension» debe encontrar «pensión»: se indexan ambas formas.
create function public.sin_tildes(t text) returns text
language sql immutable parallel safe
set search_path = ''
as $$ select translate(t, 'áéíóúüÁÉÍÓÚÜ', 'aeiouuAEIOUU') $$;

create function public.vector_busqueda(t text) returns tsvector
language sql immutable parallel safe
set search_path = ''
as $$
  select to_tsvector('pg_catalog.spanish'::regconfig, t)
      || to_tsvector('pg_catalog.spanish'::regconfig, public.sin_tildes(t))
$$;

create table public.documento_paginas (
  documento_id uuid not null references public.documentos (id) on delete cascade,
  pagina integer not null check (pagina > 0),
  texto text not null,
  busqueda tsvector generated always as (public.vector_busqueda(texto)) stored,
  primary key (documento_id, pagina)
);

create index documento_paginas_busqueda_idx on public.documento_paginas using gin (busqueda);

alter table public.documentos enable row level security;
alter table public.documento_paginas enable row level security;

create policy "biblioteca (lectura)" on public.documentos for select to authenticated using (true);
create policy "biblioteca (lectura)" on public.documento_paginas for select to authenticated using (true);

revoke all on public.documentos, public.documento_paginas from anon, authenticated;
grant select on public.documentos, public.documento_paginas to authenticated;
grant all on public.documentos, public.documento_paginas to service_role;

-- Páginas más pertinentes para una consulta. Basta una palabra para coincidir, pero van primero las
-- páginas que las contienen todas. Máximo 3 páginas por documento, para que uno largo no tape al resto.
create function public.buscar_documentos(consulta text, filtro_tipo text default null, limite integer default 6)
returns table (
  documento_id uuid, pagina integer, texto text, tipo text, titulo text,
  organismo text, identificador text, fecha date, url_oficial text
)
language sql stable security invoker
set search_path = ''
as $$
  with q as (
    select plainto_tsquery('pg_catalog.spanish'::regconfig, consulta) as con_tildes,
           plainto_tsquery('pg_catalog.spanish'::regconfig, public.sin_tildes(consulta)) as sin_tildes
  ), qo as (
    select con_tildes || sin_tildes as todas,
           replace((con_tildes || sin_tildes)::text, '&', '|')::tsquery as alguna
    from q
  ), puntuadas as (
    select p.documento_id, p.pagina, p.texto, p.busqueda @@ qo.todas as completa,
           ts_rank(p.busqueda, qo.alguna, 1)
             + ts_rank(public.vector_busqueda(d.titulo || ' ' || d.identificador), qo.alguna) as rango
    from qo, public.documento_paginas p
    join public.documentos d on d.id = p.documento_id
    where p.busqueda @@ qo.alguna
      and d.vigente
      and (filtro_tipo is null or d.tipo = filtro_tipo)
  ), numeradas as (
    select u.*, row_number() over (partition by u.documento_id order by u.completa desc, u.rango desc, u.pagina) as orden
    from puntuadas u
  )
  select n.documento_id, n.pagina, n.texto, d.tipo, d.titulo, d.organismo, d.identificador, d.fecha, d.url_oficial
  from numeradas n
  join public.documentos d on d.id = n.documento_id
  where n.orden <= 3
  order by n.completa desc, n.rango desc, n.documento_id, n.pagina
  limit least(greatest(limite, 1), 20)
$$;

revoke all on function public.buscar_documentos(text, text, integer) from public, anon;
grant execute on function public.buscar_documentos(text, text, integer) to authenticated, service_role;

-- PDF originales: bucket privado; la app entrega enlaces firmados de corta duración.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

create policy "biblioteca: descargar PDF" on storage.objects
  for select to authenticated
  using (bucket_id = 'documentos');

-- 2. Conversaciones ---------------------------------------------------------------------------------
create table public.conversaciones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  titulo text not null check (titulo like 'lx1.%'),
  -- JSON con los mensajes y sus referencias, cifrado.
  mensajes text not null check (mensajes like 'lx1.%'),
  -- Último mensaje (renombrar no la cambia): ordena el historial.
  fecha timestamptz not null default now(),
  primary key (user_id, id)
);

create index conversaciones_user_id_fecha_idx on public.conversaciones (user_id, fecha desc);

alter table public.conversaciones enable row level security;

create policy "conversaciones propias" on public.conversaciones
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.conversaciones from anon;
grant select, insert, update, delete on public.conversaciones to authenticated;
grant all on public.conversaciones to service_role;
