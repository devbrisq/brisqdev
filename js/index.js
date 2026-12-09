{
/* ---------- site config: fill these in before launch ---------- */
const CONFIG={
  APP_URL:'',            // set when sign-up opens; CTAs then link there instead of opening the waitlist
  WAITLIST_ENDPOINT:'/api/waitlist',  // Vercel Function in /api; if it can't save, the form falls back to email
  CONTACT_EMAIL:'hello@getbrisq.dev'
};
/* ---------- live numbers from /api/stats ---------- */
fetch('/api/stats',{headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():null).then(d=>{
  if(!d||!d.ok)return;const n=d.waitlist|0;const el=document.getElementById('wlCount');
  if(el&&n>=25){el.textContent=`${n.toLocaleString('en-US')} teams are already on the list.`;el.hidden=false}
}).catch(()=>{});
/* ---------- waitlist ---------- */
{const wl=document.getElementById('wl'),wlb=document.getElementById('wlb'),F=document.getElementById('wlF'),E=document.getElementById('wlE'),O=document.getElementById('wlO'),M=document.getElementById('wlM'),G=document.getElementById('wlGo');
 const triggers=[...document.querySelectorAll('.nav .btn,.cta a,.inn .btn')];let last=null;
 if(CONFIG.APP_URL){if(location.hash==='#join')location.replace(CONFIG.APP_URL);document.querySelectorAll('[data-cta]').forEach(e=>e.textContent='Get started on GitHub');triggers.forEach(a=>{a.href=CONFIG.APP_URL})}
 else{triggers.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openWL(a)}));
   document.querySelectorAll('.cta a svg,.inn .btn svg').forEach(v=>v.style.display='none');
   const si=document.querySelector('.nav .btn');si.lastChild.textContent='Get access';si.querySelector('svg').style.display='none'}
 if(location.hash==='#join')setTimeout(()=>openWL(document.querySelector('.nav .btn')),350);
  function openWL(from){last=from;wl.classList.add('open');wl.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';setTimeout(()=>E.focus(),60)}
 function closeWL(){wl.classList.remove('open');wl.setAttribute('aria-hidden','true');document.body.style.overflow='';if(last)last.focus()}
 document.getElementById('wlX').onclick=closeWL;wl.addEventListener('click',e=>{if(e.target===wl)closeWL()});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&wl.classList.contains('open'))closeWL()});
 F.addEventListener('submit',async e=>{e.preventDefault();M.className='msg';M.textContent='';
   const em=E.value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){M.className='msg err';M.textContent='Enter a valid email address.';E.focus();return}
   if(CONFIG.WAITLIST_ENDPOINT){G.disabled=true;G.textContent='Joining…';let st=0;
     try{const r=await fetch(CONFIG.WAITLIST_ENDPOINT,{method:'POST',headers:{'Accept':'application/json'},body:new URLSearchParams(new FormData(F))});st=r.status;if(!r.ok)throw 0;
       G.disabled=false;G.textContent='Join the waitlist';wlb.classList.add('ok');return}
     catch(_){G.disabled=false;G.textContent='Join the waitlist';
       if(st===400||st===429){M.className='msg err';M.textContent=st===429?'Too many tries. Wait a bit, or email '+CONFIG.CONTACT_EMAIL+'.':'Enter a valid email address.';return}}}
   const body=encodeURIComponent('Please add me to the brisq waitlist.\n\nEmail: '+em+(O.value.trim()?'\nGitHub org: '+O.value.trim():''));
   location.href='mailto:'+CONFIG.CONTACT_EMAIL+'?subject='+encodeURIComponent('brisq waitlist')+'&body='+body;
   document.getElementById('wlD').textContent='Your email app should open with a message to '+CONFIG.CONTACT_EMAIL+'. Send it and you’re in. If nothing opened, email us at that address.';
   wlb.classList.add('ok')});
}
/* ---------- mobile menu ---------- */
const root=document.documentElement;root.dataset.theme='light';
const mb=document.getElementById('mb'),mm=document.getElementById('mm');
function setMenu(o){mm.classList.toggle('open',o);mb.setAttribute('aria-expanded',o);mb.setAttribute('aria-label',o?'Close menu':'Open menu')}
mb.onclick=e=>{e.stopPropagation();setMenu(!mm.classList.contains('open'))};
mm.querySelectorAll('a').forEach(a=>a.onclick=()=>setMenu(false));
document.addEventListener('click',e=>{if(!e.target.closest('.nav'))setMenu(false)});
addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)});

