'use strict';
const types = {
  'heart-rate':['Heart rate','Air stores at 2 s','beatsPerMinute'],
  'heart-rate-variability':['HRV','5 min during eligible sleep','rootMeanSquareOfSuccessiveDifferencesMilliseconds'],
  'oxygen-saturation':['Blood oxygen','1 min during sleep','percentage'],
  'sleep':['Sleep','Session & stages'],
  'steps':['Steps','1 min','count'],
  'daily-resting-heart-rate':['Resting heart rate','Daily','beatsPerMinute'],
  'daily-heart-rate-variability':['Nightly HRV','Daily','averageHeartRateVariabilityMilliseconds'],
  'daily-respiratory-rate':['Breathing rate','Daily','breathsPerMinute'],
  'daily-sleep-temperature-derivations':['Skin temperature','Nightly mean','nightlyTemperatureCelsius'],
  'daily-oxygen-saturation':['Mean blood oxygen','Daily · UTC date','averagePercentage'],
  'respiratory-rate-sleep-summary':['Breathing by sleep stage','Session'],
  'daily-heart-rate-zones':['Heart rate zones','Daily'],
  'active-zone-minutes':['Active Zone Minutes','1 min'],
  'distance':['Distance','1 min'],
  'active-energy-burned':['Active energy','Interval','kcal'],
  'exercise':['Workouts','Session'],
  'daily-vo2-max':['VO₂ max estimate','Daily when available']
};
const HR='heart-rate', HRV='heart-rate-variability', OX='oxygen-saturation';
const RHR='daily-resting-heart-rate', NIGHT='daily-heart-rate-variability';
const BREATH='daily-respiratory-rate', TEMP='daily-sleep-temperature-derivations';
const minute=60000, pad=n=>String(n).padStart(2,'0');
function day(t){
  const d=new Date(t);
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
}
function dateText(d){
  return typeof d==='string'? d : [d.year,pad(d.month),pad(d.day)].join('-');
}
function median(values){
  const a=values.filter(Number.isFinite).sort((x,y)=>x-y), n=a.length;
  return n ? (a[n>>1]+a[(n-1)>>1])/2 : null;
}
function stats(pts){
  const gaps=[];
  let dup=0,max=0;
  for(let i=1;i<pts.length;i++){
    const gap=(pts[i].t-pts[i-1].t)/1000;
    if(!gap) dup++;
    else {gaps.push(gap);max=Math.max(max,gap);}
  }
  return {dup,median:median(gaps),max:max||null};
}
// Retain only the workout fields used by the private review. No routes or identifiers.
function workoutMetrics(x){
 const m=x.metricsSummary||{};
 const number=v=>typeof v==='number'||typeof v==='string'&&v.trim()?Number(v):NaN;
 const valid=v=>Number.isFinite(number(v))&&number(v)>=0?number(v):null;
 const seconds=/^\d+(\.\d+)?s$/.test(x.activeDuration)?valid(x.activeDuration.slice(0,-1)):null;
 const events=Array.isArray(x.exerciseEvents)?x.exerciseEvents:[];
 const splits=Array.isArray(x.splitSummaries)?x.splitSummaries:[];
 const start=Date.parse(x.interval.startTime),end=Date.parse(x.interval.endTime);
 return {seconds:seconds!=null&&seconds<=(end-start)/1000?seconds:null,
  kcal:valid(m.caloriesKcal),steps:valid(m.steps),distance:valid(m.distanceMillimeters),
  bpm:valid(m.averageHeartRateBeatsPerMinute),zone:valid(m.activeZoneMinutes),
  events:events.map(e=>({t:Date.parse(e?.eventTime),type:e?.eventType??e?.type}))
    .filter(e=>e.t>=start&&e.t<=end&&['PAUSE','AUTO_PAUSE','RESUME','AUTO_RESUME'].includes(e.type)).sort((a,b)=>a.t-b.t),
  splits:splits.map(s=>({t:Date.parse(s?.startTime),end:Date.parse(s?.endTime),meters:valid(s?.metricsSummary?.distanceMillimeters)}))
    .filter(s=>s.t>=start&&s.end<=end&&s.end>s.t)};
}
function parseSnapshot(file){
  if(file?.format!=='tempo-air-v1'||!file.streams||typeof file.streams!=='object'||
     !Number.isFinite(Date.parse(file.captured))) throw Error('Choose a Tempo snapshot created by capture.py.');
  const streams={}, dates=new Set(), errors={};
  for(const [id,def] of Object.entries(types)){
    const raw=file.streams[id], key=id.replace(/-(\w)/g,(_,l)=>l.toUpperCase());
    if(!Array.isArray(raw)){
      errors[id]=file.errors?.[id]||'Not requested';
      continue;
    }
    const sources=new Set(), pts=[];
    for(const row of raw){
      const x=(id==='active-energy-burned'&&row.kcal!=null?row:undefined)??row[key]??row[Object.keys(row).find(k=>k.toLowerCase()===key.toLowerCase())];
      if(!x)continue;
      const src=row.dataSource;
      sources.add(src?.device?.displayName||src?.platform||src?.device?.formFactor||'Unspecified');
      const t=x.date?Date.parse(dateText(x.date)+'T12:00:00'):
        Date.parse(x.sampleTime?.physicalTime??(id==='sleep'?x.interval?.endTime:x.interval?.startTime??x.startTime));
      if(!Number.isFinite(t)) continue;
      const d=day(t);
      dates.add(d);
      const p={t,d,v:def[2]&&x[def[2]]!=null?Number(x[def[2]]):NaN};
      if(id==='active-energy-burned')p.end=Date.parse(x.interval?.endTime??x.endTime);
      if(id==='daily-heart-rate-zones'&&Array.isArray(x.heartRateZones))p.zones=x.heartRateZones;
      if(id==='exercise'){
        p.end=Date.parse(x.interval?.endTime);
        if(x.interval)p.metrics=workoutMetrics(x);
        p.label=String(x.displayName||x.exerciseType?.displayName||x.exerciseType?.name||(typeof x.exerciseType==='string'&&x.exerciseType)||'Workout').split('/').pop();
      }
      if(id==='sleep'){
        p.start=Date.parse(x.interval?.startTime);
        p.main=x.metadata?.mainSleep;
        p.v=x.summary?.minutesAsleep==null?NaN:Number(x.summary.minutesAsleep);
        p.latency=x.summary?.minutesToFallAsleep==null?null:Number(x.summary.minutesToFallAsleep);
        p.brief=(x.shortAwakenings||[]).map(s=>['BRIEF',Date.parse(s.startTime),Date.parse(s.endTime)]);
        p.stages=(x.stages||[]).map(s=>[s.type,Date.parse(s.startTime),Date.parse(s.endTime)]);
      }
      pts.push(p);
    }
    pts.sort((a,b)=>a.t-b.t);
    streams[id]={pts,count:raw.length,example:raw[0],sources:[...sources],...stats(pts)};
    delete file.streams[id];
  }
  if(!dates.size) dates.add(day(file.captured));
  return {streams,dates:[...dates].sort(),errors,sample:false,captured:Date.parse(file.captured)};
}
function summary(data,d){
  const get=id=>(data.streams[id]?.pts||[]).filter(p=>p.d===d);
  const sleep=get('sleep').sort((a,b)=>Number(!!b.main)-Number(!!a.main)||((b.t-b.start)-(a.t-a.start)))[0];
  const row={d,sleep,minutes:sleep?.v,exercise:get('exercise'),
    conflict:get(RHR).length>1||get(NIGHT).length>1||get('sleep').filter(x=>x.main).length>1};
  if(sleep?.main===true&&!row.conflict){
    let last=sleep.t;
    for(const nap of get('sleep').filter(x=>x.main===false).sort((a,b)=>a.start-b.start)){
      if(nap.start>=last&&day(nap.start)===d&&nap.v>0&&nap.v<=(nap.t-nap.start)/minute){
        row.napMinutes=(row.napMinutes||0)+nap.v;last=nap.t;
      }
    }
  }
  if(sleep){
    const points=(data.streams[OX]?.pts||[]).filter(p=>p.t>=sleep.start&&p.t<sleep.t&&Number.isFinite(p.v));
    if(points.length)row.oxygen=points.reduce((a,p)=>a+p.v,0)/points.length;
    const times=(data.streams[HRV]?.pts||[]).filter(p=>p.t>=sleep.start&&p.t<sleep.t&&Number.isFinite(p.v)&&p.v>0);
    const slots=new Set(times.map(p=>Math.floor((p.t-sleep.start)/(5*minute))));
    row.windows=slots.size;
    row.expected=Math.ceil((sleep.t-sleep.start)/(5*minute));
    if(new Set(times.map(p=>p.t)).size!==times.length)row.conflict=true;
  }
  for(const id of [RHR,NIGHT,BREATH,TEMP])row[id]=get(id)[0]?.v;
  const energy=get('active-energy-burned').filter(p=>Number.isFinite(p.v)&&p.v>=0);
  if(energy.length){
    const boundary=new Date(d+'T00:00:00');boundary.setDate(boundary.getDate()+1);
    const conflict=energy.some((p,i)=>!Number.isFinite(p.end)||p.end<=p.t||p.end>boundary.getTime()||(i>0&&energy[i-1].end>p.t));
    if(!conflict)row.activeKcal=Math.round(energy.reduce((sum,p)=>sum+p.v,0));
    else row.energyConflict=true;
  }
  const steps=get('steps').filter(p=>Number.isFinite(p.v));
  if(steps.length)row.steps=steps.reduce((sum,p)=>sum+p.v,0);
  return row;
}
function samples(){
  const streams={},dates=[];
  let seed=125;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function add(id,t,v,extra={}){
    (streams[id]??={pts:[],sources:['Simulated']}).pts.push({t,d:day(t),v,...extra});
  }
  for(let jDay=0;jDay<29;jDay++){
    const i=(jDay+13)%14;
    const date=new Date(); date.setHours(7,18,0,0); date.setDate(date.getDate()-28+jDay);
    const end=+date, d=day(end), last=jDay===28;
    dates.push(d);
    const rest=[59,60,56,57,60,58,56,54,57,59,56,55,57,54][i];
    const hrv=[54,51,59,57,53,55,61,59,65,57,61,68,60,66][i];
    add(RHR,end,rest); add(NIGHT,end,hrv); add(BREATH,end,last?14.2:Math.round((13+rand()*2)*10)/10);
    add(TEMP,end,last?33.4:Math.round((33+rand())*10)/10);
    const pattern=[5,25,32,17,12,3,21,26,33,18,6,28,24,28,25,4,35,10,27,30,4,20,34,25,3];
    const kinds='ALDLRALDLRALDLRALDLRALRLA';
    const lengths=pattern.map(n=>last?n:Math.max(1,n+Math.floor(rand()*9)-5));
    const total=lengths.reduce((a,b)=>a+b,0), start=end-total*minute;
    let cursor=start,asleep=0;
    const stages=lengths.map((len,j)=>{
      const type=({A:'AWAKE',L:'LIGHT',R:'REM',D:'DEEP'})[kinds[j]];
      cursor+=len*minute;
      if(type!=='AWAKE')asleep+=len;
      return [type,cursor-len*minute,cursor];
    });
    add('sleep',end,asleep,{stages,start,main:true});
    let noise=0;
    for(let j=0;j<total;j++){
      const t=start+j*minute, stage=stages.find(s=>t<s[2])[0];
      noise=noise*.76+(rand()-.5)*3;
      const v=rest+({AWAKE:11,REM:5,DEEP:-5,LIGHT:0})[stage]+noise+Math.cos(j/19)*2+Math.sin(j/4)*1.7;
      add(HR,t,Math.round(v)); add(OX,t,Math.round((96.3+rand()*2.5)*10)/10);
      if(j%5===0&&j!==145&&j!==150)add(HRV,t,Math.round(hrv+noise*3+Math.sin(j/20)*8+rand()*9-5));
    }
    for(let k=0;k<700;k++)add('steps',end+k*minute,rand()>.79?Math.floor(rand()*121):0);
  }
  for(const s of Object.values(streams)) Object.assign(s,stats(s.pts),{count:s.pts.length});
  return {streams,dates,sample:true,errors:{}};
}
