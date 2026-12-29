'use strict';
// The local log is available before optional account sync. Snapshots stay separate.
const tempoAccount=globalThis.document?.documentElement?.dataset?.account||'';
const accountKey=key=>tempoAccount?key+'.'+tempoAccount:key;
const logKey=accountKey('tempo.personal.v1'), modeKey=accountKey('tempo.mode'), finite=Number.isFinite;
const blank=()=>({goal:510,wake:'07:00',days:{}});
let personal=blank(),book,saveWarning='';
try{
 const raw=localStorage.getItem(logKey);
 if(raw)personal=JSON.parse(raw);
 if(tempoAccount)for(const record of Object.values(personal.days)){
   for(const name of ['meals','workouts'])(record[name]||[]).forEach((item,i)=>{item.uid||='legacy-'+i;});
 }
}catch{saveWarning='Storage unavailable. Your entries will last until this page closes.';}
function save(){
 if(data.sample)return;
 try{localStorage.setItem(logKey,JSON.stringify(personal));saveWarning='';}
 catch{saveWarning='Unable to save in this browser. Export your log before you close this page.';}
 globalThis.tempoSync?.changed();
}
function personalView(){
 const dates=Array.from({length:28},(_,i)=>{
   const d=new Date();d.setDate(d.getDate()-27+i);return day(d);
 });
 return {manual:true,streams:{},dates:[...new Set([...Object.keys(personal.days),...dates])].sort(),errors:{}};
}
function demoBook(dates){
 const b=blank();
 dates.forEach((d,i)=>{
   const template=[
     [['Bench press',80,4],['Shoulder press',24,3],['Triceps pushdown',20,3],['Lateral raise',8,3]],
     [['Row',55,4],['Lat pulldown',55,3],['Hammer curl',12,3],['Face pull',20,2]],
     [['Squat',85,4],['RDL',78,3],['Leg curl',30,3],['Calf raise',50,3]]
   ][i%4];
   const workouts=i%4===3&&i%8===7?[]:[template?
    {type:'Strength',time:'07:20',mins:38,effort:8,sets:template.flatMap(([lift,kg,n])=>Array.from({length:n},(_,j)=>({lift,kg,reps:10-j-(lift==='Bench press'&&i===dates.length-1?2:0),rir:j===n-1?'1':'2'})))}:
    {type:'Running',time:'08:00',mins:25+i,effort:6,km:5,sets:[]}];
   b.days[d]={workouts,check:{stress:1+(i%3),energy:3+i%3,focus:4,mood:4,soreness:2,caffeine:i%2?'Yes':'No',late:i%3?'No':'Yes',alcohol:'No',creatine:'Yes',notes:''},
    meals:[{food:'Oats and yogurt',kcal:480,protein:32,water:350},{food:'Chicken and rice',kcal:620,protein:50,water:550}]};
 });
 return b;
}
const todayRow=()=>rows[pos], entry=d=>book.days[d]||{}, current=()=>entry(todayRow().d);
function writeDay(update){
 book.days[todayRow().d]={...current(),...update};
 save();
}
function applySleep(row){
 if(row.sleep&&!row.sleep.manual)return;
 const record=entry(row.d).sleep;
 if(!record){row.sleep=undefined;row.minutes=undefined;return;}
 const {start,t,v}=sleepInterval(row.d,record);
 row.sleep={manual:true,start,t,v,stages:[]};row.minutes=v;
}
function sleepInterval(date,record){
 const t=Date.parse(date+'T'+record.end);
 const begin=new Date(date+'T'+record.start);
 if(+begin>t)begin.setDate(begin.getDate()-1);
 return {start:+begin,t,v:Math.round((t-begin)/minute)-record.awake};
}
function recent(date,n=7){
 return rows.filter(r=>r.d<=date&&Date.parse(date)-Date.parse(r.d)<n*86400000);
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const goalPct=r=>finite(r.minutes)?Math.min(100,Math.round(100*r.minutes/book.goal)):null;
function loadScore(date){
 const sessions=entry(date).workouts||[];
 const load=sessions.reduce((sum,w)=>sum+w.mins*w.effort,0);
 return {load,score:sessions.length?Math.round(210*(1-Math.exp(-load/420)))/10:null};
}
function plan(){
 const [hour,min]=book.wake.split(':').map(Number),t=(hour*60+min-book.goal+1440)%1440;
 return pad(Math.floor(t/60))+':'+pad(t%60);
}
function mealTotal(key){return (current().meals||[]).reduce((sum,m)=>sum+(m[key]||0),0);}
const volume=w=>w.sets.reduce((n,s)=>n+s.reps*s.kg,0);
function pace(w){
 if(!w.km)return '';
 const sec=Math.round(w.mins*60/w.km);
 return Math.floor(sec/60)+':'+pad(sec%60)+' /km';
}
function previousLift(name,date){
 const norm=n=>n.trim().toLowerCase();
 for(const d of Object.keys(book.days).filter(d=>d<date).sort().reverse()){
   const sets=(entry(d).workouts||[]).flatMap(w=>w.sets).filter(s=>norm(s.lift)===norm(name));
   if(sets.length)return {d,sets};
 }
}
function habitGroups(key,date){
 const groups={Yes:[],No:[]};
 for(const d of Object.keys(book.days).filter(d=>d<date)){
   const a=entry(d).check?.[key],next=new Date(d+'T12:00:00');
   next.setDate(next.getDate()+1);
   const energy=entry(day(next)).check?.energy;
   if(groups[a]&&energy)groups[a].push(energy);
 }
 return groups;
}
