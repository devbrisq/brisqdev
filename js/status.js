{
const $=id=>document.getElementById(id);
const parts=['Receiving jobs','Starting jobs','Completing jobs','Dashboard & API'];
let hours=168,compare=false,utc=true,filter='';
const now=new Date();now.setMinutes(0,0,0);
const fmtT=d=>utc?`${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')}`:`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
const wd=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],mo=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtD=d=>{const day=utc?d.getUTCDay():d.getDay(),dt=utc?d.getUTCDate():d.getDate();return `${wd[day]} ${dt}`};
const dur=s=>s<60?`${Math.round(s)} s`:s<3600?`${(s/60).toFixed(s<600?1:0)} min`:`${(s/3600).toFixed(1)} h`;
const tip=$('tip');
function showTip(e,t){tip.textContent=t;tip.style.opacity=1;const x=Math.min(e.clientX+12,innerWidth-tip.offsetWidth-8);tip.style.left=x+'px';tip.style.top=(e.clientY+14)+'px'}
document.addEventListener('mousemove',e=>{const c=e.target.closest('[data-tip]');if(c)showTip(e,c.dataset.tip);else if(!e.target.closest('#fig'))tip.style.opacity=0});

function data(){const r=BRISQ.rng(hours*13+7);
  const cells=parts.map((p,k)=>Array.from({length:hours},(_,i)=>{const v=r();return k===1&&v<.004?'d':k===2&&v<.0015?'d':'u'}));
  const med=[],p95=[],prevA=[],prevB=[];let m=11,q=34;
  for(let i=0;i<hours;i++){m=Math.max(7,Math.min(22,m+(r()-.5)*2.2));q=Math.max(m*2.2,Math.min(90,q+(r()-.5)*8));let qq=q;if(r()<.025)qq=120+r()*900;
    med.push(m);p95.push(qq);prevA.push(m*(.85+r()*.3));prevB.push(q*(.9+r()*.5))}
  return{cells,med,p95,prevA,prevB}}
let D=data();
const pct=a=>{const up=a.filter(c=>c==='u').length;return up===a.length?'100%':(up/a.length*100).toFixed(2)+'%'};
function axisLabels(n){const out=[];for(let i=0;i<=6;i++){const d=new Date(now-(n-n*i/6)*36e5);out.push(i===6?'now':i===0?`${fmtD(d)} ${fmtT(d)}`:n<=24?fmtT(d):fmtD(d))}return out}
const show=name=>!filter||name.toLowerCase().includes(filter);

function hour(){const r=BRISQ.rng(99),min=new Date().getMinutes();
  $('hour').innerHTML=(innerWidth<800?`<span></span><span class="hd">Uptime</span><span></span>`:`<span></span><span class="hd">Uptime</span><span></span><span></span><span></span>`)+parts.filter(show).map(p=>`<span>${p}</span><span class="n">100%</span><div class="row" style="grid-column:4/6">${Array.from({length:60},(_,i)=>{const t=new Date(Date.now()-(59-i)*6e4);return `<i class="${i>=60-2&&r()<.5?'nd':''}" data-tip="${p} · ${fmtT(t)} · up"></i>`}).join('')}</div>`).join('')+`<div class="ax" style="grid-column:4/6"><span>−60 min</span><span>−45</span><span>−30</span><span>−15</span><span>now</span></div>`}
function uptime(){const step=hours/(hours>168?720/180:1);const narrow=innerWidth<800;const per=(hours>168?4:1)*(narrow&&hours>24?4:1);
  $('cellTxt').textContent=`a cell each ${per} h`;$('cmpTxt').textContent=compare?'vs the period before':'no comparison';
  $('up').innerHTML=`<span></span><span class="hd on">On time</span><span class="hd">Uptime</span><span></span><span class="hd chg"></span>`+parts.map((p,k)=>{if(!show(p))return'';const a=D.cells[k];const cells=[];for(let i=0;i<a.length;i+=per){const sl=a.slice(i,i+per),bad=sl.includes('d');const t=new Date(now-(a.length-i)*36e5);cells.push(`<i class="${bad?'d':''}" data-tip="${p} · ${fmtD(t)} ${fmtT(t)} · ${bad?'degraded':'up'}"></i>`)}
    const u=pct(a),chg=!compare?'':u==='100%'?'no change':'▲ 0.30 pts';
    return `<span>${p}</span><span class="n on">${k===1?u:''}</span><span class="n">${u}</span><div class="row">${cells.join('')}</div><span class="ch2">${chg}</span>`}).join('')+`<div class="ax">${axisLabels(hours).map(s=>`<span>${s}</span>`).join('')}</div>`;
  const lbl=hours===24?'24 hours':hours===168?'7 days':'30 days';
  $('upFoot').innerHTML=`<b>${lbl}</b> · `+parts.map((p,k)=>`${p} <span class="m">${pct(D.cells[k])}</span>`).join(' · ');
  const allUp=D.cells.flat(),u=(allUp.filter(c=>c==='u').length/allUp.length*100).toFixed(2);
  const sorted=[...D.p95].sort((a,b)=>a-b),medAll=[...D.med].sort((a,b)=>a-b)[hours>>1];
  $('strip').innerHTML=`<span class="m">${hours===24?'24 h':hours===168?'7 d':'30 d'}</span><span>Uptime<b>${u}%</b></span><span>On time<b>${pct(D.cells[1])}</b></span><span>Median<b>${Math.round(medAll)} s</b></span><span>95% within<b>${Math.round(sorted[hours>>1])} s</b></span><span>Within 2 min<b>98%</b></span>`;
  $('vMed').textContent=Math.round(medAll)+' s';$('vP95').textContent=Math.round(sorted[hours>>1])+' s'}

const svg=$('svg');
function chart(){const W=svg.clientWidth,H=svg.clientHeight;if(!W)return;const L=4,R=W<520?36:56,T=8,B=24,n=D.med.length;
  const ticks=[3,5,10,30,60,120,300,600,1800],lo=Math.log(3),hi=Math.log(1800);
  const X=i=>L+(W-L-R)*i/(n-1),Y=v=>T+(H-T-B)*(1-(Math.log(Math.max(3,Math.min(1800,v)))-lo)/(hi-lo));
  const line=a=>a.map((v,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const band=compare?`<path d="${line(D.prevB)}L${X(n-1)},${Y(D.prevA[n-1])}${D.prevA.map((v,i)=>`L${X(n-1-i).toFixed(1)},${Y(D.prevA[n-1-i]).toFixed(1)}`).join('')}Z" fill="currentColor" opacity=".09"/>`:'';
  const tk=ticks.filter((t,i)=>W>=520||i%2===0).map(t=>`<line x1="${L}" x2="${W-R}" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)" ${t===120?'':'stroke-dasharray="2 4"'}/><text x="${W-R+6}" y="${Y(t)+4}" font-size="11" fill="var(--mut)" font-family="IBM Plex Mono">${t<60?t+' s':t/60+' min'}</text>`).join('');
  const ax=axisLabels(n).map((s,i)=>W<520&&i!==0&&i!==6?'':`<text x="${L+(W-L-R)*i/6}" y="${H-4}" font-size="11" fill="var(--mut)" font-family="IBM Plex Mono" text-anchor="${i===0?'start':i===6?'end':'middle'}">${s}</text>`).join('');
  svg.innerHTML=`${tk}${band}<path d="${line(D.p95)}" fill="none" stroke="var(--vio)" stroke-width="1.6"/><path d="${line(D.med)}" fill="none" stroke="var(--blue)" stroke-width="1.6"/>${ax}<line id="cx" y1="${T}" y2="${H-B}" stroke="var(--ink)" opacity="0"/><circle id="c1" r="4" fill="var(--blue)" opacity="0"/><circle id="c2" r="4" fill="var(--vio)" opacity="0"/>`;
  svg.onmousemove=e=>{const b=svg.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.round((e.clientX-b.left-L)/(W-L-R)*(n-1))));const x=X(i);
    const cx=$('cx');cx.setAttribute('x1',x);cx.setAttribute('x2',x);cx.setAttribute('opacity',.4);
    $('c1').setAttribute('cx',x);$('c1').setAttribute('cy',Y(D.med[i]));$('c1').setAttribute('opacity',1);$('c2').setAttribute('cx',x);$('c2').setAttribute('cy',Y(D.p95[i]));$('c2').setAttribute('opacity',1);
    const t=new Date(now-(n-1-i)*36e5);showTip(e,`${fmtD(t)} ${fmtT(t)}\nmedian ${dur(D.med[i])} · 95% ${dur(D.p95[i])}`);tip.style.whiteSpace='pre'};
  svg.onmouseleave=()=>{tip.style.opacity=0;['cx','c1','c2'].forEach(id=>$(id).setAttribute('opacity',0))}}
