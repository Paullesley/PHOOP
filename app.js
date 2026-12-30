'use strict';
const el=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=x=>Number.isFinite(x)?x.toLocaleString('en-US',{maximumFractionDigits:1}):'—';
const duration=m=>Number.isFinite(m)?(m>=60?Math.floor(m/60)+'h ':'')+Math.round(m%60)+'m':'—';
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const shortDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const spacing=s=>s==null?'—':s<60?num(s)+' s':s<3600?num(s/60)+' min':num(s/3600)+' h';
const metrics={
 [RHR]:['Resting HR','bpm','#ff939d','M12 21 3.5 12.4c-6-7 3.2-13.2 8.5-6.7 5.3-6.5 14.5-.3 8.5 6.7Z'],
 [NIGHT]:['Nightly HRV','ms','#80efd0','M2 12h4l3-9 5 18 3-9h5'],
 [BREATH]:['Breathing','/min','#8abffa','M12 3v9m0-3-5 6m5-6 5 6M8 8C5 7 2 14 2 19q0 3 7 0V13m7-5c3-1 6 6 6 11q0 3-7 0V13'],
 [TEMP]:['Skin temp','°C','#f3bb77','M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0zm3-6v10'],
 oxygen:['Blood oxygen','%','#8abffa','M12 2Q5 11 5 15a7 7 0 1 0 14 0Q19 11 12 2Z'],
 minutes:['Time asleep','min','#b6a3ff','M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z'],
 steps:['Steps','','#94dbfc','M8 4v8H4V4a2 2 0 0 1 4 0m0 11H4v2h4zm8-5v8h4v-8a2 2 0 0 0-4 0zm0 11h4v1h-4z']
};
const stages={DEEP:['Deep','#9679ff'],LIGHT:['Light','#7eb5ff'],REM:['REM','#66e2c0'],AWAKE:['Awake','#ffaf7d'],ASLEEP:['Asleep','#a5bfff'],RESTLESS:['Restless','#85ecd0'],BRIEF:['Brief awakenings','#82dfd2']};
const signals={[HR]:['Heart rate','bpm','#ff939d'],[HRV]:['HRV','ms','#80efd0'],[OX]:['SpO₂','%','#8abffa']};
let data,rows,pos,tab='Home',signal=HR,fullDay=false;
function heading(id){
 const [name,,,path]=metrics[id];
 return '<div class="metric-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'+name+'</div>';
}
// Keep brief awakenings independent: Google can report them inside another stage.
function nightSegments(s,segments){
 const result=[];
 for(const [key,a,b] of [...segments].sort((x,y)=>x[1]-y[1])){
  if(!Object.hasOwn(stages,key)||!Number.isFinite(a)||!Number.isFinite(b))continue;
  const last=result.at(-1),start=Math.max(s.start,a,last?.[2]??s.start),end=Math.min(s.t,b);
  if(!(start<end))continue;
  if(last?.[0]===key&&last[2]===start)last[2]=end;
  else result.push([key,start,end]);
 }
 return result;
}
function sleepCard(s){
 const span=s.t-s.start;
 if(!(span>0))return '<section class="card">Sleep timing unavailable</section>';
 const parts=nightSegments(s,s.stages),brief=nightSegments(s,s.brief||[]);
 const keys=['AWAKE'];
 if(parts.some(([k])=>['REM','LIGHT','DEEP'].includes(k)))keys.push('REM','LIGHT','DEEP');
 if(parts.some(([k])=>k==='ASLEEP'))keys.push('ASLEEP');
 if(parts.some(([k])=>k==='RESTLESS'))keys.push('RESTLESS');
 if(brief.length)keys.push('BRIEF');
 const pct=t=>100*(t-s.start)/span;
 const tracks=keys.map((key,i)=>{
  const [label,color]=stages[key],list=key==='BRIEF'?brief:parts;
  const blocks=list.filter(([k])=>k===key);
  const mins=blocks.reduce((sum,[,a,b])=>sum+(b-a)/minute,0);
  const bars=list.map(([type,a,b],index)=>{
   if(type!==key)return '';
   const next=list[index+1];
   const step=next?.[1]===b?keys.indexOf(next[0])-i:0;
   const bridge=step?'<i style="top:'+Math.min(0,step*54)+'px;height:'+Math.abs(step*54)+'px"></i>':'';
   return '<b style="left:'+pct(a)+'%;width:'+(pct(b)-pct(a))+'%">'+bridge+'</b>';
  }).join('');
  return '<div class="nightRow" style="--stage:'+color+'"><span>'+label+'</span><strong>'+
   (mins>0&&mins<0.5?'&lt;1m':duration(mins?Math.round(mins):null))+'</strong>'+
   (mins&&key!=='BRIEF'?'<small>'+num(100*mins*minute/span)+'%</small>':'')+
   '<div aria-hidden="true">'+bars+'</div></div>';
 }).join('');
 const axis=[s.start,s.start+span/2,s.t].map(t=>'<span>'+clock(t)+'</span>').join('');
 const efficiency=Number.isFinite(s.v)&&s.v>=0&&s.v*minute<=span?Math.round(100*s.v*minute/span)+'%':'—';
 return '<section class="card nightChart"><h2>Sleep stages</h2>'+
 (parts.length||brief.length?tracks+'<div class="axis">'+axis+'</div>':'<p>Stage breakdown unavailable.</p>')+
 (brief.length?'<p>Brief awakenings can overlap other stages. They’re shown separately.</p>':'')+
 '<div class="pair"><span>Sleep period</span><strong>'+duration(Math.round(span/minute))+'</strong></div>'+
 '<div class="pair"><span>Time asleep as % of period</span><strong>'+efficiency+'</strong></div>'+
 (Number.isFinite(s.latency)&&s.latency>=0?'<div class="pair"><span>Time to fall asleep</span><strong>'+duration(s.latency)+'</strong></div>':'')+'</section>';
}
function plotCard(row){
 const s=fullDay?null:row.sleep, [name,unit,color]=signals[signal];
 let markup='<section class="card chart"><div class="flex"><h2>'+(s?'Overnight':'Daytime')+' signals</h2><div class="seg">'+Object.entries(signals).map(([id,[label]])=>'<button data-signal="'+id+'" class="'+(signal===id?'active':'')+'">'+label+'</button>').join('')+'</div></div>';
 if(row.sleep)markup+='<button class="switch" data-range="toggle">'+(fullDay?'View sleep only':'View full day')+' ↗</button>';
 const start=s?.start??Date.parse(row.d+'T00:00:00'),end=s?.t??(Date.parse(row.d+'T23:59:59')+1000);
 const pts=(data.streams[signal]?.pts||[]).filter(p=>p.t>=start&&p.t<end&&Number.isFinite(p.v));
 if(!pts.length)return markup+'<div class="empty">No '+name+' readings in this interval</div></section>';
 const values=pts.map(p=>p.v),avg=values.reduce((a,b)=>a+b,0)/pts.length;
 const low=values.reduce((a,b)=>Math.min(a,b)),high=values.reduce((a,b)=>Math.max(a,b)), step=Math.max(1,Math.ceil((high-low+1)/4)),floor=Math.floor((low+high-4*step)/2);
 const x=t=>(t-start)/(end-start)*1000,y=v=>180-(v-floor)/step*45;
 const gap=stats(pts).median,limit=1.6*(signal===HRV?300:signal===OX?60:Math.min(60,gap||2))*1000;
 // Use per-pixel time bins for dense traces. Tooltips always use the actual observations.
 const pieces=[];let bin=-1,bucket=[];
 function flush(){
   if(!bucket.length)return;
   const t=bucket[0].t, v=bucket.reduce((n,p)=>n+p.v,0)/bucket.length;
   pieces.at(-1).push([x(t),y(v)]);bucket=[];
 }
 pts.forEach((p,i)=>{
    const b=Math.floor(x(p.t));
    if(!i||p.t-pts[i-1].t>limit){flush();pieces.push([]);}
    if(b!==bin)flush();
    bin=b;bucket.push(p);
 });
 flush();
 let svg='<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".23"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>';
 let labels='';
 for(let j=0;j<=4;j++){
   svg+='<path d="M0 '+(j*45)+'h1000" stroke="#293239" stroke-dasharray="5 6"/>';
   labels+='<span class="y" style="top:'+j*25+'%">'+(floor+(4-j)*step)+'</span>';
 }
 for(const part of pieces){
   if(part.length===1){svg+='<circle cx="'+part[0][0]+'" cy="'+part[0][1]+'" r="3" fill="'+color+'"/>';continue;}
   const line='M'+part.join(' L');
   svg+='<path d="'+line+' V180 H'+part[0][0]+' Z" fill="url(#fill)"/><path d="'+line+'" stroke="'+color+'" fill="none" stroke-width="1.9" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
 }
 const strip=(s?.stages||[]).map(([k,a,b])=>'<span style="background:'+(stages[k]?.[1]||'#525966')+';left:'+x(a)/10+'%;width:'+(x(b)-x(a))/10+'%"></span>').join('');
 const times=Array.from({length:5},(_,i)=>'<span>'+clock(start+i*(end-start)/4)+'</span>').join('');
 setTimeout(()=>{
   const plot=el('trace'),tip=el('tip');
   if(!plot||plot.dataset.signal!==signal)return;
   const inspect=e=>{
     const r=plot.getBoundingClientRect(), target=start+(end-start)*(e.clientX-r.left)/r.width;
     let l=0,h=pts.length-1;
     while(l<h){const m=(l+h)>>1;if(pts[m].t<target)l=m+1;else h=m;}
     const p=(l&&target-pts[l-1].t<pts[l].t-target)?pts[l-1]:pts[l];
     const missing=Math.abs(p.t-target)>Math.max(limit/1.6,30000);
     const t=missing?target:p.t;
     const stage=s?.stages.find(([,a,b])=>a<=t&&b>t);
     tip.style.display='block';tip.style.left=x(t)/10+'%';
     const box=tip.firstChild;box.textContent=clock(t)+' · '+(missing?'Gap':num(p.v)+' '+unit)+(stage?' · '+(stages[stage[0]]?.[0]||''):'');
     box.style.transform=x(t)>500?'translateX(calc(-100% - 12px))':'';
   };
   plot.onpointermove=plot.onpointerdown=inspect;
   plot.onpointerleave=()=>tip.style.display='none';
 },0);
 return markup+'<div class="big">'+num(avg)+' <small>'+unit+' average</small></div><div class="muted">'+num(low)+'–'+num(high)+' '+unit+' &nbsp; · &nbsp; '+num(pts.length)+' readings &nbsp; · &nbsp; '+spacing(gap)+' median spacing</div>'+
 '<div class="plot">'+labels+'<div id="trace" data-signal="'+signal+'" style="margin-left:36px;position:relative"><svg viewBox="0 0 1000 180" preserveAspectRatio="none" role="img" aria-label="'+name+' time series">'+svg+'</svg><div class="tip" id="tip"><span></span></div></div></div>'+
 (strip?'<div class="track">'+strip+'</div>':'')+'<div class="axis">'+times+'</div><p class="note">'+(strip?'Colors follow the sleep stages. ':'')+'Tap to inspect a reading.</p></section>';
}
function trends(){
 return '<p>Select a bar to open that date. Each chart starts at zero and includes the dates in view.</p><div class="trendgrid">'+Object.entries(metrics).map(([id,[name,unit,color]])=>{
  const values=rows.map(r=>r[id]),high=Math.max(1,...values.filter(Number.isFinite));
  return '<section class="card" style="--c:'+color+'">'+heading(id)+'<div class="big">'+num(median(values))+' <small>'+unit+' median</small></div><div class="trendbars">'+values.map((v,i)=>{
   const label=shortDate(rows[i].d)+' · '+name+' '+num(v)+' '+unit;
   return '<button data-pos="'+i+'" title="'+label+'" aria-label="'+label+'" '+(Number.isFinite(v)?'style="height:'+Math.max(.5,v/high*100)+'%"':'disabled')+'></button>';
  }).join('')+'</div><div class="axis"><span>'+shortDate(rows[0].d)+'</span><span>'+shortDate(rows.at(-1).d)+'</span></div><p>'+values.filter(Number.isFinite).length+' of '+rows.length+' dates recorded</p></section>';
 }).join('')+'</div>';
}
function nightAudit(id,stream){
 if(!stream||!Object.hasOwn(signals,id))return '';
 const sessions=rows.filter(r=>r.sleep).slice(-7);
 return sessions.map(({sleep:s,d})=>{
   const pts=stream.pts.filter(p=>p.t>=s.start&&p.t<s.t);
   if(!pts.length)return '<p>'+shortDate(d)+' · No records within sleep</p>';
   const st=stats(pts);
   return '<p>'+shortDate(d)+' · '+clock(s.start)+'–'+clock(s.t)+' · '+num(pts.length-st.dup)+' distinct timestamps during sleep · median gap '+spacing(st.median)+' · largest gap '+spacing(st.max)+'</p>';
 }).join('');
}
function lab(){
 const count=Object.values(data.streams).filter(s=>s.count).length;
 return '<section class="card"><h2>'+(data.sample?'Sample data':data.manual?'Personal log':'Wearable snapshot')+' · '+count+' of '+Object.keys(types).length+' streams populated</h2>'+
 '<p class="note">'+(data.sample?'These simulated records demonstrate the audit. Use Import after your first sync.':'The capture requests Google wearables. Check the source on each row if you use other trackers.')+' Open a row for details. Spacing uses distinct timestamps. The largest gap includes daytime breaks between nights.</p>'+
 '<div class="columns"><span>Signal</span><span>Expected detail</span><span>Records</span><span>Median gap</span><span>Largest gap</span></div>'+
 Object.entries(types).map(([id,[name,expected]])=>{
   const s=data.streams[id],pts=s?.pts, daily=id.startsWith('daily-');
   const status=!s?(data.sample?'No demo':esc(data.errors[id]||'Not synced')):s.count?'':'No records';
   const gap=s&&!daily?spacing(s.median):'—',max=s&&!daily?spacing(s.max):'—';
   return '<details><summary><span>'+name+'</span><span class="muted">'+expected+'</span><b>'+num(s?.count)+'</b><span>'+gap+'</span><span>'+max+'</span></summary>'+
   '<p>'+id+' · '+expected+' · '+(status||'Largest gap '+max)+'</p>'+
   (pts?.length?'<p>'+esc(s.sources.join(', '))+' · '+pts[0].d+' '+(daily?'':clock(pts[0].t))+' to '+pts.at(-1).d+' '+(daily?'':clock(pts.at(-1).t))+' · '+num(s.dup)+' duplicate times</p>':'')+
   (s?.count>pts?.length?'<p>'+num(s.count-pts.length)+' records lacked a recognized timestamp.</p>':'')+
   nightAudit(id,s)+(s?.example?'<p>First API record</p><pre>'+esc(JSON.stringify(s.example,null,2))+'</pre>':'')+'</details>';
 }).join('')+'</section><p class="note">An empty stream may mean a short session, delayed sync or missing data. A failed request tells us nothing about sensor support. Daily records have dates only.</p>';
}
