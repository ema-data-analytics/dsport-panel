-- 006_tienda_secciones · DSport · 2026-12-08
-- Secciones de la tienda (Running, Trail, Training, Outdoor, Rehabilitación, Ortopedia, ...) editables desde el panel,
-- secciones y género por producto, copiar datos y fotos a todo el modelo, y catálogo en vivo para la tienda A.
-- Solo agrega: no borra ni cambia datos existentes.

create table if not exists public.secciones_tienda (
  id bigserial primary key,
  nombre text not null unique,
  lema text,
  bajada text,
  detalle text,
  foto_url text,
  orden integer not null default 0,
  estado text not null default 'activa' check (estado in ('activa','inactiva')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
alter table public.secciones_tienda enable row level security;
create policy p_lee_staff on public.secciones_tienda for select using (fn_es_staff());

alter table public.productos add column if not exists secciones bigint[] not null default '{}';
alter table public.productos add column if not exists genero text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'productos_genero_chk') then
    alter table public.productos add constraint productos_genero_chk check (genero is null or genero in ('Mujer','Hombre','Unisex','Niños'));
  end if;
end $$;

create or replace function public.fn_abm_columnas(p_tabla text)
 returns text[] language sql immutable as $function$
  select case p_tabla
    when 'categorias'       then array['nombre','orden','estado']
    when 'proveedores'      then array['razon_social','cuit','condicion_iva_id','telefono','email','direccion','plazo_pago_dias','notas','estado']
    when 'tipos_gasto'      then array['nombre','estado']
    when 'conceptos_gasto'  then array['tipo_gasto_id','nombre','estado']
    when 'medios_pago'      then array['nombre','tipo','comision_pct','cuenta_id','estado']
    when 'cuentas_fondos'   then array['nombre','tipo','banco','cbu_alias','estado']
    when 'descuentos_monto' then array['lista_id','monto_desde','porcentaje','vigente_desde','vigente_hasta','estado']
    when 'ofertas'          then array['producto_id','lista_id','precio_neto_oferta','desde','hasta','estado']
    when 'unidades_medida'  then array['codigo','nombre']
    when 'talles'           then array['nombre','orden','estado']
    when 'colores'          then array['nombre','codigo','hex','estado']
    when 'secciones_tienda' then array['nombre','lema','bajada','detalle','foto_url','orden','estado']
    when 'config_empresa'   then array['razon_social','nombre_fantasia','cuit','condicion_iva_id','whatsapp_pedidos','email_pedidos','direccion',
                                       'horarios','instagram','facebook','tiktok','plazo_pedido_horas','leyenda_precios','tope_pedidos_dia','validez_presupuesto_dias','minimo_compra_minorista','minimo_compra_mayorista']
    when 'productos'        then array['codigo','nombre','descripcion','categoria_id','unidad_id','bulto','alicuota_iva_id','proveedor_principal_id',
                                       'es_nuevo','es_outlet','destacado','controla_stock','stock_minimo','estado','codigo_barras','uso','edad_minima',
                                       'peso_explosivo_g','envio_por_correo','controla_vencimiento','anmac_registro','video_url','info_adicional','precio_minorista','precio_mayorista','precio_lista3','display','bajo_impacto','no_disponible_salta','marcado_sin_stock','displays_por_bulto','categoria2_id','precio_por_minorista',
                                       'modelo_codigo','talle_id','color_id','secciones','genero']
    when 'clientes'         then array['tipo','nombre','celular','documento_tipo','documento_nro','condicion_iva_id','email','direccion','localidad',
                                       'lista_id','limite_credito','notas','estado','codigo_postal','descuento_pct']
  end
$function$;

-- Copia datos de un artículo a todos los artículos de su modelo (otros talles y colores)
create or replace function public.copiar_a_modelo(p_producto bigint, p_campos text[])
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare v_mod text; v_ok text[] := array['descripcion','info_adicional','video_url','categoria_id','categoria2_id','secciones','genero','es_nuevo','destacado','es_outlet','envio_por_correo','marcado_sin_stock'];
        v_set text[]; v_n int;
begin
  if not fn_puede_dueno() then raise exception 'Solo el dueño modifica productos.'; end if;
  select modelo_codigo into v_mod from productos where id = p_producto;
  if not found then raise exception 'Producto inexistente.'; end if;
  if v_mod is null then return 0; end if;
  select array_agg(c) into v_set from unnest(p_campos) c where c = any(v_ok);
  if v_set is null then return 0; end if;
  execute format('update productos t set %s from productos s where s.id = $1 and t.modelo_codigo = $2 and t.id <> $1 and not t.es_concepto',
                 array_to_string(array(select format('%1$I = s.%1$I', c) from unnest(v_set) c), ', '))
    using p_producto, v_mod;
  get diagnostics v_n = row_count;
  return v_n;
end $function$;

-- Guarda las mismas fotos en todos los talles del mismo color del modelo
create or replace function public.guardar_fotos_color(p_producto bigint, p_urls text[])
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare r record; v_mod text; v_col bigint; v_n int := 0;
begin
  if not fn_puede_dueno() then raise exception 'Solo el dueño modifica las fotos.'; end if;
  select modelo_codigo, color_id into v_mod, v_col from productos where id = p_producto;
  if not found then raise exception 'Producto inexistente.'; end if;
  for r in select id from productos where id = p_producto
           or (v_mod is not null and modelo_codigo = v_mod and color_id is not distinct from v_col and not es_concepto) loop
    perform guardar_fotos_producto(r.id, p_urls); v_n := v_n + 1;
  end loop;
  return v_n;
end $function$;

-- Catálogo completo para la tienda A, agrupado por modelo y color. Se lee en vivo en cada visita.
create or replace function public.tienda_catalogo()
 returns jsonb language sql stable security definer set search_path to 'public' as $function$
with a as (
  select c.producto_id, c.codigo, c.precio, c.precio_anterior, c.es_oferta,
         (c.sin_stock or p.marcado_sin_stock) as sin_stock, c.fotos,
         p.nombre, p.descripcion, p.info_adicional, p.video_url, p.categoria_id, p.secciones, p.genero,
         p.es_nuevo, p.es_outlet, p.destacado, p.created_at,
         coalesce(p.modelo_codigo, p.codigo) as modelo, p.color_id, col.nombre as color, col.hex, t.nombre as talle, coalesce(t.orden, 0) as talle_orden
  from catalogo() c
  join productos p on p.id = c.producto_id
  left join colores col on col.id = p.color_id
  left join talles t on t.id = p.talle_id
),
cg as (
  select a.modelo, a.color_id, max(a.color) as color, max(a.hex) as hex,
         (select a2.fotos from a a2 where a2.modelo = a.modelo and a2.color_id is not distinct from a.color_id and cardinality(a2.fotos) > 0
           order by a2.talle_orden, a2.producto_id limit 1) as fotos,
         jsonb_agg(jsonb_build_object('id', a.producto_id, 'codigo', a.codigo, 'talle', a.talle, 'precio', a.precio, 'antes', a.precio_anterior, 'sin_stock', a.sin_stock)
                   order by a.talle_orden, a.talle) as talles,
         bool_and(a.sin_stock) as agotado, min(a.producto_id) as primero
  from a group by a.modelo, a.color_id
),
m as (
  select a.modelo,
         split_part((array_agg(a.nombre order by a.talle_orden, a.producto_id))[1], ' · ', 1) as nombre,
         (array_agg(a.descripcion order by a.producto_id) filter (where nullif(btrim(a.descripcion), '') is not null))[1] as descripcion,
         (array_agg(a.info_adicional order by a.producto_id) filter (where nullif(btrim(a.info_adicional), '') is not null))[1] as info,
         (array_agg(a.video_url order by a.producto_id) filter (where nullif(btrim(a.video_url), '') is not null))[1] as video,
         mode() within group (order by a.categoria_id) as categoria_id,
         max(a.genero) as genero, bool_or(a.es_nuevo) as nuevo, bool_or(a.es_outlet) as outlet, bool_or(a.destacado) as destacado,
         bool_or(a.es_oferta) as oferta, min(a.precio) as precio, max(a.precio_anterior) as antes, bool_and(a.sin_stock) as agotado,
         max(a.created_at) as alta
  from a group by a.modelo
)
select jsonb_build_object(
  'empresa', datos_tienda(),
  'secciones', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre, 'lema', s.lema, 'bajada', s.bajada, 'detalle', s.detalle, 'foto', s.foto_url, 'orden', s.orden)
                order by s.orden, s.nombre), '[]') from secciones_tienda s where s.estado = 'activa'),
  'categorias', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'nombre', k.nombre, 'orden', k.orden) order by k.orden, k.nombre), '[]')
                 from categorias k where k.estado = 'activa' and exists (select 1 from m where m.categoria_id = k.id)),
  'modelos', (select coalesce(jsonb_agg(jsonb_build_object(
       'modelo', m.modelo, 'nombre', m.nombre, 'descripcion', m.descripcion, 'info', m.info, 'video', m.video,
       'categoria_id', m.categoria_id, 'genero', m.genero, 'nuevo', m.nuevo, 'outlet', m.outlet, 'destacado', m.destacado,
       'oferta', m.oferta, 'precio', m.precio, 'antes', m.antes, 'agotado', m.agotado, 'alta', m.alta,
       'secciones', (select coalesce(jsonb_agg(distinct s), '[]') from a a3, unnest(a3.secciones) s where a3.modelo = m.modelo),
       'colores', (select jsonb_agg(jsonb_build_object('id', cg.color_id, 'nombre', cg.color, 'hex', cg.hex, 'fotos', to_jsonb(coalesce(cg.fotos, '{}')),
                    'agotado', cg.agotado, 'talles', cg.talles) order by cg.primero) from cg where cg.modelo = m.modelo))
     order by m.destacado desc, m.alta desc, m.nombre), '[]') from m)
)
$function$;