const ro=new ResizeObserver(chart);ro.observe($('fig'));

function within(){const w=[['within 10 s',38,'var(--up)'],['within 30 s',56,'color-mix(in srgb,var(--up) 70%,var(--paper))'],['within 1 min',96,'color-mix(in srgb,var(--up) 45%,var(--paper))'],['within 2 min',98,'color-mix(in srgb,var(--up) 25%,var(--paper))'],['later',100,'var(--paper2)']];
  let prev=0;$('stk').innerHTML=w.map(x=>{const s=`<span style="width:${x[1]-prev}%;background:${x[2]}" data-tip="${x[0]} · ${x[1]-prev}%"></span>`;prev=x[1];return s}).join('');
  $('wl').innerHTML=w.map(x=>`<i style="background:${x[2]}"></i><span>${x[0]}</span><b>${x[0]==='later'?'2%':x[1]+'%'}</b>`).join('')}
function sizes(){const lo=Math.log(5),hi=Math.log(300),P=v=>((Math.log(v)-lo)/(hi-lo)*100).toFixed(1)+'%';
  const g=[['Every runner',[['every size',12,40,98]]],['brisq',[['every size',11,34,99],['2 vCPU',10,30,99],['4 vCPU',11,33,99],['8 vCPU',13,41,98]]],['brisq Max',[['every size',16,140,97]]]];
  $('sz').innerHTML=g.map(([n,rows])=>show(n)||rows.some(r=>show(r[0]))?`<span class="g">● ${n}</span>`+rows.map(r=>`<span>${r[0]}</span><div class="tr" data-tip="${n} ${r[0]} · median ${r[1]} s · 95% ${r[2]} s"><span class="rg" style="left:${P(r[1])};right:calc(100% - ${P(r[2])})"></span><span class="md" style="left:${P(r[1])}"></span><span class="p9" style="left:${P(r[2])}"></span></div><span class="ok">${r[3]}%</span>`).join(''):'').join('')+`<span></span><div class="szx"><span>5 s</span><span>10 s</span><span>30 s</span><span>1 min</span><span>2 min</span><span>5 min</span></div>`}