/* ---------- noise + rng ---------- */
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function h(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v}
function fbm(x,y){return vn(x,y)*.55+vn(x*2.1,y*2.1)*.28+vn(x*4.3,y*4.3)*.17}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*Math.max(0,Math.min(1,t)));

/* ---------- scenes: return [r,g,b,angle] ---------- */
const S={
 cliff(u,v){const n=fbm(u*6,v*6),edge=.5+.5*Math.pow(1-v,1.5)+(n-.5)*.08;
  if(u>edge){let c=mix([92,132,66],[168,170,92],fbm(u*9+3,v*9));
   if(v>.55&&fbm(u*14,v*14+7)>.62)c=mix(c,[214,150,176],.8);
   if(v<.45&&u>.85)c=mix(c,[110,96,104],.5);
   return[...c,-Math.PI/2+(n-.5)*1.4]}
  const hz=.47+(vn(u*3,1)-.5)*.02;
  if(v<hz){let c=mix([146,172,206],[238,234,228],fbm(u*4,v*7)*1.3-.1);return[...c,(n-.5)*.5]}
  return[...mix([182,192,198],[150,168,182],(v-hz)*2+(n-.5)*.4),(n-.5)*.2]},
 stacks(u,v){const n=fbm(u*6,v*6);
  const st=[[.74,.38,.21],[.2,.62,.13]];
  for(const[cx,top,hw]of st){if(v>top){const w=hw*Math.sqrt(Math.min(1,(v-top)/(1-top)))*1.15+.01;if(Math.abs(u-cx)<w){
    const lit=(cx-u)/w;let c=mix([150,92,122],[204,112,92],lit*.6+.5);if(v-top<.08)c=mix(c,[222,170,150],.5);
    c=mix(c,[120,110,160],(1-lit)*.25*(n));return[...c,.6+(n-.5)]}}}
  if(v<.3)return[...mix([222,206,214],[236,214,196],fbm(u*3,v*5)),(n-.5)*.3];
  if(v<.5)return[...mix([164,142,166],[128,146,118],fbm(u*7,v*7)),(n-.5)*.6];
  if(v<.62)return[...mix([82,104,86],[118,128,150],fbm(u*10,v*10)),(n-.5)*1.5];
  return[...mix(mix([140,152,92],[196,164,112],fbm(u*5,v*5)),[206,150,150],fbm(u*12+5,v*12)-.35),(n-.5)*.4]},
 mist(u,v){const n=fbm(u*5,v*5);let c=mix([228,230,220],[104,138,90],(u-.45)*1.8+(n-.5)*.9);
  if(v>.7)c=mix(c,[224,224,214],.5);return[...c,-Math.PI/2+(n-.5)*1.6]},
 rose(u,v){const n=fbm(u*5,v*5);let c=mix([238,214,204],[232,150,118],(u-.4)*1.4+(.5-v)*.6+(n-.5)*.6);
  if(u>.6&&v>.45)c=mix(c,[176,140,170],.5);return[...c,(n-.5)*1.4]}
};

