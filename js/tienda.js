/* ============================================================
   DSport · Tienda conectada al sistema
   - Maestros > Rubros de la tienda (Running, Trail, Rehabilitación, Ortopedia…): nombre, frase, texto y foto. Se ven al instante en la tienda.
   - Ficha del producto: rubros de la tienda y género; copiar datos a todo el modelo; fotos para todos los talles del mismo color.
   - Productos > Importar planilla: carga productos nuevos desde la "Planilla de carga de productos DSport" (con sus fotos).
   ============================================================ */
let SEC = [];
async function seccionesCargar() { try { SEC = (await _rpcOrig('abm_listar', { p_tabla: 'secciones_tienda' }, { silencio: true }) || []).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)); } catch (e) { } return SEC; }
const TIENDA_URL = 'https://ema-data-analytics.github.io/dsport-panel/tienda/';

/* ---------- Rubros de la tienda ---------- */
ABM.secciones = { tabla: 'secciones_tienda', titulo: 'Rubros de la tienda', icono: 'store', sub: 'Las secciones del menú de la tienda. Lo que cambies acá se ve en la tienda al recargarla', est: ['activa', 'inactiva'],
  cols: [{ t: 'Foto', k: 'foto_url', f: r => r.foto_url ? `<img src="${esc(r.foto_url)}" style="width:56px;height:34px;object-fit:cover;border-radius:5px" loading="lazy">` : '<span class="ss">sin foto</span>', x: false },
    { t: 'Rubro', k: 'nombre' }, { t: 'Frase', k: 'lema' }, { t: 'Orden', k: 'orden', f: 'n', cls: 'tr' }, { t: 'Estado', k: 'estado', f: 'e' }],
  campos: [{ k: 'nombre', l: 'Nombre del rubro', req: 1, ph: 'Ej: Rehabilitación' }, { k: 'orden', l: 'Orden en el menú', t: 'num', def: 0, ayuda: 'Menor número = más a la izquierda en el menú de la tienda.' },
    { k: 'lema', l: 'Frase grande', ph: 'Ej: Volvé a moverte', ayuda: 'Título grande de la portada del rubro.' }, { k: 'detalle', l: 'Línea chica', ph: 'Ej: Lesiones · Kinesiología · Recuperación', ayuda: 'Se ve debajo del nombre en el menú del celular.' },
    { k: 'bajada', l: 'Texto de presentación', t: 'area', ancho: 1, ayuda: 'Dos o tres líneas que explican qué se encuentra en este rubro.' },
    { k: 'foto', l: 'Foto de portada', t: 'fotos', ayuda: 'Una foto horizontal (paisaje). Si cargás varias se usa la primera. Sin foto, la tienda muestra un fondo negro con el nombre.' }] };
PAGINAS.secciones = async () => {
  await abmPagina('secciones');
  const bar = document.querySelector('.page-hdr .flex.gap2');
  if (bar) bar.insertAdjacentHTML('afterbegin', `<a class="btn btn-s" href="${TIENDA_URL}" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square"></i> Ver la tienda</a>`);
};
(() => { const g = MENU.find(x => x.s === 'Maestros'); if (g && !g.it.some(i => i[0] === 'secciones')) { const k = g.it.findIndex(i => i[0] === 'colores'); g.it.splice(k < 0 ? 3 : k + 1, 0, ['secciones', 'Rubros de la tienda', 'store']); } })();
const _abmEditarOrig = abmEditar;
abmEditar = function (clave, id) {
  if (clave !== 'secciones') return _abmEditarOrig(clave, id);
  const r = id ? PAG.abm.find(x => x.id === id) : { orden: ((PAG.abm || []).reduce((m, x) => Math.max(m, x.orden || 0), 0) + 10) };
  let W = null;
  const o = modalForm({ titulo: (id ? 'Editar · ' : 'Nuevo · ') + 'Rubro de la tienda', campos: ABM.secciones.campos, v: r, guardar: async p => {
    if (W && W.cambio()) { const urls = await W.urls('s' + (id || 'nuevo')); p.foto_url = urls[0] || null; }
    await rpc('abm_guardar', { p_tabla: 'secciones_tienda', p });
    toast('Rubro guardado. Ya se ve en la tienda.', 'g', 4000);
    PAG.abm = await rpc('abm_listar', { p_tabla: 'secciones_tienda' }); abmPintar('secciones'); seccionesCargar();
  } });
  const fw = o && o.querySelector('.fotos-w'); if (fw) W = fotosWidget(fw, r.foto_url ? [r.foto_url] : []);
};