function dis(){const r=[[2,'19:29',['GitHub','Actions','monitoring'],'Slow job pickup (sample)',null],[30,'01:08',['GitHub','Actions'],'Cache restores slower than usual (sample)',89],[98,'14:26',['GitHub','Actions','Webhooks','Pull Requests'],'Delayed webhook deliveries (sample)',44],[140,'09:12',['brisq','Starting jobs'],'Slow starts on 8 vCPU in one region (sample)',22]].filter(d=>d[0]<hours);
  document.querySelectorAll('.tzl').forEach(e=>e.textContent=utc?'UTC':'local');
  $('dtab').innerHTML=r.filter(d=>show(d[3])||d[2].some(t=>show(t))).map(d=>{const t=new Date(now-d[0]*36e5);return `<tr><td class="m">${d[0]<24?fmtT(t):fmtD(t)+' '+fmtT(t)}</td><td>${d[2].map(x=>`<span class="tg">${x}</span>`).join('')}<div style="margin-top:4px">“${d[3]}”</div></td><td class="n">${d[4]?`${d[4]} min`:'<span class="open">open</span>'}</td></tr>`}).join('')||'<tr><td colspan="3" style="color:var(--mut)">No disruptions match.</td></tr>'}
function all(){const lbl=hours===24?'24 h':hours===168?'7 d':'30 d';['rl1','rl2','rl3','rl4','rl5'].forEach(id=>$(id).textContent=lbl);
  const long=hours===24?'24 hours':hours===168?'7 days':'30 days';$('rangeTxt').innerHTML=`<b>The last ${long}</b> · uptime and time to start against the ${long} before`;
  $('prevLeg').style.opacity=compare?1:.4;
  hour();uptime();chart();within();sizes();dis()}
