/* Panel interno PPF Mendoza · Parte 1: ingreso, turnos, clientes y equipo.
   La clave de abajo es la pública (publishable). Los permisos reales están en la base de datos (RLS). */
(() => {
'use strict';
const sb = supabase.createClient('https://iybwcnjilhdesmfwghus.supabase.co', 'sb_publishable_PTmmk1scHNjnbc2JahejAw_hFPs2Q-n');
const app = document.getElementById('app'), dlg = document.getElementById('dlg');
const TIPOS = {sedan:'Auto con cola', hatch:'Auto sin cola', suv:'SUV', pickup:'Camioneta con caja', van:'Van', moto:'Moto'};
const ESTADOS = {confirmado:'Confirmado', en_taller:'En el taller', listo:'Listo para retirar', entregado:'Entregado', cancelado:'Cancelado'};
const PASO = {confirmado:['en_taller','Ingresó al taller'], en_taller:['listo','Marcar como listo'], listo:['entregado','Entregar']};
const ATRAS = {en_taller:'confirmado', listo:'en_taller', entregado:'listo', cancelado:'confirmado'};
const MEDIOS = {'':'—', efectivo:'Efectivo', transferencia:'Transferencia', mercado_pago:'Mercado Pago', tarjeta:'Tarjeta'};
const ROLES = {'':'Sin acceso', direccion:'Dirección', recepcion:'Recepción', taller:'Taller'};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hoy = () => iso(new Date());
const pesos = n => '$\u00a0'+Math.round(+n||0).toLocaleString('es-AR');
const fechaL = (k,o={weekday:'long',day:'numeric',month:'long'}) => new Date(k+'T12:00').toLocaleDateString('es-AR',o);
const soloAN = s => String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const plano = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const auto = v => v ? [v.marca,v.modelo].filter(Boolean).join(' ') : '';
const opts = (o,sel) => Object.entries(o).map(([k,n])=>`<option value="${esc(k)}"${k===(sel??'')?' selected':''}>${esc(n)}</option>`).join('');
// "$ 1.500.000" o "1500000,50" → número
const monto = s => { const t=String(s||'').replace(/[^\d,]/g,'').replace(',','.'); return t ? +t : 0; };

let yo = null, S = {};
const limpio = () => ({vista:'turnos', mes:hoy().slice(0,7), dia:hoy(), turnos:[], abiertos:[], clientes:[], servicios:[], equipo:[], cli:null, q:''});
const plata = () => yo.rol !== 'taller', dir = () => yo.rol === 'direccion';

function toast(m){ const t=document.getElementById('toast'); t.textContent=m; t.hidden=false; clearTimeout(toast.h); toast.h=setTimeout(()=>t.hidden=true,3500); }
function traducir(e){
  const m=(e&&e.message)||String(e);
  if(/vehiculos_patente_unica/.test(m)) return 'Esa patente ya está cargada. Buscá al cliente por la patente.';
  if(/clientes_nombre_check/.test(m)) return 'Falta el nombre del cliente.';
  if(/vehiculos_modelo_check/.test(m)) return 'Falta el modelo del vehículo.';
  if(/violates foreign key/.test(m)) return 'No se puede borrar porque tiene turnos o vehículos cargados.';
  if(/Failed to fetch|NetworkError|Load failed|fetch/i.test(m)) return 'No hay conexión. Revisá internet y probá de nuevo.';
  if(/Invalid login/i.test(m)) return 'El email o la contraseña no coinciden.';
  if(/row-level security|permission denied/i.test(m)) return 'Tu usuario no tiene permiso para eso.';
  if(/JWT|session/i.test(m)) return 'La sesión venció. Salí y volvé a entrar.';
  if(/different from the old/i.test(m)) return 'La contraseña nueva tiene que ser distinta de la actual.';
  if(/password/i.test(m)) return 'La contraseña es muy débil. Usá al menos 8 caracteres, con letras y números.';
  return m;
}
const ok = r => { if(r.error) throw r.error; return r.data; };
// Supabase entrega de a 1000 filas: se piden todas las páginas.
async function todas(armar){ const out=[]; for(let i=0;;i+=1000){ const d=ok(await armar().range(i,i+999)); out.push(...d); if(d.length<1000) return out; } }

/* ---------- Datos ---------- */
const selTurno = () => 'id,cliente_id,vehiculo_id,servicio_id,fecha,hora,estado,notas,vehiculos(marca,modelo,tipo,color,patente)'+(plata()?',clientes(nombre,telefono),turno_importes(precio,sena,sena_medio)':'');
const imp = t => t.turno_importes || {precio:0,sena:0,sena_medio:''};
async function cargarTurnos(){
  const mes=S.mes, [y,m]=mes.split('-').map(Number), fin=mes+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0');
  const [t,a]=await Promise.all([
    todas(()=>sb.from('turnos').select(selTurno()).gte('fecha',mes+'-01').lte('fecha',fin).order('fecha').order('hora').order('id')),
    todas(()=>sb.from('turnos').select(selTurno()).in('estado',['en_taller','listo']).order('fecha').order('hora').order('id'))]);
  if(mes!==S.mes) return; // cambió de mes mientras cargaba
  S.turnos=t; S.abiertos=a;
}
async function cargarClientes(){ if(plata()) S.clientes=await todas(()=>sb.from('clientes').select('*,vehiculos(*)').order('nombre').order('id')); }
async function cargarEquipo(){ if(dir()) S.equipo=ok(await sb.from('perfiles').select('*').order('creado')); }

/* ---------- Ingreso ---------- */
function verLogin(){
  app.innerHTML=`<div class="login"><form class="grid" data-form="login">
    <img src="logo.png" alt="PPF Mendoza">
    <label class="campo"><span>Email</span><input name="email" type="email" autocomplete="username" required></label>
    <label class="campo"><span>Contraseña</span><input name="clave" type="password" autocomplete="current-password" required></label>
    <p class="err" role="alert"></p><button class="btn">Entrar</button></form></div>`;
}
let entrando=0;
async function entrar(){
  const n=++entrando;
  try{
    const {data:{session}}=await sb.auth.getSession();
    if(n!==entrando) return;
    if(!session){ yo=null; if(dlg.open) dlg.close(); return verLogin(); }
    const p=ok(await sb.from('perfiles').select('*').eq('id',session.user.id).maybeSingle());
    if(n!==entrando) return;
    if(!p||!p.rol||!p.activo){ yo=null; app.innerHTML=`<div class="centro"><div class="grid"><h1>Todavía no tenés acceso</h1><p class="mute">Pedile a Dirección que te asigne un rol y volvé a entrar.</p><div><button class="btn" data-act="reintentar">Probar de nuevo</button> <button class="btn ghost" data-act="salir">Salir</button></div></div></div>`; return; }
    yo=p; S=limpio();
    S.servicios=ok(await sb.from('servicios').select('*').order('orden'));
    await Promise.all([cargarTurnos(),cargarClientes(),cargarEquipo()]);
    if(n===entrando) pintar();
  }catch(e){ if(n===entrando) app.innerHTML=`<div class="centro"><div class="grid"><h1>No se pudo abrir el panel</h1><p class="mute">${esc(traducir(e))}</p><div><button class="btn" data-act="reintentar">Probar de nuevo</button> <button class="btn ghost" data-act="salir">Salir</button></div></div></div>`; }
}

/* ---------- Pantallas ---------- */
function pintar(){
  if(!yo) return;
  const tabs=[['turnos','Turnos'],['taller','En el taller'],...(plata()?[['clientes','Clientes']]:[]),...(dir()?[['equipo','Equipo']]:[])];
  const foco=document.activeElement&&document.activeElement.id==='buscar', pos=foco?document.activeElement.selectionStart:0;
  app.innerHTML=`<header class="top"><div class="wrap"><img src="logo.png" alt="PPF Mendoza">
    <nav aria-label="Secciones">${tabs.map(t=>`<button data-act="ir" data-v="${t[0]}"${S.vista===t[0]?' aria-current="page"':''}>${t[1]}${t[0]==='taller'&&S.abiertos.length?` (${S.abiertos.length})`:''}</button>`).join('')}</nav>
    <button class="quien" data-act="cuenta"><b>${esc(yo.nombre)}</b><br><span class="small mute">${ROLES[yo.rol]}</span></button></div></header>
    <main class="wrap grid">${({turnos:vTurnos,taller:vTaller,clientes:vClientes,equipo:vEquipo})[S.vista]()}</main>`;
  if(foco){ const b=document.getElementById('buscar'); if(b){ b.focus(); b.setSelectionRange(pos,pos); } }
}
const svc = id => (S.servicios.find(s=>s.id===id)||{}).nombre||id;
function tarjeta(t,conFecha){
  const v=t.vehiculos, i=imp(t), paso=PASO[t.estado], puede=paso&&(plata()||paso[0]!=='entregado');
  return `<article class="turno ${t.estado}"><b class="num">${t.hora.slice(0,5)}</b><div class="grid datos">
    <div class="row"><h3>${esc(auto(v))}</h3><span class="pill ${t.estado}">${ESTADOS[t.estado]}</span></div>
    <p class="small mute">${[svc(t.servicio_id),TIPOS[v.tipo],v.color,v.patente].filter(Boolean).map(esc).join(' · ')}</p>
    ${conFecha?`<p class="small mute">Turno del ${fechaL(t.fecha)}</p>`:''}
    ${plata()&&t.clientes?`<p>${esc(t.clientes.nombre)}${t.clientes.telefono?` · <span class="num">${esc(t.clientes.telefono)}</span>`:''}</p>`:''}
    ${plata()&&(+i.precio||+i.sena)?`<p class="small num">Precio ${pesos(i.precio)} · Seña ${pesos(i.sena)}${i.sena_medio?` (${MEDIOS[i.sena_medio]})`:''} · <b>Saldo ${pesos(i.precio-i.sena)}</b></p>`:''}
    ${t.notas?`<p class="nota small">${esc(t.notas)}</p>`:''}</div>
    <div class="acc row izq">${puede?`<button class="btn" data-act="estado" data-id="${t.id}" data-v="${paso[0]}">${paso[1]}</button>`:''}
      ${plata()?`<button class="btn ghost" data-act="editarTurno" data-id="${t.id}">Editar</button>`:ATRAS[t.estado]&&t.estado!=='entregado'&&t.estado!=='cancelado'?`<button class="btn ghost" data-act="estado" data-id="${t.id}" data-v="${ATRAS[t.estado]}">Volver un paso</button>`:''}
      ${plata()&&t.clientes&&wa(t.clientes.telefono)&&['confirmado','listo'].includes(t.estado)?`<a class="btn ghost" target="_blank" rel="noopener" href="${esc(wa(t.clientes.telefono,mensaje(t)))}">WhatsApp</a>`:''}</div></article>`;
}
// Teléfonos argentinos: WhatsApp necesita 549 + característica + número, sin 0 ni 15.
function wa(tel,txt){
  let n=String(tel||'').replace(/\D/g,''); if(/^\s*\+/.test(tel||'')&&!n.startsWith('54')) return n.length>7?'https://wa.me/'+n+(txt?'?text='+encodeURIComponent(txt):''):'';
  n=n.replace(/^00/,''); if(n.startsWith('54')&&n.length>=12) n=n.slice(2).replace(/^9/,''); n=n.replace(/^0/,'');
  if(n.length===12) n=n.replace(/^(11|2\d{2}|3\d{2}|2\d{3}|3\d{3})15/,'$1');
  return n.length===10?'https://wa.me/549'+n+(txt?'?text='+encodeURIComponent(txt):''):'';
}
const mensaje = t => t.estado==='listo'
  ? `Hola ${t.clientes.nombre.split(' ')[0]}, te escribimos de PPF Mendoza. Tu ${auto(t.vehiculos)} ya está listo para retirar.`
  : `Hola ${t.clientes.nombre.split(' ')[0]}, te escribimos de PPF Mendoza. Te recordamos tu turno del ${fechaL(t.fecha)} a las ${t.hora.slice(0,5)} para tu ${auto(t.vehiculos)} (${svc(t.servicio_id)}).`;

function vTurnos(){
  const [y,m]=S.mes.split('-').map(Number), off=(new Date(y,m-1,1).getDay()+6)%7, dim=new Date(y,m,0).getDate(), H=hoy();
  const n={}; S.turnos.forEach(t=>{ if(t.estado!=='cancelado') n[t.fecha]=(n[t.fecha]||0)+1; });
  const del=S.turnos.filter(t=>t.fecha===S.dia);
  return `<div class="row"><h1>Turnos</h1>${plata()?'<button class="btn" data-act="nuevoTurno">Nuevo turno</button>':''}</div>
  <div class="agenda"><section class="grid"><div class="row"><button class="btn ghost" data-act="mes" data-v="-1" aria-label="Mes anterior">‹</button><h2>${fechaL(S.mes+'-01',{month:'long',year:'numeric'})}</h2><button class="btn ghost" data-act="mes" data-v="1" aria-label="Mes siguiente">›</button></div>
    <div class="cal">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(d=>`<i>${d}</i>`).join('')}${'<span></span>'.repeat(off)}${Array.from({length:dim},(_,i)=>{ const k=S.mes+'-'+String(i+1).padStart(2,'0');
      return `<button data-act="dia" data-v="${k}" aria-pressed="${k===S.dia}" class="${k===H?'hoy':k<H?'pasado':''}"><span>${i+1}</span>${n[k]?`<b>${n[k]}<i> ${n[k]>1?'turnos':'turno'}</i></b>`:''}</button>`; }).join('')}</div>
    <div><button class="link" data-act="irHoy">Ir a hoy</button></div></section>
  <section class="grid"><h2>${S.dia===H?'Hoy · ':''}${fechaL(S.dia)}</h2>${del.map(t=>tarjeta(t)).join('')||`<div class="vacio">No hay turnos para este día.</div>`}</section></div>`;
}
function vTaller(){
  const g=e=>S.abiertos.filter(t=>t.estado===e);
  return `<h1>En el taller</h1><div class="agenda">${['en_taller','listo'].map(e=>`<section class="grid"><h2>${e==='listo'?'Listos para retirar':'En trabajo'} (${g(e).length})</h2>${g(e).map(t=>tarjeta(t,true)).join('')||`<div class="vacio">${e==='listo'?'Ninguno por ahora.':'No hay vehículos. Cuando uno llega, tocá “Ingresó al taller” en su turno.'}</div>`}</section>`).join('')}</div>`;
}
const buscar = q => { const p=plano(q).trim(), a=soloAN(q), d=q.replace(/\D/g,''); if(!p) return S.clientes;
  return S.clientes.filter(c=>plano(c.nombre).includes(p)||(d.length>3&&c.telefono.replace(/\D/g,'').includes(d))||c.vehiculos.some(v=>(a.length>1&&soloAN(v.patente).includes(a))||plano(auto(v)).includes(p))); };
const itemCli = (c,act) => `<button type="button" class="item" data-act="${act}" data-id="${c.id}"><span><b>${esc(c.nombre)}</b><br><span class="small mute">${esc([c.telefono,...c.vehiculos.map(v=>auto(v)+(v.patente?' '+v.patente:''))].filter(Boolean).join(' · '))||'Sin datos'}</span></span><span aria-hidden="true">›</span></button>`;
function vClientes(){
  const c=S.cli&&S.clientes.find(x=>x.id===S.cli.id);
  if(c) return `<div><button class="link" data-act="ir" data-v="clientes">‹ Todos los clientes</button></div>
    <div class="row"><h1>${esc(c.nombre)}</h1><div class="row"><button class="btn ghost" data-act="editarCliente" data-id="${c.id}">Editar datos</button><button class="btn" data-act="nuevoTurno" data-id="${c.id}">Nuevo turno</button></div></div>
    <div class="box grid"><p>${esc(c.telefono)||'<span class="mute">Sin teléfono</span>'}${wa(c.telefono)?` · <a class="link" target="_blank" rel="noopener" href="${esc(wa(c.telefono))}">Abrir WhatsApp</a>`:''}</p>${c.email?`<p>${esc(c.email)}</p>`:''}${c.notas?`<p class="nota">${esc(c.notas)}</p>`:''}</div>
    <div class="row"><h2>Vehículos</h2><button class="btn ghost" data-act="vehiculo" data-id="">Agregar vehículo</button></div>
    <div class="lista">${c.vehiculos.map(v=>`<button class="item" data-act="vehiculo" data-id="${v.id}"><span><b>${esc(auto(v))}</b><br><span class="small mute">${[TIPOS[v.tipo],v.color,v.patente].filter(Boolean).map(esc).join(' · ')}</span></span><span class="small mute">Editar</span></button>`).join('')||'<div class="vacio">Sin vehículos cargados.</div>'}</div>
    <h2>Historial</h2><div class="lista">${S.cli.hist.map(t=>`<button class="item" data-act="verTurno" data-v="${t.fecha}"><span><b>${esc(svc(t.servicio_id))}</b> · ${esc(auto(t.vehiculos))}<br><span class="small mute">${fechaL(t.fecha,{day:'numeric',month:'long',year:'numeric'})}${+imp(t).precio?' · '+pesos(imp(t).precio):''}</span></span><span class="pill ${t.estado}">${ESTADOS[t.estado]}</span></button>`).join('')||'<div class="vacio">Todavía no tiene turnos.</div>'}</div>`;
  const l=buscar(S.q);
  return `<div class="row"><h1>Clientes</h1><button class="btn" data-act="editarCliente" data-id="">Nuevo cliente</button></div>
    <label class="campo"><span>Buscar por nombre, teléfono, patente o vehículo</span><input id="buscar" type="search" value="${esc(S.q)}" autocomplete="off"></label>
    <div class="lista">${l.slice(0,100).map(c=>itemCli(c,'verCliente')).join('')||`<div class="vacio">${S.q?'Nadie coincide con esa búsqueda.':'Todavía no hay clientes. Se cargan solos al crear un turno.'}</div>`}</div>
    ${l.length>100?`<p class="mute small">Se muestran 100 de ${l.length}. Escribí algo en el buscador para encontrar al resto.</p>`:''}`;
}
function vEquipo(){
  return `<h1>Equipo</h1><p class="mute">Los usuarios nuevos se crean en Supabase y aparecen acá sin acceso, hasta que les asignes un rol.</p>
    <div class="lista">${S.equipo.map(p=>`<button class="item" data-act="miembro" data-id="${p.id}"><span><b>${esc(p.nombre)}</b><br><span class="small mute">${esc(p.email)}</span></span><span class="pill ${p.rol&&p.activo?'listo':''}">${p.activo?ROLES[p.rol||'']:'Desactivado'}</span></button>`).join('')}</div>
    <div class="box grid"><h3>Qué ve cada rol</h3><p><b>Dirección:</b> todo, incluido el equipo y la copia de seguridad.</p><p><b>Recepción:</b> turnos, clientes, precios y señas.</p><p><b>Taller:</b> turnos y vehículos. No ve precios ni datos de los clientes.</p></div>
    <div class="box row"><div><h3>Copia de seguridad</h3><p class="mute small">Descarga clientes, vehículos y turnos en un archivo. Hacelo una vez por semana y guardalo en un lugar seguro.</p></div><button class="btn ghost" data-act="copia">Descargar copia</button></div>`;
}

/* ---------- Formularios ---------- */
function abrir(html){ dlg.innerHTML=html; if(!dlg.open) dlg.showModal(); dlg.scrollTop=0; }
const pie = (txt,extra='') => `<p class="err" role="alert"></p><div class="row"><div class="row">${extra}</div><div class="row"><button type="button" class="btn ghost" data-act="cerrar">Cancelar</button><button class="btn">${txt}</button></div></div>`;
const campo = (n,et,val,attr='') => `<label class="campo"><span>${et}</span><input name="${n}" value="${esc(val)}" ${attr}></label>`;
const camposVeh = v => `<div class="campos">${campo('marca','Marca',v.marca,'placeholder="Toyota" maxlength="40"')}${campo('modelo','Modelo',v.modelo,'placeholder="Hilux" required maxlength="60"')}
  <label class="campo"><span>Tipo</span><select name="tipo" required>${v.tipo?'':'<option value="">Elegir…</option>'}${opts(TIPOS,v.tipo)}</select></label>${campo('color','Color',v.color,'maxlength="30"')}${campo('patente','Patente',v.patente,'placeholder="AB 123 CD" autocapitalize="characters" maxlength="12"')}</div>`;
let F=null; // turno en carga: {id, cliente, vehiculo}
function formTurno(t,cliente){
  const i=t?imp(t):{precio:0,sena:0,sena_medio:''};
  F={id:t&&t.id, cliente:cliente||null, vehiculo:cliente&&cliente.vehiculos.length===1?cliente.vehiculos[0].id:null};
  const serv=S.servicios.filter(s=>s.activo||(t&&s.id===t.servicio_id));
  abrir(`<form data-form="turno"><h2>${t?'Editar turno':'Nuevo turno'}</h2>
    ${t?`<p>${esc(auto(t.vehiculos))}${t.vehiculos.patente?' · '+esc(t.vehiculos.patente):''} · ${esc(t.clientes?.nombre)}</p>`:'<div id="quien" class="grid"></div>'}
    <fieldset><legend>Turno</legend><div class="campos"><label class="campo"><span>Servicio</span><select name="servicio_id" required>${t?'':'<option value="">Elegir…</option>'}${serv.map(s=>`<option value="${s.id}"${t&&t.servicio_id===s.id?' selected':''}>${esc(s.nombre)}</option>`).join('')}</select></label>
      ${campo('fecha','Día',t?t.fecha:S.dia<hoy()?hoy():S.dia,'type="date" required')}${campo('hora','Hora',t?t.hora.slice(0,5):'09:00','type="time" required')}</div><p class="aviso" id="choque" hidden></p></fieldset>
    <fieldset><legend>Precio y seña</legend><div class="campos">${campo('precio','Precio total',+i.precio?Math.round(i.precio).toLocaleString('es-AR'):'','inputmode="numeric" data-plata placeholder="0"')}${campo('sena','Seña recibida',+i.sena?Math.round(i.sena).toLocaleString('es-AR'):'','inputmode="numeric" data-plata placeholder="0"')}<label class="campo"><span>Cómo pagó la seña</span><select name="sena_medio">${opts(MEDIOS,i.sena_medio)}</select></label></div></fieldset>
    <label class="campo"><span>Notas</span><textarea name="notas" maxlength="1000">${esc(t?t.notas:'')}</textarea></label>
    ${pie(t?'Guardar cambios':'Guardar turno', t?`${ATRAS[t.estado]?`<button type="button" class="btn ghost" data-act="estado" data-id="${t.id}" data-v="${ATRAS[t.estado]}">Volver a “${ESTADOS[ATRAS[t.estado]]}”</button>`:''}${t.estado==='confirmado'?`<button type="button" class="btn peligro" data-act="cancelarTurno" data-id="${t.id}">Cancelar turno</button>`:''}`:'')}</form>`);
  if(!t) pintarQuien(); choque();
}
function pintarQuien(){
  const el=document.getElementById('quien'); if(!el) return; const c=F.cliente;
  if(!c){ el.innerHTML=`<fieldset><legend>Cliente</legend><label class="campo"><span>Buscá si ya vino (nombre, teléfono o patente)</span><input id="qcli" type="search" autocomplete="off"></label><div class="res" id="res"></div><div><button type="button" class="btn ghost" data-act="cliNuevo">Es un cliente nuevo</button></div></fieldset>`; return; }
  el.innerHTML=`<fieldset><legend>Cliente</legend>${c.id?`<div class="row"><b>${esc(c.nombre)}</b><button type="button" class="link" data-act="cliCambiar">Cambiar</button></div>`:`<div class="campos">${campo('c_nombre','Nombre y apellido','','required maxlength="100"')}${campo('c_telefono','WhatsApp','','type="tel" placeholder="261 555 1234" maxlength="30"')}</div><div><button type="button" class="link" data-act="cliCambiar">Buscar uno que ya existe</button></div>`}</fieldset>
    <fieldset><legend>Vehículo</legend>${c.id&&c.vehiculos.length?`<label class="campo"><span>Vehículo del cliente</span><select id="qveh" required><option value="">Elegir…</option>${c.vehiculos.map(v=>`<option value="${v.id}"${F.vehiculo===v.id?' selected':''}>${esc(auto(v)+(v.patente?' · '+v.patente:''))}</option>`).join('')}<option value="nuevo"${F.vehiculo==='nuevo'?' selected':''}>Otro vehículo…</option></select></label>`:''}
    ${!c.id||!c.vehiculos.length||F.vehiculo==='nuevo'?camposVeh({}):''}</fieldset>`;
}
// Avisa (sin bloquear) si ya hay otro turno en ese día y hora.
async function choque(){
  const f=dlg.querySelector('form[data-form=turno]'), el=document.getElementById('choque'); if(!f||!el) return; const fe=f.fecha.value, h=f.hora.value; el.hidden=true; if(!fe||!h) return;
  const {data}=await sb.from('turnos').select('id,hora,vehiculos(marca,modelo)').eq('fecha',fe).neq('estado','cancelado').order('hora');
  if(!data||!el.isConnected||f.fecha.value!==fe||f.hora.value!==h) return;
  const o=data.filter(t=>t.id!==F.id), m=o.find(t=>t.hora.slice(0,5)===h);
  if(m) el.textContent=`Ya hay un turno a esa hora: ${auto(m.vehiculos)}. Lo podés guardar igual.`; else if(fe<hoy()) el.textContent='Ojo: esa fecha ya pasó.'; else return; el.hidden=false;
}
function formCliente(c){ abrir(`<form data-form="cliente" data-id="${c?c.id:''}"><h2>${c?'Editar cliente':'Nuevo cliente'}</h2><div class="campos">${campo('nombre','Nombre y apellido',c?.nombre,'required maxlength="100"')}${campo('telefono','WhatsApp',c?.telefono,'type="tel" placeholder="261 555 1234" maxlength="30"')}${campo('email','Email',c?.email,'type="email" maxlength="120"')}</div>
  <label class="campo"><span>Notas</span><textarea name="notas" maxlength="1000">${esc(c?.notas)}</textarea></label>${pie('Guardar',c&&dir()?`<button type="button" class="btn peligro" data-act="borrar" data-t="clientes" data-id="${c.id}">Borrar</button>`:'')}</form>`); }
function formVehiculo(v){ abrir(`<form data-form="vehiculo" data-id="${v?v.id:''}"><h2>${v?'Editar vehículo':'Agregar vehículo'}</h2>${camposVeh(v||{})}${pie('Guardar',v&&dir()?`<button type="button" class="btn peligro" data-act="borrar" data-t="vehiculos" data-id="${v.id}">Borrar</button>`:'')}</form>`); }
function formMiembro(p){ abrir(`<form data-form="miembro" data-id="${p.id}"><h2>${esc(p.email)}</h2><div class="campos">${campo('nombre','Nombre',p.nombre,'required maxlength="60"')}<label class="campo"><span>Rol</span><select name="rol">${opts(ROLES,p.rol)}</select></label><label class="campo"><span>Estado</span><select name="activo">${opts({si:'Activo',no:'Desactivado'},p.activo?'si':'no')}</select></label></div>${pie('Guardar')}</form>`); }
function formCuenta(){ abrir(`<form data-form="clave"><h2>Mi cuenta</h2><p class="mute">${esc(yo.email)} · ${ROLES[yo.rol]}</p><input type="email" autocomplete="username" value="${esc(yo.email)}" hidden><div class="campos"><label class="campo"><span>Contraseña nueva (mínimo 8)</span><input name="a" type="password" minlength="8" autocomplete="new-password" required></label><label class="campo"><span>Repetila</span><input name="b" type="password" autocomplete="new-password" required></label></div>${pie('Cambiar contraseña','<button type="button" class="btn peligro" data-act="salir">Salir del panel</button>')}</form>`); }
function confirmar(txt,boton,act,data){ abrir(`<div class="dlg"><h2>${esc(txt)}</h2><p class="err" role="alert"></p><div class="row"><button class="btn ghost" data-act="cerrar">No, volver</button><button class="btn peligro" data-act="${act}" ${Object.entries(data).map(([k,v])=>`data-${k}="${esc(v)}"`).join(' ')}>${esc(boton)}</button></div></div>`); }

/* ---------- Acciones ---------- */
const turno = id => S.turnos.find(t=>t.id===id)||S.abiertos.find(t=>t.id===id);
async function abrirCliente(id){ const hist=await todas(()=>sb.from('turnos').select(selTurno()).eq('cliente_id',id).order('fecha',{ascending:false}).order('id')); S.cli={id,hist}; S.vista='clientes'; pintar(); }
async function irA(dia){ S.dia=dia; S.mes=dia.slice(0,7); S.vista='turnos'; await cargarTurnos(); pintar(); }
const A = {
  reintentar:()=>entrar(),
  salir:async()=>{ await sb.auth.signOut({scope:'local'}); dlg.open&&dlg.close(); yo=null; S={}; verLogin(); },
  cerrar:()=>dlg.close(),
  cuenta:()=>formCuenta(),
  ir:async d=>{ S.vista=d.v; S.cli=null; pintar(); scrollTo(0,0); await refrescar(); },
  dia:d=>{ S.dia=d.v; pintar(); },
  irHoy:()=>irA(hoy()), verTurno:d=>irA(d.v),
  mes:async d=>{ const [y,m]=S.mes.split('-').map(Number); S.mes=iso(new Date(y,m-1+ +d.v,1)).slice(0,7); S.dia=S.mes===hoy().slice(0,7)?hoy():S.mes+'-01'; S.turnos=[]; pintar(); await cargarTurnos(); pintar(); },
  nuevoTurno:d=>formTurno(null,d.id?S.clientes.find(c=>c.id===d.id):null),
  editarTurno:d=>formTurno(turno(d.id)),
  cliNuevo:()=>{ F.cliente={}; F.vehiculo=null; pintarQuien(); dlg.querySelector('[name=c_nombre]').focus(); },
  cliCambiar:()=>{ F.cliente=null; F.vehiculo=null; pintarQuien(); dlg.querySelector('#qcli').focus(); },
  cliElegir:d=>{ const c=S.clientes.find(x=>x.id===d.id); F.cliente=c; F.vehiculo=c.vehiculos.length===1?c.vehiculos[0].id:null; pintarQuien(); },
  estado:async d=>{ const r=ok(await sb.from('turnos').update({estado:d.v}).eq('id',d.id).select('id')); if(!r.length) throw new Error('No se pudo cambiar el estado.'); dlg.open&&dlg.close(); await cargarTurnos(); pintar(); toast('Estado: '+ESTADOS[d.v]); },
  cancelarTurno:d=>confirmar('¿Cancelar este turno?','Sí, cancelar turno','estado',{id:d.id,v:'cancelado'}),
  verCliente:d=>abrirCliente(d.id),
  editarCliente:d=>formCliente(d.id?S.clientes.find(c=>c.id===d.id):null),
  vehiculo:d=>formVehiculo(S.clientes.find(c=>c.id===S.cli.id).vehiculos.find(v=>v.id===d.id)),
  borrar:d=>confirmar(d.t==='clientes'?'¿Borrar este cliente?':'¿Borrar este vehículo?','Sí, borrar','borrarSi',{t:d.t,id:d.id}),
  borrarSi:async d=>{ ok(await sb.from(d.t).delete().eq('id',d.id)); dlg.close(); if(d.t==='clientes') S.cli=null; await cargarClientes(); pintar(); toast('Borrado'); },
  miembro:d=>formMiembro(S.equipo.find(p=>p.id===d.id)),
  copia:async()=>{ const out={sistema:'PPF Mendoza',fecha:new Date().toISOString()}; for(const [t,k] of [['clientes','id'],['vehiculos','id'],['servicios','id'],['turnos','id'],['turno_importes','turno_id']]) out[t]=await todas(()=>sb.from(t).select('*').order(k));
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'})); a.download='copia-ppf-mendoza-'+hoy()+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); toast('Copia descargada'); }
};
const G = {
  login:async f=>{ ok(await sb.auth.signInWithPassword({email:f.email.value.trim(),password:f.clave.value})); await entrar(); },
  turno:async f=>{
    const d={servicio_id:f.servicio_id.value,fecha:f.fecha.value,hora:f.hora.value,notas:f.notas.value.trim(),precio:monto(f.precio.value),sena:monto(f.sena.value),sena_medio:f.sena_medio.value};
    if(d.sena>d.precio) throw new Error('La seña no puede ser mayor que el precio total.');
    if(d.sena&&!d.sena_medio) throw new Error('Falta elegir cómo pagó la seña.');
    if(!d.sena) d.sena_medio='';
    if(F.id) ok(await sb.rpc('editar_turno',{t:F.id,d}));
    else { const c=F.cliente; if(!c) throw new Error('Falta elegir el cliente. Buscalo o tocá “Es un cliente nuevo”.');
      if(c.id) d.cliente_id=c.id; else d.cliente={nombre:f.c_nombre.value.trim(),telefono:f.c_telefono.value.trim()};
      if(c.id&&F.vehiculo&&F.vehiculo!=='nuevo') d.vehiculo_id=F.vehiculo; else d.vehiculo=leerVeh(f);
      ok(await sb.rpc('crear_turno',{d})); }
    dlg.close(); await cargarClientes(); await irA(d.fecha); toast('Turno guardado');
  },
  cliente:async f=>{ const d={nombre:f.nombre.value.trim(),telefono:f.telefono.value.trim(),email:f.email.value.trim(),notas:f.notas.value.trim()}, id=f.dataset.id;
    const r=ok(id?await sb.from('clientes').update(d).eq('id',id).select('id').single():await sb.from('clientes').insert(d).select('id').single()); dlg.close(); await cargarClientes(); await abrirCliente(r.id); toast('Cliente guardado'); },
  vehiculo:async f=>{ const d=leerVeh(f), id=f.dataset.id; if(!id) d.cliente_id=S.cli.id; ok(id?await sb.from('vehiculos').update(d).eq('id',id):await sb.from('vehiculos').insert(d)); dlg.close(); await cargarClientes(); await abrirCliente(S.cli.id); toast('Vehículo guardado'); },
  miembro:async f=>{ ok(await sb.from('perfiles').update({nombre:f.nombre.value.trim(),rol:f.rol.value||null,activo:f.activo.value==='si'}).eq('id',f.dataset.id)); dlg.close(); if(f.dataset.id===yo.id) return entrar(); await cargarEquipo(); pintar(); toast('Guardado'); },
  clave:async f=>{ if(f.a.value!==f.b.value) throw new Error('Las dos contraseñas no coinciden.'); ok(await sb.auth.updateUser({password:f.a.value})); dlg.close(); toast('Contraseña cambiada'); }
};
const leerVeh = f => ({marca:f.marca.value.trim(),modelo:f.modelo.value.trim(),tipo:f.tipo.value,color:f.color.value.trim(),patente:f.patente.value.trim().toUpperCase()});

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]'); if(!b||b.disabled) return;
  b.disabled=true;
  try{ await A[b.dataset.act](b.dataset); }catch(x){ const p=dlg.open&&dlg.querySelector('.err'); if(p) p.textContent=traducir(x); else toast(traducir(x)); }
  finally{ b.disabled=false; }
});
document.addEventListener('submit',async e=>{
  e.preventDefault(); const f=e.target, b=f.querySelector('.btn:not([type=button])'), p=f.querySelector('.err'); if(b.disabled) return; p.textContent=''; b.disabled=true;
  try{ await G[f.dataset.form](f); }catch(x){ if(f.isConnected){ p.textContent=traducir(x); p.scrollIntoView({block:'nearest'}); } else toast(traducir(x)); } finally{ b.disabled=false; }
});
document.addEventListener('input',e=>{ const t=e.target;
  if(t.id==='buscar'){ S.q=t.value; pintar(); }
  if(t.id==='qcli'){ const l=t.value.trim()?buscar(t.value).slice(0,8):[]; document.getElementById('res').innerHTML=l.map(c=>itemCli(c,'cliElegir')).join('')||(t.value.trim()?'<p class="mute small">No aparece. Cargalo como cliente nuevo.</p>':''); }
  if(t.id==='qveh'){ F.vehiculo=t.value; pintarQuien(); }
  if('plata' in t.dataset){ const n=t.value.replace(/\D/g,''); t.value=n?(+n).toLocaleString('es-AR'):''; }
  if(t.name==='fecha'||t.name==='hora') choque();
});
// Mantiene la pantalla al día cuando otra persona carga algo.
async function refrescar(){ if(!yo||dlg.open||document.hidden) return; try{ await Promise.all([cargarTurnos(),cargarClientes(),cargarEquipo()]); if(yo&&!dlg.open) pintar(); }catch(e){ toast(traducir(e)); } }
document.addEventListener('visibilitychange',refrescar); setInterval(refrescar,60000);
sb.auth.onAuthStateChange(ev=>{ if(ev==='SIGNED_OUT'&&yo) setTimeout(entrar,0); });
entrar();
})();
