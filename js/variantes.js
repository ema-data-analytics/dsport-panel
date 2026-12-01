/* ============================================================
   DSport · Talles y colores (opción A: cada talle-color es un artículo)
   - Maestros > Talles y Maestros > Colores (ABM igual al resto)
   - Productos: "Nuevo modelo" crea de una vez todos los artículos de la grilla talle x color
   - Productos: "Precio por modelo" cambia precios/costo de todas las variantes juntas
   - Ficha del producto: muestra y permite corregir modelo, talle y color
   ============================================================ */
let VAR = { talles: [], colores: [] };
async function variantesCargar() { try { VAR = await _rpcOrig('variantes_maestros', {}, { silencio: true }) || VAR; } catch (e) { } return VAR; }
OPC.talles = () => (VAR.talles || []).map(t => [t.id, t.nombre]);
OPC.colores = () => (VAR.colores || []).map(c => [c.id, c.nombre]);

// Maestros de talles y colores
ABM.talles = { titulo: 'Talles', icono: 'ruler', sub: 'Talles de ropa y calzado (el orden es el de la grilla y el catálogo)', est: ['activo', 'inactivo'],
  cols: [{ t: 'Talle', k: 'nombre' }, { t: 'Orden', k: 'orden', f: 'n', cls: 'tr' }, { t: 'Estado', k: 'estado', f: 'e' }],
  campos: [{ k: 'nombre', l: 'Talle', req: 1, ph: 'Ej: M, 42, Único' }, { k: 'orden', l: 'Orden', t: 'num', def: 0, ayuda: 'Menor número = aparece primero (XS 10, S 20, M 30…).' }] };
ABM.colores = { titulo: 'Colores', icono: 'palette', sub: 'Colores de los artículos', est: ['activo', 'inactivo'],
  cols: [{ t: '', k: 'hex', f: r => `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;border:1px solid #d4d4d8;background:${esc(r.hex || '#fff')}"></span>`, x: false }, { t: 'Color', k: 'nombre' }, { t: 'Código', k: 'codigo' }, { t: 'Estado', k: 'estado', f: 'e' }],
  campos: [{ k: 'nombre', l: 'Color', req: 1 }, { k: 'codigo', l: 'Código (va en el código del artículo)', req: 1, ph: 'Ej: NEG', ayuda: 'Hasta 4 letras o números, en mayúscula. Ej: remera REM01 negra talle M = REM01-NEG-M.' }, { k: 'hex', l: 'Color de muestra', ph: '#111111', ayuda: 'Opcional. Se ve como circulito en el catálogo.' }] };
PAGINAS.talles = () => abmPagina('talles');
PAGINAS.colores = () => abmPagina('colores');
(() => { const g = MENU.find(x => x.s === 'Maestros'); if (g && !g.it.some(i => i[0] === 'talles')) { const k = g.it.findIndex(i => i[0] === 'categorias'); g.it.splice(k + 1, 0, ['talles', 'Talles', 'ruler'], ['colores', 'Colores', 'palette']); } })();
// Cada vez que se recargan los maestros (al entrar y al guardar un talle o color) se recargan talles y colores
const _cargarMaestrosOrig = cargarMaestros;
cargarMaestros = async function () { const r = await _cargarMaestrosOrig(); await variantesCargar(); return r; };
// El código del modelo siempre en mayúscula (la base no acepta minúsculas ni espacios)
const _rpcOrig = rpc;
rpc = function (fn, args = {}, op) {
  if (fn === 'guardar_producto' && args && args.p && typeof args.p.modelo_codigo === 'string') args.p.modelo_codigo = args.p.modelo_codigo.toUpperCase().replace(/\s+/g, '') || null;
  return _rpcOrig(fn, args, op);
};

// Ficha del producto: modelo, talle y color (antes de la descripción)
(() => {
  if (CAMPOS_PRODUCTO.some(c => c.k === 'modelo_codigo')) return;
  const k = CAMPOS_PRODUCTO.findIndex(c => c.k === 'descripcion');
  CAMPOS_PRODUCTO.splice(k < 0 ? CAMPOS_PRODUCTO.length : k, 0,
    { k: 'modelo_codigo', l: 'Código del modelo', ph: 'Ej: REM01', ayuda: 'Agrupa los talles y colores del mismo artículo (en el catálogo se ven juntos). Vacío = artículo suelto.' },
    { k: 'color_id', l: 'Color', t: 'sel', op: OPC.colores, vacio: 'Sin color' },
    { k: 'talle_id', l: 'Talle', t: 'sel', op: OPC.talles, vacio: 'Sin talle' });
})();

// Productos: botones "Nuevo modelo" y "Precio por modelo"
const _prodPaginaOrig = PAGINAS.productos;
PAGINAS.productos = async () => {
  await variantesCargar();
  await _prodPaginaOrig();
  if (!ES_DUENO) return;
  const bar = document.querySelector('.page-hdr .flex.gap2'); if (!bar) return;
  bar.insertAdjacentHTML('afterbegin', `<button class="btn btn-p" onclick="modeloNuevo()"><i class="fas fa-shirt"></i> Nuevo modelo (talles y colores)</button><button class="btn btn-w" onclick="modeloPrecio()"><i class="fas fa-layer-group"></i> Precio por modelo</button>`);
};