$('range').onchange=e=>{hours=+e.target.value;D=data();all()};
$('cmp').onclick=()=>{compare=!compare;$('cmp').setAttribute('aria-pressed',compare);all()};
$('flt').oninput=e=>{filter=e.target.value.trim().toLowerCase();all()};
addEventListener('keydown',e=>{if(e.key==='/'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();$('flt').focus()}if(e.key==='Escape')document.querySelectorAll('.card.big').forEach(c=>{c.classList.remove('big');chart()})});
$('tzUtc').onclick=()=>{utc=true;$('tzUtc').setAttribute('aria-pressed',true);$('tzLoc').setAttribute('aria-pressed',false);all()};
$('tzLoc').onclick=()=>{utc=false;$('tzUtc').setAttribute('aria-pressed',false);$('tzLoc').setAttribute('aria-pressed',true);all()};

document.addEventListener('click',e=>{const b=e.target.closest('[data-big]');if(b){const c=b.closest('[data-card]');c.classList.toggle('big');b.textContent=c.classList.contains('big')?'✕':'⤢';chart()}});
let rw=innerWidth;addEventListener('resize',()=>{if((rw<800)!==(innerWidth<800)){rw=innerWidth;all()}});let t0=Date.now();setInterval(()=>{const s=Math.round((Date.now()-t0)/1000);$('upd').textContent=`· Updated ${s}s ago`;if(s>=30){t0=Date.now();hour()}},1000);
all();BRISQ.watchPaint();
}

/* Live status from /api/status (a Vercel Function on this site). Charts below stay sample data until runners launch. */
(async()=>{try{const c=new AbortController();setTimeout(()=>c.abort(),4000);
    const r=await fetch('/api/status',{signal:c.signal,headers:{Accept:'application/json'}});if(!r.ok)return;const d=await r.json();
    const box=document.getElementById('preview'),txt=document.getElementById('previewTxt'),pill=document.getElementById('pillTxt');
    const at=new Date(d.at).toISOString().slice(11,19)+' UTC';
    if(d.runners==='live'&&d.runner){const x=d.runner;box.classList.add('is-live');
      txt.innerHTML=`<b>Live</b> · ${x.hostsOnline} runner host${x.hostsOnline===1?'':'s'} online (${x.vcpuOnline} vCPU) · ${x.running} running · ${x.queued} queued · checked ${at}. Charts below are still sample data.`;
      pill.textContent=x.ok?'All systems running':'Runners offline';return}
    box.classList.add('is-live');
    txt.innerHTML=`<b>Live</b> · website ${d.site} · API ${d.api}${d.store==='up'?' · waitlist database up':''} · runners: private beta, not public yet · checked ${at}. Charts below are sample data until runners launch.`;
    pill.textContent='Website & API up';
  }catch(_){}})();