/* ---------- painter ---------- */
function paint(cv){const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;const dpr=Math.min(devicePixelRatio||1,2);
  cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const f=S[cv.dataset.scene],r=rng(W*7+H),gw=60,gh=Math.round(60*H/W)+1,o=document.createElement('canvas');o.width=gw;o.height=gh;
  const ox=o.getContext('2d'),id=ox.createImageData(gw,gh);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const c=f(i/gw,j/gh),k=(j*gw+i)*4;id.data[k]=c[0];id.data[k+1]=c[1];id.data[k+2]=c[2];id.data[k+3]=255}
  ox.putImageData(id,0,0);x.imageSmoothingQuality='high';x.drawImage(o,0,0,W,H);
  const N=Math.min(16000,W*H/70);x.lineCap='round';
  for(let s=0;s<N;s++){const px=r()*W,py=r()*H,c=f(px/W,py/H),j=(r()-.5)*34,a=c[3]+(r()-.5)*.5,L=5+r()*13;
    x.strokeStyle=`rgba(${c[0]+j|0},${c[1]+j*.9|0},${c[2]+j*.8|0},${.35+r()*.4})`;x.lineWidth=1.5+r()*3.5;
    x.beginPath();x.moveTo(px-Math.cos(a)*L/2,py-Math.sin(a)*L/2);x.quadraticCurveTo(px+(r()-.5)*4,py+(r()-.5)*4,px+Math.cos(a)*L/2,py+Math.sin(a)*L/2);x.stroke()}}
const paints=[...document.querySelectorAll('canvas.paint')];
const seen=new WeakMap();
const ro=new ResizeObserver(es=>es.forEach(e=>{const w=Math.round(e.contentRect.width);if(seen.get(e.target)===w)return;seen.set(e.target,w);clearTimeout(e.target._t);e.target._t=setTimeout(()=>paint(e.target),120)}));
paints.forEach(c=>ro.observe(c));

/* ---------- topo footer: smooth animated contours that follow the pointer ---------- */
const tp=document.getElementById('topo'),endEl=document.querySelector('.end');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const ST=10,PAD=360;
let tW=0,tH=0,tctx=null,tRaf=0,base=null,bC=0,bR=0,cols=0,rows=0,F=null,tPrev=0,tAcc=0;
const spot={x:0,y:0,tx:0,ty:0,in:0,m:false,sw:0,swT:0,lx:null,ly:null};
function tSize(){tW=tp.clientWidth;tH=tp.clientHeight;if(!tW)return;const dpr=Math.min(devicePixelRatio||1,2);tp.width=tW*dpr;tp.height=tH*dpr;tctx=tp.getContext('2d');tctx.setTransform(dpr,0,0,dpr,0,0);
  bC=Math.ceil((tW+PAD*2)/ST)+2;bR=Math.ceil((tH+PAD*2)/ST)+2;base=new Float32Array(bC*bR);
  for(let j=0;j<bR;j++)for(let i=0;i<bC;i++){const u=i*ST/280,v=j*ST/280;base[j*bC+i]=fbm(u+11,v+3)*.8+fbm(u*1.7+40,v*1.7)*.2}
  cols=Math.ceil(tW/ST)+1;rows=Math.ceil(tH/ST)+1;F=new Float32Array(cols*rows);
  if(!spot.x){spot.x=spot.tx=tW*.5;spot.y=spot.ty=tH*.45}
  tDraw(0)}
function sample(x,y){x/=ST;y/=ST;let i=Math.floor(x),j=Math.floor(y);if(i<0)i=0;if(j<0)j=0;if(i>bC-2)i=bC-2;if(j>bR-2)j=bR-2;
  const fx=Math.min(1,Math.max(0,x-i)),fy=Math.min(1,Math.max(0,y-j)),k=j*bC+i,a=base[k],b=base[k+1],c=base[k+bC],d=base[k+bC+1];
  return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy}
