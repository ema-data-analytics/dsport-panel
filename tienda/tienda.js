/* ===== DSport · Tienda online (diseño A) conectada al sistema =====
   Todo lo que se ve sale de la base en el momento: rubros de la tienda, productos, fotos, precios, stock y datos del negocio.
   Cada vez que alguien abre o recarga la página, ve lo último que cargó la dueña en el panel. */
var SB_URL = 'https://xaeowgsnvnjdkkxiatbe.supabase.co', SB_KEY = 'sb_publishable_IzWtvLDBDWval2bKfyRsPw_qeCz0Xm9';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var plata = function (n) { return '$ ' + Math.round(Number(n) || 0).toLocaleString('es-AR'); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
function llamar(fn, args) {
  return fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.message) || 'Error del servidor'); return j; }); });
}
function slug(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

var EMP = {}, DISC = [], CATS = [], PROD = [], COLORES = {};
function armarDatos(d) {
  EMP = d.empresa || {};
  var secId = {};
  DISC = (d.secciones || []).map(function (s) { var x = { id: slug(s.nombre) || ('s' + s.id), sid: s.id, nom: s.nombre, lema: s.lema || s.nombre, bajada: s.bajada || '', km: s.detalle || '', foto: s.foto }; secId[s.id] = x.id; return x; });
  CATS = (d.categorias || []).map(function (c) { return { id: 'k' + c.id, nom: c.nombre }; });
  COLORES = {};
  PROD = (d.modelos || []).map(function (m) {
    var cols = (m.colores || []).map(function (c) {
      var key = c.id == null ? 'u' : 'c' + c.id;
      COLORES[key] = [c.nombre || 'Único', c.hex || '#d9d9d9'];
      return { key: key, fotos: c.fotos || [], talles: c.talles || [], agotado: c.agotado };
    });
    var talles = []; cols.forEach(function (c) { c.talles.forEach(function (t) { var n = t.talle || 'Único'; if (talles.indexOf(n) < 0) talles.push(n); }); });
    var primero = cols[0] && cols[0].talles[0] ? cols[0].talles[0].id : 0;
    return { id: primero, modelo: m.modelo, nom: m.nombre, cat: 'k' + m.categoria_id, disc: (m.secciones || []).map(function (s) { return secId[s]; }).filter(Boolean),
      gen: m.genero || 'Unisex', precio: Number(m.precio), antes: m.antes ? Number(m.antes) : null, col: cols.map(function (c) { return c.key; }), cols: cols, talles: talles,
      badge: m.agotado ? 'Sin stock' : m.oferta ? 'Oferta' : m.outlet ? 'Outlet' : m.nuevo ? 'Nuevo' : '', nuevo: !!m.nuevo, destacado: !!m.destacado, agotado: !!m.agotado,
      desc: m.descripcion || '', info: m.info || '', video: m.video || '', alta: m.alta };
  });
}
var porId = function (id) { return PROD.filter(function (p) { return p.id === +id; })[0]; };
var discPorId = function (id) { return DISC.filter(function (d) { return d.id === id; })[0]; };
var catPorId = function (id) { return CATS.filter(function (c) { return c.id === id; })[0]; };
function colorDe(p, key) { return p.cols.filter(function (c) { return c.key === key; })[0] || p.cols[0]; }
function talleDe(p, key, t) { var c = colorDe(p, key); return c ? c.talles.filter(function (x) { return (x.talle || 'Único') === t; })[0] : null; }
var agotado = function (p, c, t) { var x = talleDe(p, c, t); return !x || x.sin_stock; };
function fotosDe(p, key) { var c = colorDe(p, key); if (c && c.fotos.length) return c.fotos; for (var i = 0; i < p.cols.length; i++) if (p.cols[i].fotos.length) return p.cols[i].fotos; return []; }

/* ---------- Imagen del producto: la foto que cargó la dueña (por color) ---------- */
function prenda(p, colId, cls, n) {
  var f = fotosDe(p, colId || p.col[0]); var k = cls === 'mini-svg' ? 'pr-img pr-mini' : 'pr-img';
  if (!f.length) return '<span class="' + k + ' pr-vacia"><b>DSPORT</b><small>Foto próximamente</small></span>';
  return '<img class="' + k + '" src="' + esc(f[(n || 0) % f.length]) + '" alt="' + esc(p.nom + ' ' + (COLORES[colId || p.col[0]] || [''])[0]) + '" loading="lazy" decoding="async">';
}
/* ---------- Foto de cada rubro (la carga la dueña en Rubros de la tienda) ---------- */
function fotoD(d, i, cls, eager) {
  if (!d || !d.foto) return '<div class="' + (cls || 'foto') + ' foto-vacia"><span>' + esc(d ? d.nom : 'DSport') + '</span></div>';
  return '<img class="' + (cls || 'foto') + '" src="' + esc(d.foto) + '" alt="" ' + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async">';
}

/* ---------- Pedido (se guarda en este navegador hasta enviarlo) ---------- */
var CARRO = [];
try { CARRO = JSON.parse(localStorage.getItem('dsport_tienda_carro') || '[]'); } catch (e) { CARRO = []; }
function guardarCarro() { try { localStorage.setItem('dsport_tienda_carro', JSON.stringify(CARRO)); } catch (e) {} pintarCantidad(); }
function limpiarCarro() { CARRO = CARRO.filter(function (i) { var p = porId(i.id); var t = p && talleDe(p, i.col, i.talle); if (t) { i.pid = t.id; i.precio = Number(t.precio); } return t && !t.sin_stock; }); guardarCarro(); }
function cantCarro() { return CARRO.reduce(function (a, i) { return a + i.cant; }, 0); }
function totalCarro() { return CARRO.reduce(function (a, i) { return a + (i.precio || 0) * i.cant; }, 0); }
function pintarCantidad() { $$('.js-cant').forEach(function (e) { var n = cantCarro(); e.textContent = n; e.hidden = !n; e.classList.remove('salta'); void e.offsetWidth; e.classList.add('salta'); }); }
function agregar(p, col, talle, cant) {
  var t = talleDe(p, col, talle); if (!t) return;
  var it = CARRO.filter(function (i) { return i.id === p.id && i.col === col && i.talle === talle; })[0];
  if (it) it.cant += cant; else CARRO.push({ id: p.id, col: col, talle: talle, cant: cant, pid: t.id, precio: Number(t.precio) });
  guardarCarro();
}
function aviso(txt, link) {
  var t = $('#aviso'); if (!t) { t = document.createElement('div'); t.id = 'aviso'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = '<span>' + txt + '</span>' + (link ? '<a href="#pedido">Ver pedido</a>' : '');
  t.classList.add('ver'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('ver'); }, 2800);
}
function visita(tipo, extra) {
  var v; try { v = localStorage.getItem('dsport_vis'); if (!v) { v = Math.random().toString(36).slice(2, 12); localStorage.setItem('dsport_vis', v); } } catch (e) {}
  var dis = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'celular' : /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'pc';
  var p = { tipo: tipo, visitante: v, dispositivo: dis }; for (var k in extra) p[k] = extra[k];
  llamar('registrar_visita', { p: p }).catch(function () {});
}

/* ---------- Bloques compartidos ---------- */
var BUSCA = '';
function filtrar(o) {
  return PROD.filter(function (p) {
    return (!o.disc || p.disc.indexOf(o.disc) >= 0) && (!o.cat || p.cat === o.cat) && (!o.gen || p.gen === o.gen || p.gen === 'Unisex');
  });
}
function ordenar(l, o) {
  l = l.slice();
  if (o === 'menor') l.sort(function (a, b) { return a.precio - b.precio; });
  if (o === 'mayor') l.sort(function (a, b) { return b.precio - a.precio; });
  if (o === 'nuevo') l.sort(function (a, b) { return String(b.alta).localeCompare(String(a.alta)); });
  return l.sort(function (a, b) { return a.agotado - b.agotado; });
}
function precioHTML(p, precio) { precio = precio || p.precio; return '<span class="precio">' + plata(precio) + '</span>' + (p.antes && p.antes > precio ? ' <s class="antes">' + plata(p.antes) + '</s>' : ''); }
function badgeHTML(p) { return p.badge ? '<span class="badge badge-' + slug(p.badge.split(' ')[0]) + '">' + p.badge + '</span>' : ''; }
function puntos(p) { if (p.col.length < 2) return ''; var mas = p.col.length > 3 ? '<em>+' + (p.col.length - 3) + '</em>' : ''; return '<span class="puntos">' + p.col.slice(0, 3).map(function (c) { return '<i style="background:' + esc(COLORES[c][1]) + '" title="' + esc(COLORES[c][0]) + '"></i>'; }).join('') + mas + '</span>'; }
function tarjeta(p) {
  var sub = [p.gen !== 'Unisex' ? p.gen : '', p.col.length > 1 ? p.col.length + ' colores' : (p.col[0] && COLORES[p.col[0]][0] !== 'Único' ? COLORES[p.col[0]][0] : '')].filter(Boolean).join(' · ');
  return '<a class="card' + (p.agotado ? ' card-ag' : '') + '" href="#p-' + p.id + '"><div class="card-img">' + prenda(p) + badgeHTML(p) + '</div>' +
    '<div class="card-txt"><div class="card-nom">' + esc(p.nom) + '</div><div class="card-sub">' + esc(sub) + '</div>' + puntos(p) + '<div class="card-pr">' + precioHTML(p) + '</div></div></a>';
}
function fila(lista, cls) {
  if (!lista.length) return '<p class="vacio-fila">Pronto vas a encontrar productos acá.</p>';
  return '<div class="fila ' + (cls || '') + '"><button class="fila-btn ant" aria-label="Anteriores">‹</button><div class="fila-scroll">' +
    lista.map(tarjeta).join('') + '</div><button class="fila-btn sig" aria-label="Siguientes">›</button></div>';
}
function migas(items) { return '<nav class="migas" aria-label="Ubicación">' + items.map(function (i) { return i[1] ? '<a href="' + i[1] + '">' + esc(i[0]) + '</a>' : '<span>' + esc(i[0]) + '</span>'; }).join('<b>/</b>') + '</nav>'; }
function waNum() { return String(EMP.whatsapp || '').replace(/\D/g, ''); }

var SEL = { col: null, talle: null, cant: 1, foto: 0 };
// Video del producto: link de YouTube cargado en el panel. Se reproduce dentro de la ficha, junto a las fotos.
function ytId(u) { var m = String(u || '').trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null; }
function videoHTML(id) { return '<iframe class="pr-vid" src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1&modestbranding=1" title="Video del producto" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'; }
function vistaProducto(p) {
  SEL = { col: (p.cols.filter(function (c) { return !c.agotado; })[0] || p.cols[0]).key, talle: null, cant: 1, foto: 0 };
  var d = discPorId(p.disc[0]); var cat = catPorId(p.cat);
  var rel = PROD.filter(function (x) { return x.id !== p.id && (d ? x.disc.indexOf(d.id) >= 0 : x.cat === p.cat); }).slice(0, 8);
  var unico = p.talles.length === 1 && p.talles[0] === 'Único';
  visita('producto', { producto_id: p.id });
  return '<section class="ficha envolt">' + migas([['Inicio', '#inicio']].concat(d ? [[d.nom, '#d-' + d.id]] : []).concat(cat ? [[cat.nom, '#l-' + (d ? d.id : 'todo') + '-' + cat.id]] : []).concat([[p.nom]])) +
    '<div class="ficha-grid"><div class="ficha-galeria"><div class="ficha-img" id="ficha-img">' + prenda(p, SEL.col) + badgeHTML(p) + '</div><div class="ficha-fotos" id="ficha-fotos"></div>' +
    (p.col.length > 1 ? '<div class="ficha-mini">' + p.col.map(function (c) { return '<button class="mini" data-col="' + c + '" aria-label="Ver en ' + esc(COLORES[c][0]) + '">' + prenda(p, c, 'mini-svg') + '</button>'; }).join('') + '</div>' : '') + '</div>' +
    '<div class="ficha-info"><div class="ficha-disc">' + p.disc.map(function (x) { return '<a href="#d-' + x + '">' + esc(discPorId(x).nom) + '</a>'; }).join('') + '</div>' +
    '<h1 class="ficha-nom">' + esc(p.nom) + '</h1><div class="ficha-gen">' + esc(p.gen) + '</div><div class="ficha-pr" id="ficha-pr">' + precioHTML(p) + '</div>' +
    (EMP.leyenda ? '<p class="ficha-cuotas">' + esc(EMP.leyenda) + '</p>' : '') +
    (p.col.length > 1 || (p.col[0] && COLORES[p.col[0]][0] !== 'Único') ? '<div class="opc"><div class="opc-t">Color: <b id="col-nom">' + esc(COLORES[SEL.col][0]) + '</b></div><div class="sw">' +
    p.col.map(function (c) { return '<button class="sw-b" data-col="' + c + '" style="--c:' + esc(COLORES[c][1]) + '" aria-label="' + esc(COLORES[c][0]) + '"></button>'; }).join('') + '</div></div>' : '') +
    (unico ? '' : '<div class="opc"><div class="opc-t">Talle: <b id="talle-nom">elegí uno</b></div><div class="tl" id="talles"></div></div>') +
    (p.agotado ? '<p class="ficha-err">Sin stock por ahora. Consultanos por WhatsApp cuándo vuelve.</p>' :
    '<div class="ficha-acc"><div class="cant"><button data-c="-1" aria-label="Uno menos">−</button><span id="cant">1</span><button data-c="1" aria-label="Uno más">+</button></div>' +
    '<button class="btn btn-agregar" id="agregar">Agregar al pedido</button></div><p class="ficha-err" id="ficha-err" hidden>Elegí un talle para seguir.</p>') +
    '<ul class="ficha-datos"><li><b>Retiro en el local</b> o envío a coordinar</li>' + (EMP.whatsapp ? '<li><b>Consultas</b> por WhatsApp: <a href="https://wa.me/' + waNum() + '" target="_blank" rel="noopener">' + esc(EMP.whatsapp) + '</a></li>' : '') + '</ul>' +
    (p.desc ? '<div class="ficha-desc"><h2>Descripción</h2><p>' + esc(p.desc).replace(/\n/g, '<br>') + '</p></div>' : '') +
    (p.info ? '<div class="ficha-desc"><h2>Más información</h2><p>' + esc(p.info).replace(/\n/g, '<br>') + '</p></div>' : '') +
    (ytId(p.video) ? '<div class="ficha-desc"><button class="btn btn-sec" id="ver-video" type="button">▶ Ver video</button></div>' : p.video ? '<div class="ficha-desc"><a class="btn btn-sec" href="' + esc(p.video) + '" target="_blank" rel="noopener">Ver video</a></div>' : '') + '</div></div>' +
    (rel.length ? '<div class="rel"><h2 class="rel-t">' + (d ? 'También en ' + esc(d.nom) : 'Te puede interesar') + '</h2>' + fila(rel) + '</div>' : '') + '</section>';
}
function pintarTalles(p) {
  var tl = $('#talles');
  if (tl) tl.innerHTML = p.talles.map(function (t) { var ag = agotado(p, SEL.col, t); return '<button class="tl-b' + (SEL.talle === t ? ' on' : '') + '" data-t="' + esc(t) + '"' + (ag ? ' disabled title="Sin stock en este color"' : '') + '>' + esc(t) + '</button>'; }).join('');
  if (p.talles.length === 1 && p.talles[0] === 'Único') SEL.talle = agotado(p, SEL.col, 'Único') ? null : 'Único';
  $$('.sw-b').forEach(function (b) { b.classList.toggle('on', b.dataset.col === SEL.col); });
  $$('.mini').forEach(function (b) { b.classList.toggle('on', b.dataset.col === SEL.col); });
  var f = fotosDe(p, SEL.col), ff = $('#ficha-fotos');
  var yt = ytId(p.video);
  if (ff) ff.innerHTML = (f.length > 1 || yt) ? f.map(function (u, i) { return '<button class="ff-b' + (i === SEL.foto ? ' on' : '') + '" data-f="' + i + '" aria-label="Foto ' + (i + 1) + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>'; }).join('') +
    (yt ? '<button class="ff-b ff-v' + (SEL.foto === 'v' ? ' on' : '') + '" data-f="v" aria-label="Ver video"><img src="https://i.ytimg.com/vi/' + yt + '/mqdefault.jpg" alt="" loading="lazy"><span class="ff-play">▶</span></button>' : '') : '';
  var t = SEL.talle && talleDe(p, SEL.col, SEL.talle); if ($('#ficha-pr')) $('#ficha-pr').innerHTML = precioHTML(p, t ? Number(t.precio) : null);
}
function activarProducto(p) {
  pintarTalles(p);
  var mostrar = function () { var box = $('#ficha-img'); box.classList.remove('cambia'); void box.offsetWidth; box.classList.add('cambia'); var yt = SEL.foto === 'v' && ytId(p.video); box.classList.toggle('con-video', !!yt); box.innerHTML = yt ? videoHTML(yt) : prenda(p, SEL.col, null, SEL.foto) + badgeHTML(p); };
  var cambiarColor = function (c) {
    SEL.col = c; SEL.foto = 0; if (SEL.talle && agotado(p, c, SEL.talle)) { SEL.talle = null; if ($('#talle-nom')) $('#talle-nom').textContent = 'elegí uno'; }
    mostrar(); if ($('#col-nom')) $('#col-nom').textContent = COLORES[c][0]; pintarTalles(p);
  };
  $$('.sw-b, .mini').forEach(function (b) { b.onclick = function () { cambiarColor(b.dataset.col); }; });
  if ($('#ficha-fotos')) $('#ficha-fotos').onclick = function (e) { var b = e.target.closest('.ff-b'); if (!b) return; SEL.foto = b.dataset.f === 'v' ? 'v' : +b.dataset.f; mostrar(); pintarTalles(p); };
  if ($('#ver-video')) $('#ver-video').onclick = function () { SEL.foto = 'v'; mostrar(); pintarTalles(p); var g = $('#ficha-img'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  if ($('#talles')) $('#talles').onclick = function (e) { var b = e.target.closest('.tl-b'); if (!b || b.disabled) return; SEL.talle = b.dataset.t; $('#talle-nom').textContent = SEL.talle; $('#ficha-err').hidden = true; pintarTalles(p); };
  $$('.cant button').forEach(function (b) { b.onclick = function () { SEL.cant = Math.max(1, Math.min(20, SEL.cant + +b.dataset.c)); $('#cant').textContent = SEL.cant; }; });
  if ($('#agregar')) $('#agregar').onclick = function () {
    if (!SEL.talle) { $('#ficha-err').hidden = false; var tl = $('#talles'); if (tl) { tl.classList.remove('tiembla'); void tl.offsetWidth; tl.classList.add('tiembla'); } return; }
    agregar(p, SEL.col, SEL.talle, SEL.cant); aviso('Agregaste ' + esc(p.nom) + (COLORES[SEL.col][0] !== 'Único' ? ' · ' + esc(COLORES[SEL.col][0]) : '') + (SEL.talle !== 'Único' ? ' · ' + esc(SEL.talle) : ''), true);
  };
}

var ENTREGA = 'retiro', ENVIADO = null;
function vistaPedido() {
  if (ENVIADO) return vistaEnviado();
  if (!CARRO.length) return '<section class="pedido envolt">' + migas([['Inicio', '#inicio'], ['Tu pedido']]) + '<div class="vacio"><h1>Tu pedido está vacío</h1><p>Elegí un rubro y sumá lo que te guste. El pedido se arma acá y nos llega al instante.</p><div class="vacio-d">' +
    DISC.map(function (d) { return '<a class="btn btn-sec" href="#d-' + d.id + '">' + esc(d.nom) + '</a>'; }).join('') + '</div></div></section>';
  var min = Number(EMP.minimo_minorista || 0), falta = min > 0 && totalCarro() < min;
  return '<section class="pedido envolt">' + migas([['Inicio', '#inicio'], ['Tu pedido']]) + '<h1 class="ped-t">Tu pedido</h1><div class="ped-grid"><div class="ped-items">' +
    CARRO.map(function (i, n) { var p = porId(i.id); return '<div class="ped-it"><a class="ped-img" href="#p-' + p.id + '">' + prenda(p, i.col, 'mini-svg') + '</a><div class="ped-txt"><a href="#p-' + p.id + '" class="ped-nom">' + esc(p.nom) + '</a><div class="ped-var">' + [COLORES[i.col][0] !== 'Único' ? COLORES[i.col][0] : '', i.talle !== 'Único' ? 'Talle ' + i.talle : ''].filter(Boolean).map(esc).join(' · ') + '</div><div class="cant cant-sm"><button data-n="' + n + '" data-c="-1" aria-label="Uno menos">−</button><span>' + i.cant + '</span><button data-n="' + n + '" data-c="1" aria-label="Uno más">+</button></div></div><div class="ped-pr">' + plata(i.precio * i.cant) + '<button class="ped-x" data-x="' + n + '">Quitar</button></div></div>'; }).join('') +
    '</div><aside class="ped-res"><h2>Resumen</h2><div class="ped-l"><span>Productos (' + cantCarro() + ')</span><span>' + plata(totalCarro()) + '</span></div><div class="ped-l"><span>Entrega</span><span>' + (ENTREGA === 'envio' ? 'Se coordina' : 'Retiro en el local') + '</span></div><div class="ped-l ped-tot"><span>Total</span><span>' + plata(totalCarro()) + '</span></div>' +
    (falta ? '<p class="ped-err">La compra mínima es de ' + plata(min) + '.</p>' : '') +
    '<form id="ped-form" novalidate><label for="f-nom">Nombre y apellido</label><input id="f-nom" autocomplete="name" required><label for="f-tel">Celular (WhatsApp)</label><input id="f-tel" inputmode="tel" autocomplete="tel" placeholder="Ej: 387 412 3456" required>' +
    '<label for="f-dni">DNI</label><input id="f-dni" inputmode="numeric" placeholder="Solo números" required><label for="f-nota">Aclaraciones (opcional)</label><input id="f-nota" placeholder="Ej: lo retiro el sábado">' +
    '<div class="ent" role="radiogroup" aria-label="Entrega"><button type="button" data-e="retiro" class="' + (ENTREGA === 'retiro' ? 'on' : '') + '">Retiro en el local</button><button type="button" data-e="envio" class="' + (ENTREGA === 'envio' ? 'on' : '') + '">Envío a domicilio</button></div>' +
    '<button class="btn btn-wa" type="submit"' + (falta ? ' disabled' : '') + '>Enviar pedido</button><p class="ped-err" id="ped-err" hidden></p><p class="ped-nota">El pedido nos llega al instante' + (EMP.plazo_horas ? ' y te reservamos los productos por ' + EMP.plazo_horas + ' horas' : '') + '.</p></form></aside></div></section>';
}
function vistaEnviado() {
  var e = ENVIADO, n = waNum();
  return '<section class="pedido envolt">' + migas([['Inicio', '#inicio'], ['Pedido enviado']]) + '<div class="vacio"><h1>¡Recibimos tu pedido!</h1><p>Número de pedido <b>' + esc(e.numero) + '</b> · Total ' + plata(e.total) + '.</p>' +
    (e.cambios && e.cambios.length ? '<p class="ped-err">Cambios: ' + e.cambios.map(esc).join(' · ') + '</p>' : '') +
    (n ? '<p>Mandanos el pedido por WhatsApp para confirmarlo:</p><div class="vacio-d"><a class="btn btn-wa" href="https://wa.me/' + n + '?text=' + encodeURIComponent(e.texto) + '" target="_blank" rel="noopener">Enviar por WhatsApp</a></div>' :
      '<p>Te vamos a contactar al celular que dejaste para confirmarlo.</p>') +
    '<div class="vacio-d"><a class="btn btn-sec" href="#inicio">Seguir mirando</a></div></div></section>';
}
function activarPedido() {
  $$('.ped-items .cant button').forEach(function (b) { b.onclick = function () { var i = CARRO[+b.dataset.n]; i.cant = Math.max(1, i.cant + +b.dataset.c); guardarCarro(); render(); }; });
  $$('.ped-x').forEach(function (b) { b.onclick = function () { CARRO.splice(+b.dataset.x, 1); guardarCarro(); render(); }; });
  $$('.ent button').forEach(function (b) { b.onclick = function () { ENTREGA = b.dataset.e; var v = { nom: $('#f-nom').value, tel: $('#f-tel').value, dni: $('#f-dni').value, nota: $('#f-nota').value }; render(); $('#f-nom').value = v.nom; $('#f-tel').value = v.tel; $('#f-dni').value = v.dni; $('#f-nota').value = v.nota; }; });
  var f = $('#ped-form'); if (!f) return;
  f.onsubmit = function (ev) {
    ev.preventDefault();
    var err = $('#ped-err'), btn = $('.btn-wa', f), nom = $('#f-nom').value.trim(), tel = $('#f-tel').value.trim(), dni = $('#f-dni').value.replace(/\D/g, '');
    var mal = !nom ? 'Escribí tu nombre y apellido.' : !tel ? 'Escribí tu celular.' : dni.length < 7 ? 'Escribí tu DNI (solo números).' : '';
    if (mal) { err.textContent = mal; err.hidden = false; return; }
    err.hidden = true; btn.disabled = true; btn.textContent = 'Enviando…';
    var nota = ['Entrega: ' + (ENTREGA === 'envio' ? 'envío a domicilio' : 'retiro en el local'), $('#f-nota').value.trim()].filter(Boolean).join(' · ');
    var items = CARRO.map(function (i) { return { producto_id: i.pid, cantidad: i.cant }; });
    llamar('pedido_web', { p: { nombre: nom, celular: tel, dni: dni, items: items, nota: nota } }).then(function (r) {
      r = Array.isArray(r) ? r[0] : r;
      var texto = '¡Hola DSport! Soy ' + nom + '. Hice el pedido ' + r.numero + ':\n' + CARRO.map(function (i) { var p = porId(i.id); return '• ' + i.cant + ' × ' + p.nom + [COLORES[i.col][0] !== 'Único' ? COLORES[i.col][0] : '', i.talle !== 'Único' ? 'talle ' + i.talle : ''].filter(Boolean).map(function (x) { return ' · ' + x; }).join('') + ' ' + plata(i.precio * i.cant); }).join('\n') + '\nTotal: ' + plata(r.total) + '\n' + nota;
      ENVIADO = { numero: r.numero, total: r.total, cambios: r.cambios, texto: texto }; CARRO = []; guardarCarro(); render();
    }).catch(function (e) { err.textContent = e.message || 'No se pudo enviar el pedido. Probá de nuevo.'; err.hidden = false; btn.disabled = false; btn.textContent = 'Enviar pedido'; });
  };
}

/* ---------- Navegación por #enlace ---------- */
function ruta() {
  var h = (location.hash || '#inicio').slice(1), m;
  if ((m = h.match(/^d-(\w+)$/)) && discPorId(m[1])) return { v: 'disc', d: discPorId(m[1]) };
  if ((m = h.match(/^l-(\w+)(?:-(\w+))?$/))) return { v: 'lista', d: discPorId(m[1]) || null, cat: m[2] && catPorId(m[2]) ? m[2] : null, todo: m[1] };
  if ((m = h.match(/^p-(\d+)$/)) && porId(m[1])) return { v: 'prod', p: porId(m[1]) };
  if (h === 'pedido') return { v: 'pedido' };
  return { v: 'inicio' };
}
function activarFilas() {
  $$('.fila').forEach(function (f) {
    var sc = $('.fila-scroll', f), mover = function (dir) { sc.scrollBy({ left: dir * sc.clientWidth * 0.85, behavior: 'smooth' }); };
    $('.ant', f).onclick = function () { mover(-1); }; $('.sig', f).onclick = function () { mover(1); };
    sc.onkeydown = function (e) { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); };
    sc.tabIndex = 0; var hay = sc.scrollWidth > sc.clientWidth + 4; f.classList.toggle('sin-flechas', !hay);
  });
}
var ULTIMA = '';
function render() {
  var r = ruta(), app = $('#app'), html = '';
  if (r.v !== 'pedido') ENVIADO = null;
  if (r.v === 'pedido' && $('#aviso')) $('#aviso').classList.remove('ver');
  if (r.v === 'inicio') html = T.inicio();
  else if (r.v === 'disc') { html = T.disc(r.d); visita('categoria', { categoria: r.d.nom }); }
  else if (r.v === 'lista') html = T.lista(r);
  else if (r.v === 'prod') html = vistaProducto(r.p);
  else html = vistaPedido();
  app.innerHTML = html;
  $$('.nav-a').forEach(function (a) { var h = a.getAttribute('href'); a.classList.toggle('on', !!((r.d && h === '#d-' + r.d.id) || (r.p && h === '#d-' + r.p.disc[0]))); });
  if (location.hash !== ULTIMA) { app.classList.remove('entra'); void app.offsetWidth; app.classList.add('entra'); window.scrollTo(0, 0); ULTIMA = location.hash; }
  if (r.v === 'prod') activarProducto(r.p);
  if (r.v === 'pedido') activarPedido();
  activarFilas();
  T.despues(r);
  document.body.classList.remove('menu-abierto');
  pintarCantidad();
}

/* ---------- Diseño A · Impacto ---------- */
var BOLSA = '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
var MENUI = '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
var LUPA = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
var ORDEN = 'rel', SINFIL = false, GEN = '';
function megaA(d) {
  var cats = CATS.filter(function (c) { return filtrar({ disc: d.id, cat: c.id }).length; });
  return '<div class="mega"><div class="envolt mega-in"><div><h5>Destacados</h5><ul><li><a href="#l-' + d.id + '">Todo ' + esc(d.nom) + '</a></li><li><a href="#l-todo">Lo nuevo</a></li><li><a href="#l-ofertas">Ofertas</a></li></ul></div>' +
    '<div><h5>Productos</h5><ul>' + (cats.length ? cats.map(function (c) { return '<li><a href="#l-' + d.id + '-' + c.id + '">' + esc(c.nom) + '</a></li>'; }).join('') : '<li>Pronto</li>') + '</ul></div>' +
    '<div><h5>Rubros</h5><ul>' + DISC.map(function (x) { return '<li><a href="#d-' + x.id + '">' + esc(x.nom) + '</a></li>'; }).join('') + '</ul></div>' +
    '<a class="mega-f" href="#d-' + d.id + '">' + fotoD(d, 1) + '<span>' + esc(d.lema) + '</span></a></div></div>';
}
function redes() {
  var l = [];
  if (EMP.whatsapp) l.push('<li><a href="https://wa.me/' + waNum() + '" target="_blank" rel="noopener">WhatsApp ' + esc(EMP.whatsapp) + '</a></li>');
  if (EMP.instagram) l.push('<li><a href="https://instagram.com/' + esc(String(EMP.instagram).replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, '')) + '" target="_blank" rel="noopener">Instagram</a></li>');
  if (EMP.facebook) l.push('<li><a href="' + esc(/^https?:/.test(EMP.facebook) ? EMP.facebook : 'https://facebook.com/' + EMP.facebook) + '" target="_blank" rel="noopener">Facebook</a></li>');
  if (EMP.direccion) l.push('<li>' + esc(EMP.direccion) + '</li>');
  if (EMP.horarios) l.push('<li>' + esc(EMP.horarios) + '</li>');
  return l.join('') || '<li>DSport</li>';
}
var T = {
  header: function () {
    return (EMP.leyenda ? '<div class="promo-bar">' + esc(EMP.leyenda) + '</div>' : '') +
      '<header class="hdr"><div class="envolt hdr-in"><div class="hdr-izq"><button class="icon-btn js-menu" aria-label="Abrir menú" style="color:#fff">' + MENUI + '</button><a class="logo" href="#inicio"><img src="' + LOGO + '" alt="DSport"></a></div><nav class="nav">' +
      '<div class="nav-i"><a class="nav-a" href="#l-todo">Novedades</a></div>' +
      DISC.map(function (d) { return '<div class="nav-i"><a class="nav-a" href="#d-' + d.id + '">' + esc(d.nom) + '</a>' + megaA(d) + '</div>'; }).join('') +
      (PROD.some(function (p) { return p.antes; }) ? '<div class="nav-i"><a class="nav-a of" href="#l-ofertas">Ofertas</a></div>' : '') + '</nav>' +
      '<div class="hdr-der"><a class="icon-btn" href="#l-todo" aria-label="Buscar">' + LUPA + '</a><a class="icon-btn" href="#pedido" aria-label="Tu pedido">' + BOLSA + '<span class="js-cant" hidden>0</span></a></div></div></header>' +
      '<div class="cortina"></div><nav class="cajon" aria-label="Menú"><div class="cajon-t">Rubros</div>' + DISC.map(function (d) { return '<a href="#d-' + d.id + '">' + esc(d.nom) + '<small>' + esc(d.km) + '</small></a>'; }).join('') + '<a href="#l-todo">Novedades</a><a href="#l-ofertas">Ofertas</a><a href="#pedido">Tu pedido</a></nav><main id="app"></main>';
  },
  footer: function () {
    return '<footer class="pie"><div class="envolt pie-in"><div><a class="logo" href="#inicio"><img src="' + LOGO + '" alt="DSport"></a></div>' +
      '<div><h4>Rubros</h4><ul>' + DISC.map(function (d) { return '<li><a href="#d-' + d.id + '">' + esc(d.nom) + '</a></li>'; }).join('') + '</ul></div>' +
      '<div><h4>Tu compra</h4><ul><li><a href="#l-todo">Todos los productos</a></li><li><a href="#pedido">Tu pedido</a></li></ul></div>' +
      '<div><h4>Contacto</h4><ul>' + redes() + '</ul></div></div>' +
      '<div class="envolt pie-legal">© ' + new Date().getFullYear() + ' ' + esc(EMP.nombre || 'DSport') + (EMP.leyenda ? ' · ' + esc(EMP.leyenda) : '') + '</div></footer>';
  },
  inicio: function () {
    var nuevos = PROD.filter(function (p) { return p.nuevo && !p.agotado; }).concat(PROD.filter(function (p) { return !p.nuevo && !p.agotado; })).slice(0, 10);
    var dest = PROD.filter(function (p) { return p.destacado && !p.agotado; }); if (dest.length < 4) dest = dest.concat(PROD.filter(function (p) { return !p.destacado && !p.agotado && nuevos.indexOf(p) < 0; })).slice(0, 10);
    var cel = window.matchMedia('(max-width:700px)').matches, quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches, vb = '../plantillas/video/' + (cel ? 'correr_m' : 'correr');
    var d0 = DISC[0], d1 = DISC[1], d2 = DISC[2], d3 = DISC[3];
    return '<section class="vid"><video class="vid-v" muted loop playsinline ' + (quieto ? '' : 'autoplay ') + 'preload="auto" poster="' + vb + '.jpg" aria-hidden="true"><source src="' + vb + '.mp4" type="video/mp4"><source src="' + vb + '.webm" type="video/webm"></video>' + (d0 ? '<a class="vid-k" href="#d-' + d0.id + '">' + esc(d0.nom) + ' · ' + esc(d0.lema) + ' <span>→</span></a>' : '') + '</section>' +
      '<section class="envolt vid-fila"><div class="sec-cab"><h2 class="sec-t">Lo nuevo</h2><a class="sec-l" href="#l-todo">Ver todo</a></div>' + (PROD.length ? fila(nuevos) : '<p class="vacio-fila vacio-osc">Estamos cargando los productos. ¡Volvé pronto!</p>') + '</section>' +
      (d1 && d2 ? '<section class="par">' + [d1, d2].map(function (d) { return '<a href="#d-' + d.id + '">' + fotoD(d) + '<div class="par-t"><b>' + esc(d.nom) + '</b><small>' + esc(d.lema) + '</small><span class="btn btn-bl">Comprar</span></div></a>'; }).join('') + '</section>' : '') +
      (dest.length ? '<section class="envolt sec"><div class="sec-cab"><h2 class="sec-t">Destacados</h2><a class="sec-l" href="#l-todo">Ver todo</a></div>' + fila(dest) + '</section>' : '') +
      (d3 ? '<section class="banda" style="margin-top:88px">' + fotoD(d3) + '<div class="banda-t"><h2>' + esc(d3.lema) + '</h2><a class="btn btn-bl" href="#d-' + d3.id + '">Ver ' + esc(d3.nom) + '</a></div></section>' : '') +
      '<section class="envolt sec"><div class="sec-cab"><h2 class="sec-t">Comprá por rubro</h2></div><div class="dcar">' +
      DISC.map(function (d) { return '<a href="#d-' + d.id + '">' + fotoD(d) + '<span>' + esc(d.nom) + '<small>' + esc(d.km) + '</small></span></a>'; }).join('') + '</div></section>';
  },
  disc: function (d) {
    var cats = CATS.filter(function (c) { return filtrar({ disc: d.id, cat: c.id }).length; }), l = ordenar(filtrar({ disc: d.id }), 'rel');
    return '<section class="dh">' + fotoD(d, 0, 'foto', true) + '<div class="dh-t"><h1 style="--n:' + Math.max(6, d.nom.length) + '">' + esc(d.nom) + '</h1><p>' + esc(d.bajada) + '</p></div></section>' +
      '<nav class="chips"><div class="envolt chips-in"><a class="on" href="#d-' + d.id + '">Destacados</a>' + cats.map(function (c) { return '<a href="#l-' + d.id + '-' + c.id + '">' + esc(c.nom) + '</a>'; }).join('') + '<a href="#l-' + d.id + '">Ver todo</a></div></nav>' +
      '<section class="envolt sec"><div class="sec-cab"><h2 class="sec-t">Destacados en ' + esc(d.nom) + '</h2><a class="sec-l" href="#l-' + d.id + '">Ver todo (' + l.length + ')</a></div>' + fila(l) + '</section>' +
      (l.length ? '<section class="banda" style="margin-top:88px">' + fotoD(d, 1) + '<div class="banda-t"><h2>' + esc(d.lema) + '</h2><a class="btn btn-bl" href="#l-' + d.id + '">Comprar ' + esc(d.nom) + '</a></div></section>' : '') +
      cats.map(function (c) { var x = filtrar({ disc: d.id, cat: c.id }); return '<section class="envolt sec"><div class="sec-cab"><h2 class="sec-t">' + esc(c.nom) + '</h2><a class="sec-l" href="#l-' + d.id + '-' + c.id + '">Ver todo</a></div>' + fila(x) + '</section>'; }).join('');
  },
  lista: function (r) {
    var d = r.d, base = d ? d.id : r.todo, b = slug(BUSCA);
    var l = ordenar(PROD.filter(function (p) { return (!d || p.disc.indexOf(d.id) >= 0) && (!r.cat || p.cat === r.cat) && (r.todo !== 'ofertas' || p.antes) && (!GEN || p.gen === GEN || p.gen === 'Unisex') && (!b || slug(p.nom + ' ' + p.desc + ' ' + p.modelo).indexOf(b) >= 0); }), ORDEN);
    var tit = (r.cat ? catPorId(r.cat).nom : 'Todo') + ' ' + (d ? d.nom : r.todo === 'ofertas' ? 'en oferta' : '');
    var gens = ['Mujer', 'Hombre', 'Niños'].filter(function (g) { return PROD.some(function (p) { return p.gen === g; }); });
    return '<section class="envolt"><div class="lt"><h1>' + esc(tit) + '<small>(' + l.length + ')</small></h1><div class="lt-d"><input class="busca" id="busca" type="search" placeholder="Buscar…" value="' + esc(BUSCA) + '" aria-label="Buscar"><button class="tog" id="tog">' + (SINFIL ? 'Mostrar filtros' : 'Ocultar filtros') + '</button><label>Ordenar: <select id="orden"><option value="rel">Destacados</option><option value="nuevo">Lo nuevo</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select></label></div></div>' +
      '<div class="lg' + (SINFIL ? ' sin-fil' : '') + '"><aside class="lfil"><a class="' + (r.cat ? '' : 'on') + '" href="#l-' + base + '">Todo</a>' + CATS.map(function (c) { return '<a class="' + (r.cat === c.id ? 'on' : '') + '" href="#l-' + base + '-' + c.id + '">' + esc(c.nom) + '</a>'; }).join('') +
      (gens.length ? '<h4>Para</h4>' + gens.map(function (g) { return '<button class="ck' + (GEN === g ? ' on' : '') + '" data-g="' + g + '"><i></i>' + g + '</button>'; }).join('') : '') +
      '<h4>Rubro</h4>' + DISC.map(function (x) { return '<a class="' + (d && d.id === x.id ? 'on' : '') + '" href="#l-' + x.id + (r.cat ? '-' + r.cat : '') + '">' + esc(x.nom) + '</a>'; }).join('') + '</aside>' +
      '<div class="lgr">' + (l.length ? l.map(tarjeta).join('') : '<p class="vacio-fila">No hay productos con estos filtros.</p>') + '</div></div></section>';
  },
  despues: function () {
    var o = $('#orden'); if (o) { o.value = ORDEN; o.onchange = function () { ORDEN = o.value; render(); }; }
    var t = $('#tog'); if (t) t.onclick = function () { SINFIL = !SINFIL; $('.lg').classList.toggle('sin-fil', SINFIL); t.textContent = SINFIL ? 'Mostrar filtros' : 'Ocultar filtros'; };
    var bu = $('#busca'); if (bu) { var tm; bu.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { BUSCA = bu.value; render(); var n = $('#busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); }; }
    $$('.lfil .ck').forEach(function (b) { b.onclick = function () { GEN = GEN === b.dataset.g ? '' : b.dataset.g; render(); }; });
    $$('.mega a').forEach(function (a) { a.addEventListener('click', function () { var m = a.closest('.mega'); m.style.display = 'none'; setTimeout(function () { m.style.display = ''; }, 400); }); });
  }
};

function iniciar() {
  document.body.insertAdjacentHTML('afterbegin', T.header());
  document.body.insertAdjacentHTML('beforeend', T.footer());
  document.addEventListener('click', function (e) {
    if (e.target.closest('.js-menu')) document.body.classList.toggle('menu-abierto');
    else if (e.target.closest('.cortina')) document.body.classList.remove('menu-abierto');
  });
  window.addEventListener('hashchange', render);
  render();
  visita('pagina', {});
}
function cargar() {
  llamar('tienda_catalogo').then(function (d) {
    armarDatos(d); limpiarCarro(); var c = $('#cargando'); if (c) c.remove(); iniciar();
  }).catch(function () {
    var c = $('#cargando'); if (c) c.innerHTML = '<p>No pudimos cargar la tienda. Revisá tu conexión y <a href="" onclick="location.reload();return false">probá de nuevo</a>.</p>';
  });
}
cargar();