/* ---------- Ficha del producto: rubros de la tienda, género y copiar al modelo ---------- */
(() => {
  if (CAMPOS_PRODUCTO.some(c => c.k === 'secciones')) return;
  // campos del sistema base que DSport no usa (bultos y displays de pirotecnia)
  CAMPOS_PRODUCTO.forEach(c => { if (['bulto', 'displays_por_bulto', 'display', 'precio_por_minorista'].includes(c.k)) c.oculto = 1; });
  const k = CAMPOS_PRODUCTO.findIndex(c => c.k === 'descripcion');
  CAMPOS_PRODUCTO.splice(k < 0 ? CAMPOS_PRODUCTO.length : k, 0,
    { k: 'secciones', l: 'Rubros de la tienda', t: 'chips', ancho: 1, op: () => SEC.filter(s => s.estado === 'activa').map(s => [s.id, s.nombre]), ayuda: 'En qué rubros del menú de la tienda aparece (puede estar en varios). Sin tildar = solo aparece en "Todo".' },
    { k: 'genero', l: 'Para', t: 'sel', op: [['Mujer', 'Mujer'], ['Hombre', 'Hombre'], ['Unisex', 'Unisex'], ['Niños', 'Niños']], vacio: 'Sin especificar', ayuda: 'Filtro Mujer / Hombre de la tienda.' });
  const cv = CAMPOS_PRODUCTO.find(c => c.k === 'video_url'); if (cv) cv.ayuda = 'Opcional. Link de YouTube: el video se ve dentro de la ficha de la tienda, junto a las fotos.';
  const kf = CAMPOS_PRODUCTO.findIndex(c => c.k === 'fotos');
  CAMPOS_PRODUCTO.splice(kf < 0 ? CAMPOS_PRODUCTO.length : kf + 1, 0,
    { k: '_fotos_color', l: 'Usar estas fotos en todos los talles del mismo color', t: 'bool', def: true, ancho: 1, dueno: 1, ayuda: 'Subís la foto una vez y queda en S, M, L… del mismo color.' },
    { k: '_copiar_modelo', l: 'Aplicar descripción, video, rubros de la tienda, "Para", categoría y etiquetas (nuevo, destacado, outlet) a todos los talles y colores del modelo', t: 'bool', def: true, ancho: 1, dueno: 1 });
})();
const _formHtmlTienda = formHtml;
formHtml = function (campos, v = {}, pref = 'fm') {
  let h = _formHtmlTienda(campos.map(c => c.t === 'chips' ? { ...c, t: 'text' } : c), v, pref);
  campos.filter(c => c.t === 'chips' && !c.oculto && (!c.dueno || ES_DUENO)).forEach(c => {
    const id = pref + '_' + c.k; const sel = (Array.isArray(v[c.k]) ? v[c.k] : []).map(Number);
    const chips = `<input type="hidden" id="${id}" value="${sel.join(',')}"><div style="display:flex;flex-wrap:wrap;gap:6px">${c.op().map(o => `<label style="display:inline-flex;align-items:center;gap:6px;border:1px solid ${sel.includes(Number(o[0])) ? 'var(--rojo)' : 'var(--border)'};background:${sel.includes(Number(o[0])) ? 'var(--amarillo2)' : '#fff'};border-radius:18px;padding:5px 11px;cursor:pointer;font-size:13px;user-select:none">
      <input type="checkbox" value="${o[0]}" ${sel.includes(Number(o[0])) ? 'checked' : ''} style="accent-color:var(--rojo)" onchange="chipsSync('${id}', this)">${esc(o[1])}</label>`).join('') || '<span class="ss">Todavía no hay rubros de la tienda: cargalos en Maestros → Rubros de la tienda.</span>'}</div>`;
    h = h.replace(new RegExp(`<input id="${id}" class="fi"[^>]*>`), chips);
  });
  return h;
};
function chipsSync(id, el) {
  const box = el.closest('div'); const l = el.closest('label'); l.style.borderColor = el.checked ? 'var(--rojo)' : 'var(--border)'; l.style.background = el.checked ? 'var(--amarillo2)' : '#fff';
  $(id).value = [...box.querySelectorAll('input:checked')].map(i => i.value).join(',');
}
const _formLeerTienda = formLeer;
formLeer = function (campos, v = {}, pref = 'fm') {
  const p = _formLeerTienda(campos, v, pref);
  campos.filter(c => c.t === 'chips' && c.k in p).forEach(c => { p[c.k] = p[c.k] ? String(p[c.k]).split(',').filter(Boolean).map(Number) : []; });
  return p;
};
// guardar_producto: después de guardar, copia al modelo; guardar_fotos_producto: si está tildado, a todos los talles del color
let TIENDA_FLAGS = null;
const _rpcTienda = rpc;
rpc = async function (fn, args = {}, op) {
  if (fn === 'guardar_producto' && args && args.p && args.p.video_url && !ytId(args.p.video_url)) { const m = 'El video tiene que ser un link de YouTube (ej: https://www.youtube.com/watch?v=...).'; toast(m, 'r', 6000); throw new Error(m); }
  if (fn === 'guardar_producto' && args && args.p && ('_copiar_modelo' in args.p || '_fotos_color' in args.p)) {
    const f = { copiar: !!args.p._copiar_modelo, fotos: !!args.p._fotos_color }; delete args.p._copiar_modelo; delete args.p._fotos_color;
    const id = await _rpcTienda(fn, args, op); TIENDA_FLAGS = { ...f, id };
    if (f.copiar) { const n = await _rpcTienda('copiar_a_modelo', { p_producto: id, p_campos: ['descripcion', 'info_adicional', 'video_url', 'categoria_id', 'categoria2_id', 'secciones', 'genero', 'es_nuevo', 'destacado', 'es_outlet', 'envio_por_correo'] }); if (n) toast(`Datos copiados a ${n} artículo${n === 1 ? '' : 's'} más del modelo.`, 'b', 4000); }
    return id;
  }
  if (fn === 'guardar_fotos_producto' && TIENDA_FLAGS && TIENDA_FLAGS.fotos && TIENDA_FLAGS.id === args.p_producto) {
    const n = await _rpcTienda('guardar_fotos_color', args, op); if (n > 1) toast(`Fotos guardadas en ${n} talles del mismo color.`, 'b', 4000); return n;
  }
  return _rpcTienda(fn, args, op);
};
// Columnas de la grilla de productos: por defecto sin Bulto ni Display (no se usan en DSport)
const _prodOcultasOrig = prodOcultas;
prodOcultas = function () { try { if (!PROD_OC_MEM && !localStorage.getItem('gc_prod_ocultas')) return ['Disponible', 'Lista 3', 'Bulto', 'Display']; } catch (e) { } return _prodOcultasOrig(); };
// Al entrar al panel y en cada recarga de maestros, se cargan los rubros de la tienda
const _cargarMaestrosTienda = cargarMaestros;
cargarMaestros = async function () { const r = await _cargarMaestrosTienda(); await seccionesCargar(); return r; };