function tDraw(dt){if(!tctx||!base)return;tAcc+=dt;const t=tAcc,x=tctx;
  // pointer easing (frame-rate independent)
  if(!spot.m){spot.tx=tW*(.5+Math.cos(t*.11)*.28);spot.ty=tH*(.45+Math.sin(t*.083)*.22)}
  const e=1-Math.exp(-dt*(spot.m?9:2));spot.x+=(spot.tx-spot.x)*e;spot.y+=(spot.ty-spot.y)*e;
  spot.in+=((spot.m?1:0)-spot.in)*(1-Math.exp(-dt*3));
  spot.swT*=Math.exp(-dt*1.6);spot.sw+=(spot.swT-spot.sw)*(1-Math.exp(-dt*5));
  const ox=PAD+Math.sin(t*.035)*PAD*.8,oy=PAD+Math.sin(t*.027+1)*PAD*.6,cx=spot.x,cy=spot.y,R2=180*180,amp=.15*spot.in;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let px=i*ST,py=j*ST;const dx=px-cx,dy=py-cy,g=Math.exp(-(dx*dx+dy*dy)/R2);
    if(g>.003&&spot.sw!==0){const an=spot.sw*g,ca=Math.cos(an),sa=Math.sin(an);px=cx+dx*ca-dy*sa;py=cy+dx*sa+dy*ca}
    F[j*cols+i]=sample(px+ox,py+oy)+g*amp}
  const path=new Path2D(),shift=Math.sin(t*.25)*.012;
  for(let lv=.22+shift;lv<.86;lv+=.04){
    for(let j=0;j<rows-1;j++){const r0=j*cols,r1=r0+cols;for(let i=0;i<cols-1;i++){const a=F[r0+i],b=F[r0+i+1],c=F[r1+i+1],d=F[r1+i];
      const ab=a<lv,bb=b<lv,cb=c<lv,db=d<lv;if(ab===bb&&bb===cb&&cb===db)continue;
      const X=i*ST,Y=j*ST;let n=0;const q=tq;
      if(ab!==bb){q[n++]=X+ST*(lv-a)/(b-a);q[n++]=Y}if(bb!==cb){q[n++]=X+ST;q[n++]=Y+ST*(lv-b)/(c-b)}
      if(db!==cb){q[n++]=X+ST*(lv-d)/(c-d);q[n++]=Y+ST}if(ab!==db){q[n++]=X;q[n++]=Y+ST*(lv-a)/(d-a)}
      path.moveTo(q[0],q[1]);path.lineTo(q[2],q[3]);if(n===8){path.moveTo(q[4],q[5]);path.lineTo(q[6],q[7])}}}}
  x.globalCompositeOperation='source-over';x.clearRect(0,0,tW,tH);x.lineWidth=1.1;x.strokeStyle='#f5dcb4';x.stroke(path);
  const rad=Math.max(tW,tH)*(.32-.1*spot.in),g=x.createRadialGradient(cx,cy,0,cx,cy,rad);
  g.addColorStop(0,`rgba(245,214,170,${.42+.2*spot.in})`);g.addColorStop(.45,'rgba(240,215,180,.2)');g.addColorStop(1,'rgba(239,220,195,.09)');
  x.globalCompositeOperation='source-in';x.fillStyle=g;x.fillRect(0,0,tW,tH);x.globalCompositeOperation='source-over'}
const tq=new Float32Array(8);
function tLoop(now){tRaf=requestAnimationFrame(tLoop);const dt=tPrev?Math.min(.05,(now-tPrev)/1000):0;tPrev=now;tDraw(dt)}
new IntersectionObserver(es=>{cancelAnimationFrame(tRaf);tPrev=0;if(es[0].isIntersecting&&!still)tRaf=requestAnimationFrame(tLoop)}).observe(endEl);
endEl.addEventListener('pointermove',e=>{const r=tp.getBoundingClientRect(),nx=e.clientX-r.left,ny=e.clientY-r.top;
  if(spot.lx!==null&&spot.m){const vx=nx-spot.lx,vy=ny-spot.ly,rx=spot.lx-spot.x,ry=spot.ly-spot.y,d=Math.hypot(rx,ry)+40;
    spot.swT=Math.max(-2.2,Math.min(2.2,spot.swT+(rx*vy-ry*vx)/(d*d)*.9))}
  spot.lx=nx;spot.ly=ny;spot.tx=nx;spot.ty=ny;spot.m=true;if(still)tDraw(.016)});
endEl.addEventListener('pointerleave',()=>{spot.m=false;spot.lx=null});
const tro=new ResizeObserver(()=>{clearTimeout(tp._t);tp._t=setTimeout(tSize,150)});tro.observe(tp);

