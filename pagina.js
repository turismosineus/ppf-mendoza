const $id = i => document.getElementById(i);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
function toast(m){ const t=$id('toast'); t.textContent=m; t.hidden=false; clearTimeout(toast.h); toast.h=setTimeout(()=>t.hidden=true,2600); }

/* ---------- datos del local ---------- */
const NUM = String(DATOS.whatsapp||'').replace(/\D/g,'');
const waURL = m => 'https://wa.me/'+NUM+'?text='+encodeURIComponent(m);
const abrirWA = m => window.open(waURL(m),'_blank','noopener');
document.querySelectorAll('[data-precio]').forEach(p=>{ const n=+DATOS.precios[p.dataset.precio]; p.textContent = n>0 ? 'Desde $ '+n.toLocaleString('es-AR') : 'Precio a consultar'; });
(()=>{ const d=$id('datos-local');
  const fila=(t,v,url)=>{ if(!v) return; const a=document.createElement('dt'), b=document.createElement('dd'); a.textContent=t; if(url){ const l=document.createElement('a'); l.href=url; l.textContent=v; if(/^https/.test(url)){ l.target='_blank'; l.rel='noopener'; } b.append(l); } else b.textContent=v; d.append(a,b); };
  fila('Dirección',DATOS.direccion,DATOS.mapa); fila('Horarios',DATOS.horarios);
  const ig=String(DATOS.instagram||'').replace(/^@/,''); fila('Instagram',ig&&'@'+ig,'https://www.instagram.com/'+ig+'/');
  fila('Email',DATOS.email,'mailto:'+DATOS.email);
  if(NUM){ const w=$id('wa'); w.href=waURL('Hola, quería hacer una consulta.'); w.hidden=false; }
  else { const b=$id('f-enviar'); b.disabled=true; b.textContent='WhatsApp disponible muy pronto'; } })();

/* ---------- turno ---------- */
const VEHS = [['sedan','Auto con cola'],['hatch','Auto sin cola'],['suv','SUV'],['pickup','Camioneta con caja'],['van','Van'],['moto','Moto']];
VEHS.forEach(v=>$id('f-tipo').add(new Option(v[1],v[1])));
const form = $id('form-turno');
document.querySelectorAll('[data-servicio]').forEach(b=>b.addEventListener('click',()=>{ form.servicio.value=b.dataset.servicio; $id('turno').scrollIntoView({behavior:quieto?'auto':'smooth'}); form.veh.focus({preventScroll:true}); }));
form.addEventListener('submit',e=>{ e.preventDefault(); if(!NUM) return; const c=form.cuando.value.trim();
  abrirWA('Hola, quiero pedir un turno.\nServicio: '+form.servicio.value+'\nVehículo: '+form.veh.value.trim()+' ('+form.tipo.value+')'+(c?'\nMe queda cómodo: '+c:'')); });

/* ---------- PPF en 3D ---------- */
const MOD = {sedan:'corolla', hatch:'punto', suv:'tiguan', pickup:'amarok', van:'g:van', moto:'r3'};
// Partes del vehículo que pueden llevar PPF.
const LLEVA = /^(Capot|Paragolpes|Óptica|Guardabarros|Puerta|Zócalo|Techo|Baúl|Portón|Lateral|Caja de carga|Tanque|Carenado|Colín)/;
const PAQ = {'':['Elegir partes',''], frente:['Frente completo','Capot, paragolpes, guardabarros delanteros, ópticas y espejos.'], completo:['Vehículo completo','Toda la carrocería pintada.']};
const cot = {tipo:'sedan', paq:'', items:[]};
let libs=null;
function cargarLibs(){
  const js=u=>new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=u; s.onload=ok; s.onerror=no; document.head.append(s); }), E='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  return libs||(libs=js('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js').then(()=>js(E+'libs/fflate.min.js')).then(()=>Promise.all(['loaders/FBXLoader.js','loaders/GLTFLoader.js','controls/OrbitControls.js'].map(x=>js(E+x)))));
}
function ver3D(){ cargarLibs().then(()=>Check3D.mount($id('cot3d'), cot.items, null, 0xd9dbe0, cot.tipo, MOD[cot.tipo])).catch(()=>{ $id('cot3d').querySelector('.v3d-msg').textContent='No se pudo cargar el 3D. Podés elegir una cobertura al costado o escribirnos.'; }); }
const chips = (el,l,act,fn)=>{ el.replaceChildren(...l.map(([k,n])=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=n; b.setAttribute('aria-pressed',k===act); b.onclick=()=>{ fn(k); el.querySelectorAll('button')[l.findIndex(x=>x[0]===k)].focus({preventScroll:true}); }; return b; })); };
function pintarCot(){
  chips($id('cot-tipos'),VEHS,cot.tipo,k=>{ if(k===cot.tipo) return; cot.tipo=k; cot.items=[]; pintarCot(); ver3D(); });
  chips($id('cot-paq'),Object.entries(PAQ).map(([k,p])=>[k,p[0]]),cot.paq,k=>{ cot.paq=k; pintarCot(); });
  const box=$id('cot-lista');
  if(cot.paq){ const p=document.createElement('p'); p.className='mute'; p.textContent=PAQ[cot.paq][1]; box.replaceChildren(p); }
  else if(cot.items.length){ const ul=document.createElement('ul'); ul.className='cotl';
    cot.items.forEach((it,i)=>{ const li=document.createElement('li'), n=document.createElement('b'), t=document.createElement('span'), x=document.createElement('button'); n.textContent=i+1; t.textContent=it.zona; x.type='button'; x.textContent='Sacar'; x.setAttribute('aria-label','Sacar '+it.zona); x.onclick=()=>{ cot.items.splice(i,1); pintarCot(); ver3D(); }; li.append(n,t,x); ul.append(li); }); box.replaceChildren(ul); }
  else { const p=document.createElement('p'); p.className='vacio'; p.textContent='Todavía no elegiste partes. Tocá el vehículo o elegí una cobertura.'; box.replaceChildren(p); }
  const b=$id('cot-pedir'); b.disabled=!NUM||!(cot.paq||cot.items.length); b.textContent=NUM?'Pedir presupuesto por WhatsApp':'WhatsApp disponible muy pronto';
}
Check3D.onPick = d => { if(!LLEVA.test(d.zona)){ toast(d.zona+': esa parte no lleva PPF.'); return; }
  const i=cot.items.findIndex(x=>x.zona===d.zona); cot.paq=''; if(i>=0) cot.items.splice(i,1); else cot.items.push(d); pintarCot(); ver3D(); };