/* ---------- Productos: Importar planilla de carga ---------- */
const _prodPaginaTienda = PAGINAS.productos;
PAGINAS.productos = async () => {
  await seccionesCargar();
  await _prodPaginaTienda();
  if (!ES_DUENO) return;
  const bar = document.querySelector('.page-hdr .flex.gap2'); if (!bar) return;
  bar.insertAdjacentHTML('afterbegin', `<button class="btn btn-g" onclick="importarPlanilla()"><i class="fas fa-file-import"></i> Importar planilla de carga</button>`);
};
// Saca el código del video de un link de YouTube (watch?v=, youtu.be/, shorts/, embed/). Null si no es de YouTube.
function ytId(u) { const m = String(u || '').trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null; }
const IMP = { s: v => v == null ? '' : String(typeof v === 'number' && Number.isInteger(v) ? v : v).trim(),
  num(v) { let x = IMP.s(v); if (x === '') return null; if (typeof v === 'number') return v; x = x.replace(/\$/g, '').replace(/\s/g, ''); if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); const n = Number(x); if (!isFinite(n)) throw new Error('num'); return n; },
  sn: v => ['SI', 'SÍ', 'S', 'X', '1'].includes(IMP.s(v).toUpperCase()) };
function importarLeer(wb, archivos) {
  const S = IMP.s, N = IMP.num;
  const hoja = n => { const ws = wb.Sheets[n]; if (!ws) return null; return XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, blankrows: false }).slice(1).filter(r => r.some(c => S(c))); };
  const hp = hoja('Productos'); if (!hp) throw new Error('El archivo no tiene la hoja "Productos". Usá la Planilla de carga de productos DSport.');
  const cats = (hoja('Categorías') || hoja('Rubros') || []).map(r => S(r[0])).filter(Boolean);
  const catsDb = (M.categorias || []).map(c => c.nombre.toLowerCase());
  const provs = (hoja('Proveedores') || []).filter(r => S(r[0])).map(r => ({ razon_social: S(r[0]), cuit: S(r[1]) || null, telefono: S(r[2]) || null, email: S(r[3]) || null, direccion: S(r[4]) || null, plazo_pago_dias: Math.trunc(N(r[5]) || 0), notas: S(r[6]) || null }));
  const provsDb = (M.proveedores || []).map(p => (p.razon_social || p.nombre || '').toLowerCase());
  const colores = {}; (hoja('Colores') || []).forEach(r => { if (S(r[0])) colores[S(r[0]).toLowerCase()] = { nombre: S(r[0]), codigo: S(r[1]).toUpperCase(), hex: S(r[2]) || null }; });
  (VAR.colores || []).forEach(c => { colores[c.nombre.toLowerCase()] = colores[c.nombre.toLowerCase()] || { nombre: c.nombre, codigo: c.codigo, hex: c.hex }; });
  const talles = {}; (hoja('Talles') || []).forEach(r => { if (S(r[0])) talles[S(r[0]).toLowerCase()] = { nombre: S(r[0]), orden: Math.trunc(N(r[1]) || 0) }; });
  (VAR.talles || []).forEach(t => { talles[t.nombre.toLowerCase()] = talles[t.nombre.toLowerCase()] || { nombre: t.nombre, orden: t.orden }; });
  const secs = SEC.filter(s => s.estado === 'activa').map(s => s.nombre.toLowerCase());
  const errores = [], avisos = [], filas = [];
  hp.forEach((r, k) => {
    const fila = k + 2; r = r.concat(Array(23).fill(null));
    if (![0, 1, 2, 3, 4, 9].some(i => S(r[i])) || S(r[0]).toUpperCase().startsWith('EJEMPLO:')) return;
    const e = []; const mod = S(r[0]).toUpperCase().replace(/\s/g, ''), nom = S(r[1]), rub = S(r[2]), col = S(r[3]), tal = S(r[4]);
    if (!mod) e.push('falta el código del modelo'); else if (!/^[A-Z0-9][A-Z0-9._/-]*$/.test(mod)) e.push('el código del modelo tiene caracteres no permitidos (solo letras, números, punto, guion o barra)');
    if (!nom) e.push('falta el nombre');
    if (!rub) e.push('falta la categoría'); else if (!cats.some(c => c.toLowerCase() === rub.toLowerCase()) && !catsDb.includes(rub.toLowerCase())) e.push(`la categoría "${rub}" no está en la hoja Categorías`);
    if (col && !colores[col.toLowerCase()]) e.push(`el color "${col}" no está en la hoja Colores`);
    if (tal && !talles[tal.toLowerCase()]) e.push(`el talle "${tal}" no está en la hoja Talles`);
    let cos = null, pmin = null, pmay = null, iva = null, st = null;
    try { cos = N(r[8]); pmin = N(r[9]); pmay = N(r[10]); iva = N(r[11]); st = N(r[12]); } catch (x) { e.push('hay un número mal escrito (costo, precio, IVA o stock)'); }
    if (pmin == null && !e.length) e.push('falta el precio minorista');
    if (iva != null && ![21, 10.5, 0].includes(iva)) e.push('el IVA tiene que ser 21, 10.5 o 0');
    if (st != null && (st < 0 || !Number.isInteger(st))) e.push('el stock inicial tiene que ser un número entero, sin negativos');
    const prov = S(r[7]); if (prov && !provs.some(p => p.razon_social.toLowerCase() === prov.toLowerCase()) && !provsDb.includes(prov.toLowerCase())) e.push(`el proveedor "${prov}" no está en la hoja Proveedores`);
    const sec = S(r[20]).split(/[,;]/).map(x => x.trim()).filter(Boolean);
    sec.forEach(x => { if (!secs.includes(x.toLowerCase())) e.push(`el rubro de la tienda "${x}" no existe (cargalo en Maestros → Rubros de la tienda)`); });
    const gen = S(r[21]); const genOk = { mujer: 'Mujer', hombre: 'Hombre', unisex: 'Unisex', 'niños': 'Niños', ninos: 'Niños' }[gen.toLowerCase()];
    if (gen && !genOk) e.push('"Para" tiene que ser Mujer, Hombre, Unisex o Niños');
    const video = S(r[22]); if (video && !ytId(video)) e.push('el video tiene que ser un link de YouTube (ej: https://www.youtube.com/watch?v=...)');
    const c = col ? colores[col.toLowerCase()] : null, t = tal ? talles[tal.toLowerCase()] : null;
    const codigo = mod + (c ? '-' + c.codigo : '') + (t ? '-' + t.nombre.toUpperCase().replace(/\s/g, '') : '');
    if (e.length) { errores.push({ fila, codigo, errores: e }); return; }
    filas.push({ fila, codigo, nombre: nom + (c ? ' · ' + c.nombre : '') + (t ? ' · ' + t.nombre : ''), modelo: mod, nombre_modelo: nom, rubro: rub, color: c ? c.nombre : null, talle: t ? t.nombre : null,
      descripcion: S(r[6]) || null, proveedor: prov || null, costo: cos, pmin, pmay, iva: { 21: 1, 10.5: 2, 0: 3 }[iva == null ? 21 : iva], stock: Math.trunc(st || 0), barras: S(r[13]) || null,
      nuevo: IMP.sn(r[14]), destacado: IMP.sn(r[15]), outlet: IMP.sn(r[16]), fotos: [r[17], r[18], r[19]].map(S).filter(Boolean), secciones: sec, genero: genOk || null, video: video || null });
  });
  const vistos = {}; filas.forEach(f => { if (vistos[f.codigo]) errores.push({ fila: f.fila, codigo: f.codigo, errores: [`código repetido (también en la fila ${vistos[f.codigo]})`] }); else vistos[f.codigo] = f.fila; });
  const mods = {}; filas.forEach(f => { const m = mods[f.modelo] = mods[f.modelo] || f; if (m !== f && (m.nombre_modelo !== f.nombre_modelo || m.rubro.toLowerCase() !== f.rubro.toLowerCase())) errores.push({ fila: f.fila, codigo: f.codigo, errores: [`el modelo ${f.modelo} tiene otro nombre o categoría en la fila ${m.fila}`] }); });
  const malas = new Set(errores.map(x => x.fila)); const ok = filas.filter(f => !malas.has(f.fila));
  ok.forEach(f => { if (!f.fotos.length) { const o = ok.find(g => g.modelo === f.modelo && g.color === f.color && g.fotos.length); if (o) f.fotos = o.fotos; } });
  // el video es del modelo: alcanza con ponerlo en una fila
  ok.forEach(f => { if (!f.video) { const o = ok.find(g => g.modelo === f.modelo && g.video); if (o) f.video = o.video; } });
  // fotos por nombre de archivo: tienen que estar entre los archivos elegidos
  const porNombre = {}; (archivos || []).forEach(a => { porNombre[a.name.toLowerCase()] = a; porNombre[a.name.toLowerCase().replace(/\.[^.]+$/, '')] = a; });
  const faltan = new Set();
  ok.forEach(f => { f.fotos = f.fotos.filter(u => { if (/^https:\/\//i.test(u)) return true; if (porNombre[u.toLowerCase()] || porNombre[u.toLowerCase().replace(/\.[^.]+$/, '')]) return true; faltan.add(u); return false; }); });
  if (faltan.size) avisos.push(`No elegiste ${faltan.size === 1 ? 'la foto' : 'estas fotos'}: ${[...faltan].slice(0, 12).join(', ')}${faltan.size > 12 ? '…' : ''}. Esos artículos se cargan sin esa foto (después se la podés subir desde la ficha).`);
  const payload = { rubros: cats.map((n, i) => ({ nombre: n, orden: (i + 1) * 10 })), proveedores: provs, colores_nuevos: Object.values(colores), talles_nuevos: Object.values(talles), filas: ok };
  return { payload, errores, avisos, porNombre };
}
function importarPlanilla() {
  const mid = 'ip' + uid(); let LEIDO = null; let FOTOS = [];
  const o = showModal(modalHdr('<i class="fas fa-file-import"></i> Importar planilla de carga de productos') + `<div class="mb2">
    <div class="alert al-i">Usá la <b>Planilla de carga de productos DSport</b>. Cada fila es un talle-color. Primero se revisa todo y se muestra qué se va a cargar; recién cuando tocás <b>Cargar</b> se graba. Los códigos que ya existen no se tocan.</div>
    <div class="fr"><div class="fg"><label class="fl req">1. Planilla (Excel)</label><input id="${mid}_x" type="file" accept=".xlsx,.xls" class="fi"></div>
    <div class="fg"><label class="fl">2. Fotos (opcional)</label><input id="${mid}_f" type="file" accept="image/*" multiple class="fi"><div class="ss">Si en la planilla pusiste el nombre del archivo de la foto (ej: rem01-negro.jpg), elegí acá esas fotos. Podés elegir muchas a la vez.</div></div></div>
    <div id="${mid}_r" class="mt3"></div></div>
    <div class="mf"><button class="btn btn-s" onclick="closeModal(this)">Cerrar</button><button class="btn btn-b" id="${mid}_rev" disabled><i class="fas fa-magnifying-glass"></i> Revisar</button><button class="btn btn-p" id="${mid}_ok" disabled><i class="fas fa-upload"></i> Cargar</button></div>`, 'md-xl');
  const res = $(mid + '_r');
  const leer = async () => {
    const fx = $(mid + '_x').files[0]; FOTOS = [...$(mid + '_f').files]; $(mid + '_ok').disabled = true; LEIDO = null;
    if (!fx) { $(mid + '_rev').disabled = true; return; }
    $(mid + '_rev').disabled = false;
  };
  $(mid + '_x').onchange = leer; $(mid + '_f').onchange = leer;
  const prueba = async (payload) => {
    try { await _rpcTienda('importar_productos', { p: payload, p_aplicar: false }, { silencio: true }); return { error: 'La prueba no devolvió resultado.' }; }
    catch (e) { const m = String(e.message || e); const i = m.indexOf('VISTA_PREVIA'); if (i >= 0) return { ok: JSON.parse(m.slice(i + 12)) }; return { error: traducirError(e) }; }
  };
  $(mid + '_rev').onclick = async () => {
    const b = $(mid + '_rev'); b.disabled = true; res.innerHTML = '<div class="alert al-i">Revisando la planilla…</div>';
    try {
      const fx = $(mid + '_x').files[0];
      const wb = XLSX.read(await fx.arrayBuffer(), { type: 'array' });
      LEIDO = importarLeer(wb, FOTOS);
      const { payload, errores, avisos } = LEIDO;
      let h = '';
      if (errores.length) h += `<div class="alert al-r"><b>${errores.length} fila${errores.length === 1 ? '' : 's'} con errores</b> (no se cargan hasta que las corrijas):<ul style="margin:6px 0 0 18px">${errores.slice(0, 40).map(x => `<li>Fila ${x.fila}${x.codigo ? ' · <span class="mono">' + esc(x.codigo) + '</span>' : ''}: ${esc(x.errores.join('; '))}</li>`).join('')}</ul>${errores.length > 40 ? '<div class="ss">…y ' + (errores.length - 40) + ' más.</div>' : ''}</div>`;
      avisos.forEach(a => { h += `<div class="alert al-w">${esc(a)}</div>`; });
      if (!payload.filas.length) { res.innerHTML = h + '<div class="alert al-w">No hay filas para cargar. Completá la hoja Productos (la hoja Ejemplo no se carga).</div>'; b.disabled = false; return; }
      const pre = JSON.parse(JSON.stringify(payload)); pre.filas.forEach(f => { f.fotos = f.fotos.map(u => /^https:/i.test(u) ? u : 'https://pendiente.dsport/' + encodeURIComponent(u)); });
      const r = await prueba(pre);
      if (r.error) { res.innerHTML = h + `<div class="alert al-r">La prueba en el sistema dio error: ${esc(r.error)}</div>`; b.disabled = false; return; }
      const x = r.ok; const nuevos = x.articulos;
      h = `<div class="alert ${nuevos ? 'al-g' : 'al-w'}"><b>Se van a cargar ${nuevos} artículo${nuevos === 1 ? '' : 's'}</b> de ${x.modelos} modelo${x.modelos === 1 ? '' : 's'}, con ${x.fotos} foto${x.fotos === 1 ? '' : 's'} y ${fmtN(x.unidades_stock)} unidades de stock inicial.`
        + (x.categorias_nuevas ? ` Se crean ${x.categorias_nuevas} categoría${x.categorias_nuevas === 1 ? '' : 's'} nueva${x.categorias_nuevas === 1 ? '' : 's'}.` : '') + (x.proveedores_nuevos ? ` Se crean ${x.proveedores_nuevos} proveedor${x.proveedores_nuevos === 1 ? '' : 'es'} nuevo${x.proveedores_nuevos === 1 ? '' : 's'}.` : '')
        + (x.ya_existian.length ? `<br>Ya existían y <b>no se tocan</b>: ${x.ya_existian.length} (${esc(x.ya_existian.slice(0, 8).join(', '))}${x.ya_existian.length > 8 ? '…' : ''}).` : '') + '</div>' + h;
      h += `<div class="panel"><table><thead><tr><th>Fila</th><th>Código</th><th>Artículo</th><th>Categoría</th><th>Rubros tienda</th><th class="tr">Precio</th><th class="tr">Stock</th><th class="tr">Fotos</th><th>Video</th></tr></thead><tbody>${payload.filas.slice(0, 60).map(f => `<tr><td>${f.fila}</td><td class="mono">${esc(f.codigo)}${x.ya_existian.includes(f.codigo) ? ' <span class="badge ba">ya existe</span>' : ''}</td><td>${esc(f.nombre)}</td><td>${esc(f.rubro)}</td><td>${esc(f.secciones.join(', '))}</td><td class="tr mono">${fmt(f.pmin)}</td><td class="tr mono">${f.stock}</td><td class="tr">${f.fotos.length}</td><td>${f.video ? '<i class="fas fa-circle-play" style="color:#c00"></i> sí' : ''}</td></tr>`).join('')}</tbody></table>${payload.filas.length > 60 ? `<div class="ss" style="padding:8px">…y ${payload.filas.length - 60} filas más.</div>` : ''}</div>`;
      res.innerHTML = h; $(mid + '_ok').disabled = !nuevos;
    } catch (e) { res.innerHTML = `<div class="alert al-r">No se pudo leer la planilla: ${esc(e.message || e)}</div>`; }
    b.disabled = false;
  };
  $(mid + '_ok').onclick = async () => {
    if (!LEIDO) return;
    const { payload, porNombre } = LEIDO;
    if (!await confirmar(`¿Cargar los artículos de la planilla? Los que ya existen no se tocan.`)) return;
    const b = $(mid + '_ok'); b.disabled = true; $(mid + '_rev').disabled = true;
    try {
      const subidas = {}; const nombres = [...new Set(payload.filas.flatMap(f => f.fotos).filter(u => !/^https:/i.test(u)))];
      for (let i = 0; i < nombres.length; i++) {
        res.innerHTML = `<div class="alert al-i">Subiendo foto ${i + 1} de ${nombres.length}…</div>`;
        const a = porNombre[nombres[i].toLowerCase()] || porNombre[nombres[i].toLowerCase().replace(/\.[^.]+$/, '')];
        subidas[nombres[i]] = await fotoSubir('importacion', await fotoComprimir(a));
      }
      payload.filas.forEach(f => { f.fotos = f.fotos.map(u => subidas[u] || u); });
      res.innerHTML = '<div class="alert al-i">Cargando en el sistema…</div>';
      const r = await rpc('importar_productos', { p: payload, p_aplicar: true });
      res.innerHTML = `<div class="alert al-g"><b>Listo: ${r.articulos} artículo${r.articulos === 1 ? '' : 's'} cargado${r.articulos === 1 ? '' : 's'}</b> (${r.modelos} modelo${r.modelos === 1 ? '' : 's'}, ${r.fotos} foto${r.fotos === 1 ? '' : 's'}${r.ajuste_stock ? ', stock inicial en el ajuste ' + esc(r.ajuste_stock) : ''}). Ya se ven en la tienda.</div>`;
      toast('Planilla cargada', 'g', 5000);
      await cargarMaestros(); PAG.prods = await rpc('abm_listar', { p_tabla: 'productos' }); productosPintar();
    } catch (e) { res.innerHTML = `<div class="alert al-r">No se cargó nada: ${esc(traducirError(e))}</div>`; $(mid + '_rev').disabled = false; }
  };
}