/* ---------- stack marquee (tools that run on brisq) ---------- */
const marks=['<circle cx="10" cy="10" r="7"/>','<path d="M3 17 10 3l7 14z"/>','<rect x="3.5" y="3.5" width="13" height="13" rx="3"/>','<path d="M10 2.5 17.5 10 10 17.5 2.5 10z"/>'];
const stack=[['Node.js','sans'],['Python','serif'],['Go','mono'],['Rust','sans'],['Docker','serif'],['Bun','mono'],['Java','sans'],['Ruby','serif'],['Elixir','mono'],['PHP','sans'],['.NET','serif'],['Terraform','mono'],['Playwright','sans'],['Cypress','serif'],['pnpm','mono'],['Gradle','sans'],['Deno','serif'],['Kotlin','mono'],['Swift on Linux','sans'],['Postgres','serif'],['Redis','mono'],['Bazel','sans'],['Nx','serif'],['Turborepo','mono']];
const fam={sans:"500 17px Inter",serif:"500 19px Newsreader,serif",mono:"500 16px 'IBM Plex Mono',monospace"};
/* Stack logos: put SVGs in logos/stack/ and list their file names here, e.g. ['nodejs','python'] */
const STACK_LOGOS=['nodejs','python','go','rust','docker','bun','java','ruby','elixir','php','dotnet','terraform','playwright','cypress','pnpm','gradle','deno','kotlin','swift','postgres','redis','bazel','nx','turborepo'];
const slug=n=>({'.NET':'dotnet','Swift on Linux':'swift'})[n]||n.toLowerCase().replace(/[^a-z0-9]/g,'');
const chip=(n,i)=>{const nm=stack.at(n)[0],sl=slug(nm);const icon=STACK_LOGOS.includes(sl)?`<img src="logos/stack/${sl}.svg" alt="" width="20" height="20" style="width:20px;height:20px;object-fit:contain">`:`<svg viewBox="0 0 20 20" fill="currentColor" opacity=".55">${marks.at((n+i)%marks.length)}</svg>`;return `<span class="lg" style="font:${fam[stack.at(n)[1]]}">${icon}${nm}</span>`};
document.getElementById('rows').innerHTML=[0,1,2].map(r=>{const seq=Array.from({length:8},(_,k)=>r*8+k);const one=seq.map(n=>chip(n,r)).join('');
  return `<div class="row${r===1?' rev':''}" style="--d:${46+r*8}s">${one}${one}${one}</div>`}).join('');
const trust=document.getElementById('trust'),pb=document.getElementById('pause');
pb.onclick=()=>{const p=trust.classList.toggle('paused');pb.textContent=p?'▶':'❚❚';pb.setAttribute('aria-label',p?'Play logos':'Pause logos')};

/* ---------- previous companies rotator ---------- */
const prev=['Claude Code','Codex','OpenCode','your own agents'],co=document.getElementById('co'),dots=[...document.querySelectorAll('#dots i')];let pi=0;
setInterval(()=>{co.classList.add('out');setTimeout(()=>{pi=(pi+1)%prev.length;co.textContent=prev[pi];dots.forEach((d,k)=>d.classList.toggle('on',k===pi));co.classList.remove('out')},400)},3200);

