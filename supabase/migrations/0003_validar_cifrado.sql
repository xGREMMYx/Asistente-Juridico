-- LEX Chile · ejecutar DESPUÉS de `npm run cifrado:migrar`.
-- Verifica que no queden filas sin cifrar. Si alguna falla, vuelve a ejecutar el script de migración.

alter table public.causas validate constraint causas_caratula_cifrada;
alter table public.causas validate constraint causas_cliente_cifrado;
alter table public.causas validate constraint causas_rol_cifrado;
alter table public.causas validate constraint causas_notas_cifradas;
alter table public.causas validate constraint causas_plazos_cifrados;
alter table public.causas validate constraint causas_audiencias_cifradas;

alter table public.actividad validate constraint actividad_titulo_cifrado;
alter table public.actividad validate constraint actividad_contenido_cifrado;