function chipsHtml(lista, cls, conHex) {
  return `<div style="display:flex;flex-wrap:wrap;gap:6px">${lista.map(x => `<label class="${cls}" style="display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);border-radius:18px;padding:5px 11px;cursor:pointer;font-size:13px;user-select:none;background:#fff">
    <input type="checkbox" value="${x.id}" style="accent-color:var(--rojo)">${conHex ? `<span style="width:14px;height:14px;border-radius:50%;border:1px solid #d4d4d8;background:${esc(x.hex || '#fff')}"></span>` : ''}${esc(x.nombre)}</label>`).join('')}</div>`;
}
function modeloNuevo() {
  const mid = 'mn' + uid();
  const o = showModal(modalHdr('<i class="fas fa-shirt"></i> Nuevo modelo con talles y colores') + `<div class="mb2">
    <div class="alert al-i">Cargás el modelo una sola vez y se crea un artículo por cada talle y color, cada uno con su stock y su código. Ej: REM01 negro M = <b>REM01-NEG-M</b>. Si el modelo ya existe, solo se agregan las combinaciones que falten.</div>
    <div class="fr"><div class="fg"><label class="fl req">Código del modelo</label><input id="${mid}_c" class="fi mono" placeholder="Ej: REM01" style="text-transform:uppercase"></div>
    <div class="fg"><label class="fl req">Nombre</label><input id="${mid}_n" class="fi" placeholder="Ej: Remera Dry-Fit hombre"></div>
    <div class="fg"><label class="fl req">Categoría</label><select id="${mid}_cat" class="fs"><option value="">Elegí…</option>${OPC.categorias().map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select></div>
    <div class="fg"><label class="fl">IVA</label><select id="${mid}_iva" class="fs">${OPC.alicuotas().map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select></div>
    <div class="fg"><label class="fl">Precio minorista (final)</label><input id="${mid}_pmin" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Precio mayorista (final)</label><input id="${mid}_pmay" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Costo del proveedor (sin IVA)</label><input id="${mid}_cos" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Descripción (catálogo)</label><input id="${mid}_d" class="fi" placeholder="Opcional"></div></div>
    <div class="fg"><label class="fl">Colores</label>${chipsHtml(VAR.colores, 'chc', true)}</div>
    <div class="fg"><label class="fl">Talles</label>${chipsHtml(VAR.talles, 'cht', false)}</div>
    <div id="${mid}_r" class="alert al-w" style="margin-top:10px">Elegí colores y/o talles.</div></div>
    <div class="mf"><button class="btn btn-s" onclick="closeModal(this)">Cancelar</button><button class="btn btn-p" id="${mid}_ok"><i class="fas fa-wand-magic-sparkles"></i> Crear artículos</button></div>`, 'md-lg');
  const sel = cls => [...o.querySelectorAll('.' + cls + ' input:checked')].map(i => Number(i.value));
  const resumen = () => {
    const c = sel('chc'), t = sel('cht'); const n = (c.length || t.length) ? (c.length || 1) * (t.length || 1) : 0;
    o.querySelectorAll('.chc,.cht').forEach(l => { const on = l.querySelector('input').checked; l.style.background = on ? 'var(--amarillo2)' : '#fff'; l.style.borderColor = on ? 'var(--rojo)' : 'var(--border)'; });
    const cod = (val(mid + '_c') || 'MODELO').toUpperCase();
    const ej = n ? cod + (c.length ? '-' + VAR.colores.find(x => x.id === c[0]).codigo : '') + (t.length ? '-' + VAR.talles.find(x => x.id === t[0]).nombre.toUpperCase().replace(/\s/g, '') : '') : '';
    $(mid + '_r').innerHTML = n ? `Se van a crear hasta <b>${n}</b> artículos (${c.length || 'sin'} color${c.length === 1 ? '' : 'es'} × ${t.length || 'sin'} talle${t.length === 1 ? '' : 's'}). Ejemplo: <b class="mono">${esc(ej)}</b>` : 'Elegí colores y/o talles.';
    $(mid + '_r').className = 'alert ' + (n ? 'al-g' : 'al-w');
  };
  o.addEventListener('change', resumen); $(mid + '_c').addEventListener('input', resumen);
  $(mid + '_ok').onclick = async () => {
    const c = sel('chc'), t = sel('cht');
    const p = { modelo_codigo: (val(mid + '_c') || '').toUpperCase().trim(), nombre: val(mid + '_n'), categoria_id: Number($(mid + '_cat').value) || null, alicuota_iva_id: Number($(mid + '_iva').value) || 1,
      precio_minorista: numIn(mid + '_pmin'), precio_mayorista: numIn(mid + '_pmay'), costo: numIn(mid + '_cos'), descripcion: val(mid + '_d') || null, unidad_id: 1, controla_stock: true, colores: c, talles: t };
    if (!p.modelo_codigo) return toast('Indicá el código del modelo.', 'r');
    if (!p.nombre) return toast('Indicá el nombre.', 'r');
    if (!p.categoria_id) return toast('Elegí la categoría.', 'r');
    if (!c.length && !t.length) return toast('Elegí al menos un color o un talle.', 'r');
    if (p.precio_minorista == null && p.precio_mayorista == null) return toast('Cargá al menos el precio minorista o el mayorista: sin precio no se puede vender.', 'r');
    ['precio_minorista', 'precio_mayorista', 'costo'].forEach(k => { if (p[k] == null) delete p[k]; });
    const b = $(mid + '_ok'); b.disabled = true;
    try {
      const r = await rpc('generar_variantes', { p });
      o.remove();
      toast(`Modelo ${r.modelo}: ${r.creados.length} artículo${r.creados.length === 1 ? '' : 's'} creado${r.creados.length === 1 ? '' : 's'}` + (r.ya_existian ? ` · ${r.ya_existian} ya existía${r.ya_existian === 1 ? '' : 'n'}` : ''), 'g', 7000);
      PAG.prods = await rpc('abm_listar', { p_tabla: 'productos' });
      const fi = document.querySelector('.fbar input'); if (fi) fi.value = r.modelo; productosPintar();
    } catch (e) { b.disabled = false; }
  };
}
function modeloPrecio() {
  const mods = [...new Set((PAG.prods || []).filter(p => p.modelo_codigo).map(p => p.modelo_codigo))].sort();
  if (!mods.length) return toast('Todavía no hay modelos con talles y colores.', 'w');
  const mid = 'mp' + uid();
  const nomDe = m => { const p = PAG.prods.find(x => x.modelo_codigo === m); return p ? p.nombre.split(' · ')[0] : ''; };
  const o = showModal(modalHdr('<i class="fas fa-layer-group"></i> Precio por modelo') + `<div class="mb2">
    <div class="alert al-i">Cambia el precio (y el costo si lo cargás) de <b>todos los talles y colores</b> del modelo. Lo que dejes vacío no se toca.</div>
    <div class="fg"><label class="fl req">Modelo</label><select id="${mid}_m" class="fs"><option value="">Elegí…</option>${mods.map(m => `<option value="${esc(m)}">${esc(m)} · ${esc(nomDe(m))} (${PAG.prods.filter(p => p.modelo_codigo === m).length} art.)</option>`).join('')}</select></div>
    <div class="fr"><div class="fg"><label class="fl">Precio minorista (final)</label><input id="${mid}_pmin" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Precio mayorista (final)</label><input id="${mid}_pmay" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Precio lista 3 (final)</label><input id="${mid}_pl3" type="number" step="any" class="fi mono"></div>
    <div class="fg"><label class="fl">Costo del proveedor (sin IVA)</label><input id="${mid}_cos" type="number" step="any" class="fi mono"></div></div>
    <div id="${mid}_a" class="ss"></div></div>
    <div class="mf"><button class="btn btn-s" onclick="closeModal(this)">Cancelar</button><button class="btn btn-p" id="${mid}_ok"><i class="fas fa-check"></i> Aplicar a todo el modelo</button></div>`, 'md-sm');
  $(mid + '_m').onchange = () => { const m = $(mid + '_m').value; const ps = PAG.prods.filter(p => p.modelo_codigo === m); const pr = [...new Set(ps.map(p => p.precio_minorista))];
    $(mid + '_a').innerHTML = m ? `Precio minorista actual: ${pr.map(x => x == null ? 'sin precio' : fmt(x)).join(' / ')}${pr.length > 1 ? ' <b class="td">(no todos iguales)</b>' : ''}` : ''; };
  $(mid + '_ok').onclick = async () => {
    const m = $(mid + '_m').value; if (!m) return toast('Elegí el modelo.', 'r');
    const p = {}; [['precio_minorista', '_pmin'], ['precio_mayorista', '_pmay'], ['precio_lista3', '_pl3'], ['costo', '_cos']].forEach(([k, s]) => { const v = numIn(mid + s); if (v != null) p[k] = v; });
    if (!Object.keys(p).length) return toast('Cargá al menos un precio o el costo.', 'r');
    const n = PAG.prods.filter(x => x.modelo_codigo === m).length;
    if (!await confirmar(`¿Aplicar a los <b>${n}</b> artículos del modelo <b>${esc(m)}</b>?`)) return;
    const r = await rpc('modelo_aplicar', { p_modelo: m, p });
    o.remove(); toast(`Precios aplicados a ${r} artículos del modelo ${m}. Precios recalculados.`, 'g', 6000);
    PAG.prods = await rpc('abm_listar', { p_tabla: 'productos' }); productosPintar();
  };
}