/* ---------- cache chips ---------- */
{const ci={Docker:'<path d="M1 9h13c-1 4-4 5-7 5S1 13 1 9Zm2-3h2v2H3zm3 0h2v2H6zm3 0h2v2H9zm-3-3h2v2H6z" fill="currentColor"/>',Go:'<path d="M2 8h5M3 6h4M1 10h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="11" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.4"/>','Actions cache':'<rect x="2" y="3" width="12" height="3" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="2" y="8" width="12" height="3" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/>','Node.js':'<path d="M8 1.5 13.5 4.7v6.6L8 14.5 2.5 11.3V4.7z" fill="none" stroke="currentColor" stroke-width="1.3"/>',Python:'<path d="M8 2c-3 0-3 1.3-3 2.5V6h3v1H4c-1.6 0-2.5 1-2.5 3s1 3 2.5 3h1v-2c0-1.3 1-2 2-2h3c1 0 2-.7 2-2V4.5C12 3 11 2 8 2Z" fill="currentColor"/>',apt:'<path d="M3 3h10v10H3z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 7h6M5 10h4" stroke="currentColor" stroke-width="1.3"/>',Rust:'<circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 1.2"/><path d="M6 6h3a1 1 0 0 1 0 2H6v3M8.5 8l1.5 3" fill="none" stroke="currentColor" stroke-width="1.2"/>',Gradle:'<path d="M2 11c1-5 6-8 11-5-2 0-3 1-3 3s-2 3-4 2" fill="none" stroke="currentColor" stroke-width="1.3"/>',Bun:'<ellipse cx="8" cy="9" rx="6" ry="4.5" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="6" cy="9" r=".8" fill="currentColor"/><circle cx="10" cy="9" r=".8" fill="currentColor"/>'};
/* Real logos for the cache chips: name -> file in logos/stack/. A chip whose file isn't in CACHE_LOGOS keeps its simple drawn icon. */
const CACHE_FILE={Docker:'docker',Go:'go','Actions cache':'github-actions','Node.js':'nodejs',Python:'python',apt:'debian',Rust:'rust',Gradle:'gradle',Bun:'bun'};
const CACHE_LOGOS=['docker','go','github-actions','nodejs','python','debian','rust','gradle','bun'];
const one=Object.keys(ci).map(k=>{const f=CACHE_FILE[k];const ic=CACHE_LOGOS.includes(f)?`<img src="logos/stack/${f}.svg" alt="" width="15" height="15">`:`<svg viewBox="0 0 16 16">${ci[k]}</svg>`;return `<span class="chip">${ic}${k}</span>`}).join('');
document.getElementById('crow').innerHTML=one+one;
const cb=document.getElementById('cp'),cw=document.getElementById('chips');cb.onclick=()=>{const p=cw.classList.toggle('paused');cb.textContent=p?'▶':'❚❚';cb.setAttribute('aria-label',p?'Play':'Pause')}}

/* ---------- agent button ---------- */
/* Official agent logos: put the SVG in logos/ and add its name here, e.g. ['claude','codex','pi','opencode'] */
const AGENT_LOGOS=['claude','codex','pi','opencode'];
function useLogos(root){(root||document).querySelectorAll('[data-logo]:not([data-ld])').forEach(el=>{if(!AGENT_LOGOS.includes(el.dataset.logo))return;el.dataset.ld=1;const im=new Image();im.alt='';im.className='lg-img';im.onload=()=>{el.prepend(im);el.classList.add('has-img')};im.src='logos/on-dark/'+el.dataset.logo+'.svg'})}
useLogos(document.getElementById('agi'));
{const ics=[...document.querySelectorAll('#agi i')];let ai=0;setInterval(()=>{ics[ai].classList.remove('on');ai=(ai+1)%ics.length;ics[ai].classList.add('on')},1500)}
const ab=document.getElementById('agent'),at=document.getElementById('agentTxt');
ab.onclick=async()=>{try{await navigator.clipboard.writeText("Move this repository's GitHub Actions jobs to brisq: change each runs-on line to `brisq`, open one pull request, and check the jobs ran.");at.textContent='Prompt copied'}catch(e){at.textContent='Copy failed'}setTimeout(()=>at.textContent='Set up with your agent',1800)};