$id('cot-pedir').onclick=()=>abrirWA('Hola, quiero un presupuesto de PPF.\nVehículo: '+VEHS.find(v=>v[0]===cot.tipo)[1]+'\nPartes: '+(cot.paq?PAQ[cot.paq][0]:cot.items.map(x=>x.zona).join(', ')));
pintarCot();
$id('creditos').textContent=Object.values(MODELOS).map(m=>m.credit).join(' · ')+' (creativecommons.org/licenses/by/4.0). Modelos adaptados: se simplificaron y se cambiaron los materiales.';

/* ---------- panel para rayar ---------- */
(()=>{
  const box=$id('rpanel'), cv=$id('rcanvas'), x=cv.getContext('2d'), btn=$id('rcalor'), txt=$id('rtxt'), hint=$id('rhint');
  let on=false, last=null, hay=false, ancho=0;
  const fit=()=>{ const r=box.getBoundingClientRect(), k=Math.min(devicePixelRatio||1,2); if(Math.round(r.width)===ancho) return; ancho=Math.round(r.width); cv.width=r.width*k; cv.height=r.height*k; x.setTransform(k,0,0,k,0,0); hay=false; btn.disabled=true; hint.hidden=false; };
  fit(); addEventListener('resize',fit);
  const pt=e=>{ const r=cv.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
  const linea=(a,b,c,w,dy)=>{ x.lineCap='round'; x.strokeStyle=c; x.lineWidth=w; x.beginPath(); x.moveTo(a[0],a[1]+dy); x.lineTo(b[0],b[1]+dy); x.stroke(); };
  cv.addEventListener('pointerdown',e=>{ if(box.classList.contains('calor')) return; on=true; cv.setPointerCapture(e.pointerId); last=pt(e); hint.hidden=true; });
  cv.addEventListener('pointermove',e=>{ if(!on) return; const p=pt(e); linea(last,p,'rgba(235,235,240,.85)',1.6,0); linea(last,p,'rgba(255,255,255,.25)',4,1); last=p;
    if(!hay){ hay=true; btn.disabled=false; txt.innerHTML='Esa raya quedó en la película, <b>no en tu pintura</b>. Ahora aplicale calor.'; } });
  const fin=()=>{ on=false; }; cv.addEventListener('pointerup',fin); cv.addEventListener('pointercancel',fin);
  btn.addEventListener('click',()=>{ on=false; btn.disabled=true; box.classList.add('calor'); txt.innerHTML='Con calor, la capa superior <b>se regenera</b>…';
    const t0=performance.now(), off=document.createElement('canvas'); off.width=cv.width; off.height=cv.height; off.getContext('2d').drawImage(cv,0,0);
    const paso=t=>{ const k=Math.max(0,Math.min(1,(t-t0)/2200)); x.save(); x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,cv.width,cv.height); if(k<1){ x.globalAlpha=1-k; x.drawImage(off,0,0); } x.restore();
      if(k<1) return requestAnimationFrame(paso); box.classList.remove('calor'); hay=false; hint.hidden=false; txt.innerHTML='<b>Como nueva.</b> Podés rayarla otra vez.'; };
    requestAnimationFrame(paso); });
})();

/* ---------- aparición al bajar y carga del 3D ---------- */
if(quieto) document.querySelector('.hero video').pause();
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }),{threshold:.08});
  document.querySelectorAll('.reveal').forEach(e=>io.observe(e));
  let pedido=false; new IntersectionObserver(es=>{ const v=es[es.length-1].isIntersecting; Check3D.visible=v; if(v&&!pedido){ pedido=true; ver3D(); } },{rootMargin:'300px'}).observe($id('cot3d'));
} else { document.querySelectorAll('.reveal').forEach(e=>e.classList.add('in')); ver3D(); }
