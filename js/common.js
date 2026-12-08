/* shared: theme switch, noise, procedural impressionist painter */
(function(){
const root=document.documentElement;
function setTheme(t){if(t==='auto')root.removeAttribute('data-theme');else root.dataset.theme=t;document.querySelectorAll('.seg button[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));try{localStorage.setItem('brisq-theme',t)}catch(e){}}
setTheme('light');
document.addEventListener('click',e=>{const b=e.target.closest('.seg button[data-t]');if(b)setTheme(b.dataset.t)});

function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function h(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return (h(xi,yi)*(1-u)+h(xi+1,yi)*u)*(1-v)+(h(xi,yi+1)*(1-u)+h(xi+1,yi+1)*u)*v}
function fbm(x,y){return vn(x,y)*.55+vn(x*2.1,y*2.1)*.28+vn(x*4.3,y*4.3)*.17}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*Math.max(0,Math.min(1,t)));
const S={
 cliff(u,v){const n=fbm(u*6,v*6),edge=.5+.5*Math.pow(1-v,1.5)+(n-.5)*.08;
  if(u>edge){let c=mix([92,132,66],[168,170,92],fbm(u*9+3,v*9));
   if(v>.55&&fbm(u*14,v*14+7)>.62)c=mix(c,[214,150,176],.8);
   if(v<.45&&u>.85)c=mix(c,[110,96,104],.5);
   return[...c,-Math.PI/2+(n-.5)*1.4]}
  const hz=.47+(vn(u*3,1)-.5)*.02;
  if(v<hz){let c=mix([146,172,206],[238,234,228],fbm(u*4,v*7)*1.3-.1);return[...c,(n-.5)*.5]}
  return[...mix([182,192,198],[150,168,182],(v-hz)*2+(n-.5)*.4),(n-.5)*.2]},
 coast(u,v){const n=fbm(u*6,v*6);
  if(u>.78-.25*v+(n-.5)*.1&&v<.75){let c=mix([150,140,120],[96,120,70],fbm(u*8,v*8));return[...c,-1.2+(n-.5)]}
  if(v<.42){return[...mix([160,186,206],[240,236,228],fbm(u*4,v*6)*1.3-.1),(n-.5)*.4]}
  if(v<.6)return[...mix([150,178,190],[200,206,204],n),(n-.5)*.2];
  let c=mix([120,150,80],[190,180,110],fbm(u*7,v*7));if(fbm(u*13,v*13)>.63)c=mix(c,[220,160,170],.7);return[...c,-1.4+(n-.5)]},
 stacks(u,v){const n=fbm(u*6,v*6);
  const st=[[.74,.38,.21],[.2,.62,.13]];
  for(const[cx,top,hw]of st){if(v>top){const w=hw*Math.sqrt(Math.min(1,(v-top)/(1-top)))*1.15+.01;if(Math.abs(u-cx)<w){
    const lit=(cx-u)/w;let c=mix([150,92,122],[204,112,92],lit*.6+.5);if(v-top<.08)c=mix(c,[222,170,150],.5);
    c=mix(c,[120,110,160],(1-lit)*.25*(n));return[...c,.6+(n-.5)]}}}
  if(v<.3)return[...mix([222,206,214],[236,214,196],fbm(u*3,v*5)),(n-.5)*.3];
  if(v<.5)return[...mix([164,142,166],[128,146,118],fbm(u*7,v*7)),(n-.5)*.6];
  if(v<.62)return[...mix([82,104,86],[118,128,150],fbm(u*10,v*10)),(n-.5)*1.5];
  return[...mix(mix([140,152,92],[196,164,112],fbm(u*5,v*5)),[206,150,150],fbm(u*12+5,v*12)-.35),(n-.5)*.4]},
 garden(u,v){const n=fbm(u*5,v*5);let c=mix([110,140,96],[200,190,150],fbm(u*6,v*6));
  if(fbm(u*12+2,v*12)>.6)c=mix(c,[210,140,160],.6);if(v<.25)c=mix(c,[215,220,215],.6);return[...c,-1.4+(n-.5)*1.6]},
 mist(u,v){const n=fbm(u*5,v*5);let c=mix([228,230,220],[104,138,90],(u-.45)*1.8+(n-.5)*.9);
  if(v>.7)c=mix(c,[224,224,214],.5);return[...c,-Math.PI/2+(n-.5)*1.6]},
 rose(u,v){const n=fbm(u*5,v*5);let c=mix([238,214,204],[232,150,118],(u-.4)*1.4+(.5-v)*.6+(n-.5)*.6);
  if(u>.6&&v>.45)c=mix(c,[176,140,170],.5);return[...c,(n-.5)*1.4]}
};
function paint(cv){const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;const dpr=Math.min(devicePixelRatio||1,2);
  cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const f=S[cv.dataset.scene]||S.cliff,r=rng(W*7+H),gw=60,gh=Math.round(60*H/W)+1,o=document.createElement('canvas');o.width=gw;o.height=gh;
  const ox=o.getContext('2d'),id=ox.createImageData(gw,gh);
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const c=f(i/gw,j/gh),k=(j*gw+i)*4;id.data[k]=c[0];id.data[k+1]=c[1];id.data[k+2]=c[2];id.data[k+3]=255}
  ox.putImageData(id,0,0);x.imageSmoothingQuality='high';x.drawImage(o,0,0,W,H);
  const N=Math.min(16000,W*H/70);x.lineCap='round';
  for(let s=0;s<N;s++){const px=r()*W,py=r()*H,c=f(px/W,py/H),j=(r()-.5)*34,a=c[3]+(r()-.5)*.5,L=5+r()*13;
    x.strokeStyle=`rgba(${c[0]+j|0},${c[1]+j*.9|0},${c[2]+j*.8|0},${.35+r()*.4})`;x.lineWidth=1.5+r()*3.5;
    x.beginPath();x.moveTo(px-Math.cos(a)*L/2,py-Math.sin(a)*L/2);x.quadraticCurveTo(px+(r()-.5)*4,py+(r()-.5)*4,px+Math.cos(a)*L/2,py+Math.sin(a)*L/2);x.stroke()}}
const seen=new WeakMap();
const paintRO=new ResizeObserver(es=>es.forEach(e=>{const w=Math.round(e.contentRect.width)+'x'+Math.round(e.contentRect.height);if(seen.get(e.target)===w)return;seen.set(e.target,w);clearTimeout(e.target._t);e.target._t=setTimeout(()=>paint(e.target),120)}));
function watchPaint(scope){(scope||document).querySelectorAll('canvas.paint').forEach(c=>paintRO.observe(c))}
window.BRISQ={rng,fbm,watchPaint,setTheme};
})();