/* ---------- price chart ---------- */
const sizes=[{v:2,ram:8,brisq:.0012,max:.0024,ns:.003,bs:.004,wb:.004,gh:.006,dp:.006},{v:4,ram:16,brisq:.0024,max:.0048,ns:.006,bs:.008,wb:.008,gh:.012,dp:.012},{v:8,ram:32,brisq:.0044,max:.0088,ns:.012,bs:.016,wb:.016,gh:.022,dp:.024},{v:16,ram:64,brisq:.0088,max:.0176,ns:.024,bs:.032,wb:.032,gh:.042,dp:.048},{v:32,ram:128,brisq:.0176,max:.0352,ns:.048,bs:.064,wb:.064,gh:.082,dp:.096}];
const prov=[['brisq','brisq','var(--green)',1],['max','brisq','var(--brick)',1],['ns','Namespace','var(--ld21)'],['bs','Blacksmith','var(--ld22)'],['wb','WarpBuild','var(--ld23)'],['gh','GitHub','var(--ld24)'],['dp','Depot','var(--ld25)']];
const pIcon={ns:'<span class="dot" style="--c:#6d6aa8;border-radius:50%"></span>',bs:'<span class="dot" style="--c:#d7e23a"></span>',wb:'<span style="color:var(--mut)">✳︎</span>',gh:'<span style="color:var(--mut)">◉</span>',dp:'<span style="color:var(--mut)">☰</span>'};
document.getElementById('names').innerHTML=prov.map(p=>p[3]?`<div class="me">${p[0]==='max'?'<span class="fn">brisq <span class="badge">⚡ MAX</span></span><span class="sn">max</span>':'brisq'}</div>`:`<div>${pIcon[p[0]]}<span class="fn">${p[1]}</span><span class="sn">${p[1].slice(0,4)}</span></div>`).join('');
const fmt=n=>'$'+(+n.toFixed(4)).toString().replace(/^0/,'0');
let cur=0,seenChart=false,hov=-1;
function chart(){const s=sizes[cur],top=Math.max(...prov.map(p=>s[p[0]])),step=top/3;
  document.getElementById('spec').textContent=`${s.v} vCPU · ${s.ram} GB`;
  document.getElementById('grid').innerHTML=[0,1,2,3].map(k=>`<div style="bottom:${k/3*100}%"><span>${fmt(step*k)}</span></div>`).join('');
  const bs=document.getElementById('bars');
  if(!bs.children.length)bs.innerHTML=prov.map(p=>`<div class="bar${p[3]?' me':''}" style="--c:${p[2]};height:0%"><span></span></div>`).join('');
  [...bs.children].forEach((b,k)=>{const p=prov[k];b.style.height=seenChart?s[p[0]]/top*100+'%':'0%';b.style.transitionDelay=seenChart?k*60+'ms':'0ms';b.querySelector('span').textContent=fmt(s[p[0]])});
  setTimeout(bracket,seenChart?650:0);
  document.getElementById('hb').innerHTML=prov.map(p=>{const nm=p[3]?(p[0]==='max'?'brisq Max':'brisq'):p[1];return `<span class="${p[3]?'me':''}">${nm}</span><span class="tk"><i style="--c:${p[2]};width:${seenChart?s[p[0]]/top*100:0}%"></i></span><span class="v ${p[3]?'me':''}" style="--c:${p[2]}">${fmt(s[p[0]])}</span>`}).join('');
  document.querySelectorAll('#tabs button').forEach((b,k)=>b.setAttribute('aria-pressed',k===cur))}
const tabs=document.getElementById('tabs');tabs.innerHTML=sizes.map(s=>`<button>${s.v}</button>`).join('');
[...tabs.children].forEach((b,k)=>b.onclick=()=>{cur=k;chart()});chart();
function bracket(){const svg=document.getElementById('brk'),bs=[...document.getElementById('bars').children];bs.forEach((b,k)=>b.classList.toggle('hv',k===hov));
  if(hov<2||!seenChart){svg.innerHTML='';return}
  const pr=document.getElementById('plot').getBoundingClientRect(),a=bs[0].getBoundingClientRect(),b=bs[hov].getBoundingClientRect();
  const x1=a.left+a.width/2-pr.left,x2=b.left+b.width/2-pr.left,y1=a.top-pr.top-26,y2=b.top-pr.top-24,yt=Math.min(y1,y2)-16;
  const s=sizes[cur],pc=Math.round((1-s.brisq/s[prov[hov][0]])*100),lab=`${pc}% cheaper`,mx=(x1+x2)/2,w=lab.length*6.8+14;
  svg.innerHTML=`<g><path d="M${x1},${y1}V${yt}H${x2}V${y2}"/><rect x="${mx-w/2}" y="${yt-10}" width="${w}" height="20" rx="10"/><text x="${mx}" y="${yt+4}" text-anchor="middle">${lab}</text></g>`}
{const bs=document.getElementById('bars');bs.addEventListener('mousemove',e=>{const r=bs.getBoundingClientRect(),k=Math.floor((e.clientX-r.left)/r.width*7);if(k!==hov){hov=k;bracket()}});
 bs.addEventListener('mouseleave',()=>{hov=-1;bracket()});addEventListener('resize',bracket)}
