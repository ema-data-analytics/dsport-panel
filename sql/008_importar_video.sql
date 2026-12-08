-- 008_importar_video · DSport · 2026-12-08 · igual que 007 + guarda el link de video (columna Video de la planilla)
-- Importa productos nuevos desde la planilla de carga (el panel lee el Excel, sube las fotos y llama a esta función).
-- Todo en una sola transacción: si una fila falla, no se carga nada. Con p_aplicar = false hace la prueba completa y la deshace (vista previa).
create or replace function public.importar_productos(p jsonb, p_aplicar boolean default false)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r jsonb; v_id bigint; v_cat bigint; v_prov bigint; v_items jsonb := '[]'; v_res jsonb; v_aj text; v_sec bigint[]; v_falta text;
        v_cats_new int := 0; v_prov_new int := 0; v_prod int := 0; v_fotos int := 0; v_exist jsonb := '[]'; v_modelos text[] := '{}';
begin
  if not fn_puede_dueno() then raise exception 'Solo el dueño importa productos.'; end if;
  if jsonb_typeof(p->'filas') <> 'array' or jsonb_array_length(p->'filas') = 0 then raise exception 'La planilla no tiene filas para cargar.'; end if;
  if jsonb_array_length(p->'filas') > 3000 then raise exception 'Máximo 3000 filas por planilla.'; end if;
  for r in select * from jsonb_array_elements(coalesce(p->'rubros', '[]')) loop
    if not exists (select 1 from categorias where lower(nombre) = lower(r->>'nombre')) then
      perform abm_guardar('categorias', jsonb_build_object('nombre', r->>'nombre', 'orden', coalesce((r->>'orden')::int, 0))); v_cats_new := v_cats_new + 1; end if;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p->'proveedores', '[]')) loop
    if not exists (select 1 from proveedores where lower(razon_social) = lower(r->>'razon_social')) then perform abm_guardar('proveedores', jsonb_strip_nulls(r)); v_prov_new := v_prov_new + 1; end if;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p->'colores_nuevos', '[]')) loop
    if not exists (select 1 from colores where lower(nombre) = lower(r->>'nombre')) then perform abm_guardar('colores', jsonb_strip_nulls(r)); end if;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p->'talles_nuevos', '[]')) loop
    if not exists (select 1 from talles where lower(nombre) = lower(r->>'nombre')) then perform abm_guardar('talles', jsonb_strip_nulls(r)); end if;
  end loop;
  for r in select * from jsonb_array_elements(p->'filas') loop
    if exists (select 1 from productos where codigo = r->>'codigo') then v_exist := v_exist || to_jsonb(r->>'codigo'); continue; end if;
    select id into v_cat from categorias where lower(nombre) = lower(r->>'rubro');
    if v_cat is null then raise exception 'Fila %: la categoría "%" no existe.', r->>'fila', r->>'rubro'; end if;
    v_prov := null; if nullif(r->>'proveedor', '') is not null then select id into v_prov from proveedores where lower(razon_social) = lower(r->>'proveedor'); end if;
    select string_agg(x, ', ') into v_falta from jsonb_array_elements_text(coalesce(r->'secciones', '[]')) x
      where not exists (select 1 from secciones_tienda s where lower(s.nombre) = lower(x));
    if v_falta is not null then raise exception 'Fila %: el rubro de la tienda "%" no existe. Crealo en Maestros → Rubros de la tienda.', r->>'fila', v_falta; end if;
    select coalesce(array_agg(distinct s.id), '{}') into v_sec from jsonb_array_elements_text(coalesce(r->'secciones', '[]')) x join secciones_tienda s on lower(s.nombre) = lower(x);
    v_id := guardar_producto(jsonb_strip_nulls(jsonb_build_object('codigo', r->>'codigo', 'nombre', r->>'nombre', 'modelo_codigo', nullif(r->>'modelo', ''),
      'talle_id', (select id from talles where nombre = r->>'talle'), 'color_id', (select id from colores where nombre = r->>'color'),
      'categoria_id', v_cat, 'descripcion', r->>'descripcion', 'proveedor_principal_id', v_prov, 'costo', r->'costo', 'precio_minorista', r->'pmin', 'precio_mayorista', r->'pmay',
      'alicuota_iva_id', coalesce((r->>'iva')::int, 1), 'codigo_barras', nullif(r->>'barras', ''), 'es_nuevo', coalesce((r->>'nuevo')::boolean, false), 'destacado', coalesce((r->>'destacado')::boolean, false),
      'es_outlet', coalesce((r->>'outlet')::boolean, false), 'secciones', to_jsonb(v_sec), 'genero', nullif(r->>'genero', ''), 'video_url', nullif(r->>'video', ''), 'unidad_id', 1, 'controla_stock', true)));
    v_prod := v_prod + 1;
    if not (coalesce(r->>'modelo', r->>'codigo') = any(v_modelos)) then v_modelos := v_modelos || coalesce(r->>'modelo', r->>'codigo'); end if;
    if jsonb_array_length(coalesce(r->'fotos', '[]')) > 0 then v_fotos := v_fotos + guardar_fotos_producto(v_id, array(select jsonb_array_elements_text(r->'fotos'))); end if;
    if coalesce((r->>'stock')::numeric, 0) > 0 then v_items := v_items || jsonb_build_object('producto_id', v_id, 'cantidad', (r->>'stock')::numeric); end if;
  end loop;
  if jsonb_array_length(v_items) > 0 then v_aj := registrar_ajuste_stock('inventario_inicial', 'Stock inicial (planilla de carga)', v_items); end if;
  v_res := jsonb_build_object('articulos', v_prod, 'modelos', cardinality(v_modelos), 'fotos', v_fotos, 'unidades_stock', (select coalesce(sum((i->>'cantidad')::numeric), 0) from jsonb_array_elements(v_items) i),
    'ajuste_stock', v_aj, 'categorias_nuevas', v_cats_new, 'proveedores_nuevos', v_prov_new, 'ya_existian', v_exist, 'aplicado', p_aplicar);
  if not p_aplicar then raise exception 'VISTA_PREVIA%', v_res::text; end if;
  return v_res;
end $function$;
revoke execute on function public.importar_productos(jsonb, boolean) from public, anon;
grant execute on function public.importar_productos(jsonb, boolean) to authenticated;
