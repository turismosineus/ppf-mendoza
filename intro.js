// Presentación de entrada: líneas que cruzan la pantalla y arman el logo. Se ve una vez por visita.
// Se saltea tocando la pantalla, con una tecla o al deslizar.
(()=>{
  const raiz=document.documentElement, caja=document.getElementById('intro');
  if(!raiz.classList.contains('intro')||!caja) return;
  const cv=caja.querySelector('canvas'), x=cv.getContext('2d'), marca=document.querySelector('.logo img'), video=document.querySelector('.hero video');
  const ARMA=1550, BRILLO=650, VUELA=750, FIN_ARMA=ARMA+350;
  let W,H,k,lx,ly,lw,lh,t0=0,sale=0,listo=false,partes=[],rayas=[];
  const medir=()=>{ k=Math.min(devicePixelRatio||1,2); W=innerWidth; H=innerHeight; cv.width=W*k; cv.height=H*k; x.setTransform(k,0,0,k,0,0); lw=Math.min(W*.82,640); lh=lw*img.naturalHeight/img.naturalWidth; lx=(W-lw)/2; ly=(H-lh)/2; };
  const suave=p=>p>=1?1:1-Math.pow(2,-10*p), sigmo=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2, lim=p=>Math.max(0,Math.min(1,p));
  const cerrar=()=>{ if(listo) return; listo=true; marca.style.visibility=''; raiz.classList.remove('intro','intro-sale'); caja.remove(); ['pointerdown','keydown','wheel','touchmove'].forEach(e=>removeEventListener(e,saltar)); removeEventListener('resize',medir); };
  const salir=t=>{ if(sale) return; sale=t; raiz.classList.add('intro-sale'); if(video&&video.readyState>0) video.currentTime=0; };
  const saltar=()=>{ if(img.complete&&t0) salir(performance.now()); else cerrar(); };
  const img=new Image();
  // Corta el logo en franjas finas y separa cada tramo con color: cada tramo es una de las líneas que lo arman.
  function cortar(){
    const w=img.naturalWidth, h=img.naturalHeight, c=document.createElement('canvas'), FR=5; c.width=w; c.height=h;
    const q=c.getContext('2d',{willReadFrequently:true}); q.drawImage(img,0,0); const d=q.getImageData(0,0,w,h).data;
    for(let y=0;y<h;y+=FR){ let ini=-1; const lleno=X=>{ for(let j=y;j<Math.min(h,y+FR);j++) if(d[(j*w+X)*4+3]>24) return true; return false; };
      for(let X=0;X<=w;X++){ const on=X<w&&lleno(X); if(on&&ini<0) ini=X; if(!on&&ini>=0){ const an=X-ini; if(an>1){ const lado=Math.random()<.5?-1:1;
        partes.push({sx:ini,sy:y,sw:an,sh:Math.min(FR,h-y), de:.3*ini/w+.22*Math.random(), dx:lado*(.55+Math.random()*.8), py:Math.random(), largo:.12+Math.random()*.5}); } ini=-1; } } }
    for(let i=0;i<16;i++) rayas.push({y:Math.random(),de:Math.random()*.55,l:.25+Math.random()*.5,g:i%3===0,a:1+Math.random()*1.6});
  }
  function cuadro(t){
    if(listo) return; const e=t-t0, w=img.naturalWidth, h=img.naturalHeight; x.clearRect(0,0,W,H);
    // rayas largas que cruzan al principio, con la inclinación de la marca
    rayas.forEach(r=>{ const p=lim((e/1000-r.de)/.75); if(p<=0||p>=1) return; const L=W*r.l, X=-L+(W+2*L)*p, Y=H*r.y, g=x.createLinearGradient(X-L,0,X,0), c=r.g?'201,164,92':'220,221,225'; g.addColorStop(0,'rgba('+c+',0)'); g.addColorStop(1,'rgba('+c+',.75)'); x.fillStyle=g; x.fillRect(X-L,Y,L,r.a); });
    if(sale){
      const p=lim((t-sale)/VUELA), s=sigmo(p), m=marca.getBoundingClientRect(); caja.style.setProperty('--fondo',1-s);
      x.drawImage(img, lx+(m.left-lx)*s, ly+(m.top-ly)*s, lw+(m.width-lw)*s, lh+(m.height-lh)*s);
      if(p>=1) return cerrar(); return requestAnimationFrame(cuadro);
    }
    const f=lw/w, junto=lim((e-ARMA)/300);
    if(junto<1) partes.forEach(o=>{ const p=lim((e/ARMA-o.de)/(1-.52)); if(p<=0) return; const s=suave(p), i=1-s, an=o.sw*f+W*o.largo*i, al=o.sh*f*s+1.4*i;
      const cx=lx+(o.sx+o.sw/2)*f+o.dx*W*i, cy=(ly+(o.sy+o.sh/2)*f)*s+H*o.py*i;
      x.globalAlpha=(.2+.8*s)*(1-junto*.0); x.drawImage(img,o.sx,o.sy,o.sw,o.sh,cx-an/2,cy-al/2,an,al+.4*s); });
    x.globalAlpha=junto; if(junto>0) x.drawImage(img,lx,ly,lw,lh); x.globalAlpha=1;
    // brillo que recorre el logo ya armado
    const b=(e-FIN_ARMA)/BRILLO; if(b>0&&b<1){ const X=lx-lw*.3+lw*1.6*b, g=x.createLinearGradient(X-lw*.16,ly,X+lw*.16,ly+lh*.35); g.addColorStop(0,'rgba(255,255,255,0)'); g.addColorStop(.5,'rgba(255,255,255,.85)'); g.addColorStop(1,'rgba(255,255,255,0)');
      x.save(); x.globalCompositeOperation='source-atop'; x.fillStyle=g; x.fillRect(lx,ly,lw,lh); x.restore(); }
    if(b>=1) salir(t);
    requestAnimationFrame(cuadro);
  }
  ['pointerdown','keydown','wheel','touchmove'].forEach(e=>addEventListener(e,saltar,{passive:true}));
  setTimeout(cerrar,6000); // por si algo falla, la página se muestra igual
  img.onerror=cerrar;
  img.onload=()=>{ if(listo) return; medir(); cortar(); addEventListener('resize',medir); marca.style.visibility='hidden'; requestAnimationFrame(t=>{ t0=t; cuadro(t); }); };
  img.src=marca.getAttribute('src');
})();