document.getElementById('sizes').innerHTML=sizes.map((s,k)=>`<tr><td>${k?`brisq-${s.v}vcpu`:'brisq'}</td><td>${s.v}</td><td>${s.ram} GB</td><td>${fmt(s.brisq)}</td></tr>`).join('');

/* ---------- per-second billing sim ---------- */
const sim=[['By the second'],['brisq',.0012,'s','var(--green)',1],['Depot',.004,'s','var(--ld26)'],['By the minute'],['GitHub',.006,'m','var(--ld27)'],['Blacksmith',.004,'m','var(--ld28)'],['WarpBuild',.004,'m','var(--ld29)'],['Namespace',.003,'m','var(--ld30)']];
const sl=document.getElementById('sl'),mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`,usd=n=>'$'+Math.round(n).toLocaleString('en-US');
function runSim(){const t=+sl.value,pct=t/60*100;document.getElementById('tv').textContent=mmss(t);
  const ex=[];
  document.getElementById('simrows').innerHTML=sim.map(r=>{if(r.length===1)return`<div class="grp">${r[0]}</div>`;
    const billed=r[2]==='s'?t:Math.ceil(t/60)*60,e=1e6*(billed-t)/60*r[1];if(r[2]==='m')ex.push(e);
    return `<div class="srow"><span class="nm ${r[4]?'me':''}">${r[4]?'':`<span class="dot" style="--c:${r[3]}"></span>`}${r[0]}</span><div class="track"><span class="u" style="--c:${r[3]};width:${pct}%"></span>${billed>t?`<span class="x" style="left:${pct}%;right:0"></span>`:''}</div><span class="t ${billed>t?'ex':''}">${mmss(billed)}</span><span class="c ${e?'ex':''}" style="${r[4]?'font-weight:600;color:var(--green)':''}">${usd(e)}</span></div>`}).join('');
  document.getElementById('saves').textContent=t===60?'Same price at a full minute':`Saves ${usd(Math.min(...ex))} to ${usd(Math.max(...ex))}`;
  document.getElementById('sfoot').textContent=`A million jobs ending at ${mmss(t)} · 2 vCPU · each provider’s list price`}
sl.oninput=runSim;runSim();

/* ---------- scroll reveal ---------- */
document.querySelectorAll('main h2:not(.trust h2),.end h2').forEach(h=>{const parts=h.innerHTML.split(/<br\s*\/?>/i);h.innerHTML=parts.map((t,i)=>`<span class="rl" style="--d:${i*.14}s">${t}</span>`).join('');h.classList.add('rh')});
document.querySelectorAll('.trust h2,.hero p,.cta,.diff,.pain p,.prev,.zc,.chips,.ph .side,.pills,.plan,.chart,.note,.sim,.q,.end p,.end .btn').forEach((el,i)=>{el.classList.add('rb');const sib=el.parentNode?[...el.parentNode.children].filter(c=>c.classList.contains('rb')):[];el.style.setProperty('--d',(sib.indexOf(el)*.1+.15)+'s')});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);if(e.target.classList.contains('chart')&&!seenChart){seenChart=true;setTimeout(chart,350)}}}),{threshold:0,rootMargin:'0px 0px -8% 0px'});
document.querySelectorAll('.rh,.rb').forEach(el=>io.observe(el));
setTimeout(()=>document.querySelectorAll('.rh,.rb').forEach(el=>{const r=el.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)el.classList.add('in')}),1200);
}

// Footer contract-address copy button
(() => {
  const b = document.getElementById('fcopy'); if (!b) return;
  b.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(b.dataset.ca); ok = true; } catch {
      const ta = Object.assign(document.createElement('textarea'), { value: b.dataset.ca });
      ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch {} ta.remove();
    }
    b.textContent = ok ? 'Copied' : 'Select and copy'; b.classList.toggle('ok', ok);
    setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('ok'); }, 1800);
  });
})();