revoke execute on function public.copiar_a_modelo(bigint, text[]) from public, anon;
revoke execute on function public.guardar_fotos_color(bigint, text[]) from public, anon;
grant execute on function public.copiar_a_modelo(bigint, text[]) to authenticated;
grant execute on function public.guardar_fotos_color(bigint, text[]) to authenticated;
grant execute on function public.tienda_catalogo() to anon, authenticated;

insert into public.secciones_tienda (nombre, lema, bajada, detalle, foto_url, orden) values
 ('Running', 'Corré tu ciudad', 'Remeras que secan rápido, calzas que no rozan y capas livianas para entrenar todo el año.', '5K · 10K · 21K · 42K', 'https://ema-data-analytics.github.io/dsport-panel/plantillas/fotos/run2.jpg', 10),
 ('Trail', 'Más allá del asfalto', 'Ropa técnica para subir, bajar y volver: capas que abrigan, cortan el viento y respiran.', 'Sendero · Montaña · Ultra', 'https://ema-data-analytics.github.io/dsport-panel/plantillas/fotos/tr1.jpg', 20),
 ('Training', 'Entrená en serio', 'Para la pista, el gimnasio y el funcional. Telas que acompañan cada movimiento.', 'Pista · Gimnasio · Funcional', 'https://ema-data-analytics.github.io/dsport-panel/plantillas/fotos/tn1.jpg', 30),
 ('Outdoor', 'Afuera es mejor', 'Trekking, caminatas y días largos al aire libre, con abrigo y protección para el clima que toque.', 'Trekking · Camping · Viaje', 'https://ema-data-analytics.github.io/dsport-panel/plantillas/fotos/od1.jpg', 40),
 ('Rehabilitación', 'Volvé a moverte', 'Rodilleras, tobilleras, vendas y elementos para recuperarte de una lesión y volver a entrenar.', 'Lesiones · Kinesiología · Recuperación', null, 50),
 ('Ortopedia', 'Cuidá tu cuerpo', 'Plantillas, fajas, muñequeras y soportes para el día a día y la actividad física.', 'Plantillas · Fajas · Soportes', null, 60)
on conflict (nombre) do nothing;
