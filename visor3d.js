// Visor 3D de vehículos (girar, tocar una parte y marcarla). Se carga recién cuando el visitante llega al cotizador.
const MODELOS = {
  punto:{n:'Fiat Punto', tipo:'hatch', front:'+z', len:4.03, paint:/pintura|frontcolor/i, window:/^carro_vidros(_1)?$/i, match:/punto/, credit:'“2011 Fiat Punto” por tonielpro520 · CC BY 4.0'},
  corolla:{n:'Toyota Corolla', tipo:'sedan', front:'+z', len:4.62, paint:/^main_paint$/, window:/^Material$/, match:/corolla/, credit:'“2014 Toyota Corolla E180 EU” por Armored Wave · CC BY 4.0'},
  amarok:{n:'VW Amarok', tipo:'pickup', front:'+z', len:5.25, paint:/^(phong5|dorr_R)$/, window:/^glass$/, match:/amarok/, credit:'“2017 Volkswagen Amarok V6” por 007 · CC BY 4.0'},
  tiguan:{n:'VW Tiguan', tipo:'suv', front:'+z', len:4.49, paint:/^Paint_Color$/, window:/^Index_0_2(_SS)?$/, match:/tiguan/, credit:'“Volkswagen Tiguan 2020” por ItsDiyor · CC BY 4.0'},
  r3:{n:'Yamaha YZF-R3', tipo:'moto', front:'+x', len:2.09, paint:/^mat_livery/, window:/^mat_glass(tint)?634/, match:/\br3\b|yzf/, credit:'“2019 Yamaha YZF-R3” por dragos12_ · CC BY 4.0'}
};
const Check3D = (()=>{
  let ready=false, failed=false, loaded=false, R, scene, cam, ctl, car=null, box, ctr, sz, u=.05, marks, floor, ring, host=null, ro, raf=0, down=null, ptrs=0;
  let list=[], pend=null, color=0x050506, tipo=null, key=null, data=null;
  const models={}, texCache={}, fb={}, malos={};
  function aviso(t){ const a=host&&host.querySelector('.v3d-aviso'); if(a){ a.hidden=!t; a.textContent=t||''; } }
  function studio(pm){
    const env=new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(40,40,40), new THREE.MeshBasicMaterial({color:0x0a0a0b, side:THREE.BackSide})));
    [[14,1.6,0,9,0,0xffffff,9],[14,.9,0,8,5,0xffffff,6],[14,.9,0,8,-5,0xffffff,6],[2.5,7,-10,3,2,0xffffff,5],[2.5,7,10,3,-2,0xe9c47a,4],[9,1,0,2.2,11,0xffffff,3],[9,1,0,2.2,-11,0xffffff,3]]
      .forEach(([w,h,x,y,z,c,k])=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k), side:THREE.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,0,0); env.add(m); });
    return pm.fromScene(env,.03).texture;
  }
  function build(){
    R=new THREE.WebGLRenderer({antialias:true});
    R.setPixelRatio(Math.min(devicePixelRatio||1,2));
    R.outputEncoding=THREE.sRGBEncoding; R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.1;
    scene=new THREE.Scene(); scene.background=new THREE.Color(0x0d0d0f);
    const pm=new THREE.PMREMGenerator(R); scene.environment=studio(pm); pm.dispose();
    scene.add(new THREE.HemisphereLight(0xffffff,0x202024,.6));
    cam=new THREE.PerspectiveCamera(35,4/3,.05,200); cam.position.set(5,3,-5);
    ctl=new THREE.OrbitControls(cam,R.domElement);
    ctl.enableDamping=true; ctl.dampingFactor=.12; ctl.enablePan=false; ctl.enableZoom=false; ctl.maxPolarAngle=Math.PI/2-.03; ctl.minPolarAngle=.02;
    marks=new THREE.Group(); scene.add(marks);
    floor=new THREE.Mesh(new THREE.CircleGeometry(1,72), new THREE.MeshStandardMaterial({color:0x060607, roughness:.55, metalness:0, envMapIntensity:.3}));
    floor.rotation.x=-Math.PI/2; floor.position.y=-.002; scene.add(floor);
    ring=new THREE.Mesh(new THREE.RingGeometry(.97,.975,96), new THREE.MeshBasicMaterial({color:0xc9a45c})); ring.rotation.x=-Math.PI/2; scene.add(ring);
    const el=R.domElement;
    el.addEventListener('pointerdown',e=>{ ptrs++; down = ptrs>1 ? null : {x:e.clientX,y:e.clientY,t:performance.now()}; });
    window.addEventListener('pointerup',e=>{
      ptrs=Math.max(0,ptrs-1);
      if(down && e.target===el && Math.hypot(e.clientX-down.x,e.clientY-down.y)<8 && performance.now()-down.t<600) pick(e);
      down=null;
    });
    window.addEventListener('pointercancel',()=>{ ptrs=0; down=null; });
    ro=new ResizeObserver(resize);
    ready=true;
  }
  // Los modelos vienen en centímetros, mirando a +z. Se pasan a metros y se giran para que miren a -z (lado derecho = +x).
  function prepare(buf){
    const g=new THREE.FBXLoader().parse(buf,'');
    const paint=new THREE.MeshPhysicalMaterial({color, metalness:.55, roughness:.32, clearcoat:1, clearcoatRoughness:.05});
    const mk={
      windows:()=>new THREE.MeshPhysicalMaterial({color:0x0b0d12, metalness:.2, roughness:.04, clearcoat:1}),
      headlights:()=>new THREE.MeshStandardMaterial({color:0xeef0f4, emissive:0x9aa0aa, metalness:.3, roughness:.2}),
      'rear lights':()=>new THREE.MeshStandardMaterial({color:0x8a0a0a, emissive:0x5a0000, roughness:.3}),
      wheels:()=>new THREE.MeshStandardMaterial({color:0xc4c6cc, metalness:1, roughness:.28}),
      tires:()=>new THREE.MeshStandardMaterial({color:0x111111, roughness:.9}),
      'body black':()=>new THREE.MeshStandardMaterial({color:0x0c0c0d, metalness:.1, roughness:.6}),
      'body white':()=>new THREE.MeshStandardMaterial({color:0xb8bac0, metalness:.9, roughness:.3})
    };
    g.traverse(o=>{
      if(!o.isMesh) return;
      const conv=m=>{ const f=mk[m.name]; const n=f?f():paint; n.name=m.name; return n; };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    g.scale.setScalar(.01);
    const wrap=new THREE.Group(); wrap.add(g); wrap.rotation.y=Math.PI; wrap.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(wrap), c=b.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x,-b.min.y,-c.z); wrap.userData.paint=paint;
    return wrap;
  }
  // Modelos realistas de Sketchfab, ya aligerados (sin interior ni texturas). Cada material recibe un rol según su nombre.
  function prepareGLB(g, cfg){
    const paint=new THREE.MeshPhysicalMaterial({color, metalness:.55, roughness:.3, clearcoat:1, clearcoatRoughness:.04});
    const mats={
      chrome:new THREE.MeshStandardMaterial({color:0xd6d8dd, metalness:1, roughness:.12}),
      steel:new THREE.MeshStandardMaterial({color:0x3c3e43, metalness:.8, roughness:.35}),
      plastic:new THREE.MeshStandardMaterial({color:0x111214, metalness:.1, roughness:.55}),
      tire:new THREE.MeshStandardMaterial({color:0x121212, roughness:.9}),
      window:new THREE.MeshPhysicalMaterial({color:0x07090c, metalness:.2, roughness:.03, clearcoat:1}),
      lens:new THREE.MeshPhysicalMaterial({color:0xdfe3ea, metalness:.4, roughness:.05, clearcoat:1}),
      red:new THREE.MeshStandardMaterial({color:0x8a0a0a, emissive:0x4a0000, roughness:.2})
    };
    const role=n=>{
      if(cfg.paint.test(n)) return 'paint';
      if(cfg.plastic && cfg.plastic.test(n)) return 'plastic';
      if(cfg.steel && cfg.steel.test(n)) return 'steel';
      if(/tire|tyre|pneu|rubber/i.test(n)) return 'tire';
      if(/red|vermelh|tail|lantern|rear_light/i.test(n)) return 'red';
      if(cfg.window ? cfg.window.test(n) : /window|vidros?(_1)?$/i.test(n)) return 'window';
      if(/light|farol|lamp|lens|amber|glass/i.test(n)) return 'lens';
      if(/chrom|cromad|silver|titanium|rim|roda|wheel|alloy|disk/i.test(n)) return 'chrome';
      return 'plastic';
    };
    g.traverse(o=>{
      if(!o.isMesh) return;
      if(!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      const conv=m=>{ const r=role(m.name||''); if(r==='paint') return paint; const c=mats[r].clone(); c.name=m.name; c.userData.role=r; return c; };
      o.material=Array.isArray(o.material)?o.material.map(conv):conv(o.material);
    });
    paint.userData.role='paint';
    if(cfg.ds) g.traverse(o=>{ if(o.isMesh) [].concat(o.material).forEach(m=>m.side=THREE.DoubleSide); });
    g.updateMatrixWorld(true);
    if(cfg.len){ const s0=new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); g.scale.multiplyScalar(cfg.len/Math.max(s0.x,s0.z)); }
    const wrap=new THREE.Group(); wrap.add(g);
    wrap.rotation.y={'+z':Math.PI,'-z':0,'+x':Math.PI/2,'-x':-Math.PI/2}[cfg.front];
    wrap.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(wrap), c=b.getCenter(new THREE.Vector3());
    wrap.position.set(-c.x,-b.min.y,-c.z); wrap.updateMatrixWorld(true);
    const wheels=[];
    wrap.traverse(o=>{ if(o.isMesh && !Array.isArray(o.material) && o.material.userData.role==='tire'){ const bb=new THREE.Box3().setFromObject(o); const sz=bb.getSize(new THREE.Vector3()); if(sz.z<1.2) wheels.push({c:bb.getCenter(new THREE.Vector3()), r:Math.max(sz.y,sz.z)/2}); } });
    wrap.userData.paint=paint; wrap.userData.wheels=wheels;
    return wrap;
  }
  function getData(){
    if(!data) data=fetch('vehiculos.json').then(r=>{ if(!r.ok) throw 0; return r.json(); }).catch(e=>{ data=null; throw e; });
    return data;
  }
  // Libera de memoria los modelos que no se están usando (en la tablet no entran todos juntos).
  function purge(keep){
    Object.keys(models).forEach(k=>{ if(k===keep) return;
      models[k].traverse(o=>{ if(o.isMesh){ o.geometry.dispose(); [].concat(o.material).forEach(m=>m.dispose()); } });
      delete models[k]; });
  }
  function use(t){
    key=t; loaded=false; msg('Cargando vehículo…');
    if(car){ scene.remove(car); car=null; }
    while(marks.children.length) marks.remove(marks.children[0]);
    const go=()=>{
      if(key!==t) return;
      car=models[t]; car.userData.paint.color.setHex(color); scene.add(car); car.updateMatrixWorld(true);
      box=new THREE.Box3().setFromObject(car); ctr=box.getCenter(new THREE.Vector3()); sz=box.getSize(new THREE.Vector3());
      const L=sz.length(); u=L*.011;
      floor.scale.setScalar(L*.62); ring.scale.setScalar(L*.62);
      ctl.target.set(ctr.x, sz.y*.42, ctr.z); ctl.minDistance=L*.5; ctl.maxDistance=L*2.2;
      loaded=true; setView('tres'); sync(); msg(null);
    };
    if(models[t]) return go();
    purge(null);
    const bytes=s=>{ const b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return b.buffer; };
    // Si falla un modelo, solo ese queda sin cargar: al volver a abrirlo se reintenta y los demás siguen funcionando.
    const fail=e=>{ console.warn('Modelo 3D', t, e); if(key!==t) return; const det=String(e&&(e.message||e)||'error').slice(0,120);
      if(cfg && !t.startsWith('g:')){ malos[t]=det; const alt=Object.keys(MODELOS).find(k=>MODELOS[k].tipo===cfg.tipo && !malos[k]) || (cfg.tipo==='moto'?null:'g:'+cfg.tipo);
        if(alt){ fb[t]={g:alt, m:'No se pudo cargar el '+cfg.n+' ('+det+'). Se muestra '+(MODELOS[alt]?'el '+MODELOS[alt].n:'el genérico')+' mientras tanto.'}; aviso(fb[t].m); key=null; use(alt); return; } }
      key=null; msg('No se pudo cargar este modelo ('+det+'). Volvé a abrirlo para reintentar.'); };
    const ok=build=>{ try{ models[t]=build(); go(); }catch(e){ fail(e); } };
    const cfg=MODELOS[t];
    if(cfg){
      const files=cfg.files||[t]; let done=0;
      msg('Cargando '+cfg.n+'…');
      Promise.all(files.map(f=>fetch(f+'.glb').then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status+' '+f); return r.arrayBuffer(); })
          .then(s=>{ done++; if(key===t && files.length>1) msg('Cargando '+cfg.n+'… '+Math.round(done/files.length*100)+'%'); return s; })))
        .then(parts=>{ const buf=parts[0];
          new THREE.GLTFLoader().parse(buf,'',g=>ok(()=>prepareGLB(g.scene,cfg)),fail); })
        .catch(fail);
      return;
    }
    getData().then(J=>ok(()=>prepare(bytes(atob(J[t.slice(2)]))))).catch(fail);
  }
  function msg(t){ if(!host) return; const m=host.querySelector('.v3d-msg'); if(!m) return; m.hidden=!t; if(t) m.textContent=t; }
  function resize(){ if(!host) return; const w=host.clientWidth, h=host.clientHeight; if(!w||!h) return; R.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
  function loop(){ if(!R.domElement.isConnected){ raf=0; return; } if(Check3D.visible){ ctl.update(); R.render(scene,cam); } raf=requestAnimationFrame(loop); }
  function setView(v){
    const dir={tres:[.8,.45,-.9],frente:[0,.3,-1],atras:[0,.3,1],izq:[-1,.25,0],der:[1,.25,0],arriba:[0,1,.002]}[v]||[.8,.45,-.9];
    const d=new THREE.Vector3().fromArray(dir).normalize().multiplyScalar(sz.length()*1.4);
    cam.position.copy(ctl.target).add(d); ctl.update();
  }
  function classify(p,n,obj,mat){
    const names=(obj.name||'').toLowerCase(), r=mat&&mat.userData.role;
    const m=r==='tire'?'tires':r==='window'?'windows':r==='lens'||r==='red'?'lights':(mat&&mat.name||'').toLowerCase();
    const nz=(p.z-box.min.z)/sz.z, ny=(p.y-box.min.y)/sz.y, side=p.x<ctr.x?'izq.':'der.', ax=Math.abs(n.x);
    const del=nz<.5;
    const wh=(car.userData.wheels||[]).find(w=>Math.hypot(p.y-w.c.y,p.z-w.c.z)<w.r*1.05 && Math.abs(p.x-w.c.x)<.3);
    if(tipo==='moto'){
      if(/wheel/.test(names) || wh) return `${/tire/.test(m)?'Cubierta':'Llanta'} ${del?'delantera':'trasera'}`;
      if(/window/.test(m)) return 'Cúpula / parabrisas';
      if(/light|glass/.test(m)) return `Óptica ${del?'delantera':'trasera'}`;
      if(r==='paint'){
        if(nz<.22) return ny<.45 ? 'Guardabarros delantero' : 'Carenado frontal';
        if(nz<.52) return n.y>.5 && ny>.6 ? 'Tanque' : `Carenado lateral ${side}`;
        return nz>.85 && ny<.6 ? 'Guardabarros trasero' : `Colín ${side}`;
      }
      if(nz<.35 && ny>.6) return 'Manillar / tablero';
      if(ny<.5) return 'Motor / escape';
      return 'Asiento';
    }
    if(/wheel/.test(names) || wh) return `${/tire/.test(m)?'Cubierta':'Llanta'} ${del?'del.':'tras.'} ${side}`;
    if(/window/.test(m)) return ax>.5 ? `Vidrio lateral ${side}` : del ? 'Parabrisas' : 'Luneta';
    if(/light|glass/.test(m)) return `Óptica ${del?'delantera':'trasera'} ${side}`;
    if(n.y>Math.max(.55,ax) && ny>.35){
      if(tipo==='pickup' && nz>.55) return 'Caja de carga';
      if(nz<(tipo==='van'?.14:.3)) return 'Capot';
      if(tipo==='sedan' && nz>.74) return 'Baúl';
      return 'Techo';
    }
    if(ax>=.5){
      if(ny<.2) return `Zócalo ${side}`;
      if(tipo==='pickup' && nz>.55) return `Lateral de caja ${side}`;
      if(tipo==='van' && nz>.32) return `Lateral ${side}`;
      return nz<.28 ? `Guardabarros del. ${side}` : nz<.68 ? `Puerta ${side}` : `Guardabarros tras. ${side}`;
    }
    if(del) return 'Paragolpes delantero';
    if(ny<.42) return 'Paragolpes trasero';
    return {pickup:'Portón de caja', sedan:'Baúl'}[tipo] || 'Portón trasero';
  }
  function pick(e){
    if(!loaded) return;
    const r=R.domElement.getBoundingClientRect();
    const ray=new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1), cam);
    const hit=ray.intersectObject(car,true)[0]; if(!hit) return;
    const n=hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0,1,0);
    if(n.dot(ray.ray.direction)>0) n.negate();
    const mat=Array.isArray(hit.object.material) ? hit.object.material[hit.face?hit.face.materialIndex:0] : hit.object.material;
    const r3=v=>Math.round(v*1000)/1000;
    Check3D.onPick({p:hit.point.toArray().map(r3), n:n.toArray().map(r3), zona:classify(hit.point,n,hit.object,mat)});
  }
  function numTex(k,white){
    const key=k+(white?'w':''); if(texCache[key]) return texCache[key];
    const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d');
    x.fillStyle=white?'#f4f4f6':'#c9a45c'; x.beginPath(); x.arc(64,64,58,0,Math.PI*2); x.fill();
    x.lineWidth=6; x.strokeStyle='#0a0a0b'; x.stroke();
    x.fillStyle='#0a0a0b'; x.font='700 64px "Barlow Condensed",Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(String(k),64,68);
    const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; return texCache[key]=t;
  }
  function arrow(d,k,white){
    const g=new THREE.Group(), mat=new THREE.MeshBasicMaterial({color:white?0xffffff:0xc9a45c, toneMapped:false});
    const cone=new THREE.Mesh(new THREE.ConeGeometry(u*.9,u*3,20),mat); cone.rotation.x=Math.PI; cone.position.y=u*1.5;
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(u*.28,u*.28,u*4,12),mat); shaft.position.y=u*5;
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:numTex(k,white), depthTest:false, toneMapped:false, transparent:true}));
    tag.scale.set(u*3.6,u*3.6,1); tag.position.y=u*9; tag.renderOrder=5;
    g.add(cone,shaft,tag); g.position.fromArray(d.p);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3().fromArray(d.n).normalize());
    return g;
  }
  function sync(){
    if(!loaded) return;
    while(marks.children.length) marks.remove(marks.children[0]);
    list.forEach((d,i)=>{ if(d.p) marks.add(arrow(d,i+1,false)); });
    if(pend&&pend.p) marks.add(arrow(pend,list.length+1,true));
  }
  return {
    visible:true, onPick(){},
    view(v){ if(loaded) setView(v); },
    mount(el, danos, pendiente, hex, t, k){
      if(!el) return;
      host=el; list=danos||[]; pend=pendiente; color=hex;
      if(failed){ msg('No se pudo cargar el vehículo 3D.'); return; }
      try{
        if(!window.THREE||!THREE.FBXLoader||!THREE.GLTFLoader||!THREE.OrbitControls) throw 0;
        if(!ready) build();
        el.appendChild(R.domElement); ro.disconnect(); ro.observe(el); resize();
        tipo=t; let want=k; for(let i=0;i<9&&fb[want];i++) want=fb[want].g; aviso(fb[k]?fb[k].m:''); if(want!==key) use(want);
        else if(loaded){ car.userData.paint.color.setHex(hex); msg(null); sync(); }
        if(!raf) raf=requestAnimationFrame(loop);
      }catch(err){ failed=true; msg('No se pudo cargar el vehículo 3D.'); }
    }
  };
})();
