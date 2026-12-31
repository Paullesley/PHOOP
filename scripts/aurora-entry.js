/*! Three.js
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
import {Vector3} from 'three/src/math/Vector3.js';
import {Quaternion} from 'three/src/math/Quaternion.js';
import {Euler} from 'three/src/math/Euler.js';
import {gsap} from 'gsap';

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let cleanup=()=>{},previous='';
function sphere(host){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=520;
 const ctx=canvas.getContext('2d');
 if(!ctx)return ()=>{};
 canvas.className='plasma';
 canvas.setAttribute('aria-hidden','true');
 ctx.translate(260,260);
 // The gradient uses the translated coordinates of the painted paths.
 const rim=ctx.createLinearGradient(-145,-165,130,170);
 ['#6175ff','#82faff','#9169ff','#ff7fd0','#ffcb8f'].forEach((c,i)=>rim.addColorStop(i/4,c));
 const curves=Array.from({length:35},(_,j)=>Array.from({length:101},(_,i)=>{
   const a=i*Math.PI/50,t=j/34;
   const r=175+t*33+18*Math.sin(3*a+t*4)+8*Math.cos(5*a-t*6);
   return new Vector3(r*Math.cos(a),r*Math.sin(a),43*Math.sin(2*a+t*5));
 }));
 const point=new Vector3(),orientation=new Quaternion(),rotation=new Euler(),tilt={x:0,y:0};
 let active=false,frame,last=0;
 function paint(time){
   rotation.set(.19*Math.sin(time*.00047)+tilt.x,.21*Math.cos(time*.00042)+tilt.y,.25*Math.sin(time*.00027));
   orientation.setFromEuler(rotation);
   ctx.clearRect(-260,-260,520,520);
   ctx.strokeStyle=rim;
   ctx.lineWidth=1.65;
   curves.forEach((curve,j)=>{
     ctx.globalAlpha=.23+.35*j/34;
     ctx.beginPath();
     for(const v of curve){
       point.copy(v).applyQuaternion(orientation);
       const scale=1050/(1050-point.z);
       ctx.lineTo(point.x*scale,point.y*scale);
     }
     ctx.stroke();
   });
 }
 function tick(t){
   if(t-last>=40){paint(t);last=t}
   frame=requestAnimationFrame(tick);
 }
 function sync(){
   cancelAnimationFrame(frame);
   if(reduced.matches)paint(0);
   else if(active&&!document.hidden&&!document.querySelector('dialog[open]'))frame=requestAnimationFrame(tick);
 }
 function move(e){
   if(reduced.matches)return;
   const b=host.getBoundingClientRect();
   gsap.to(tilt,{x:(.5-(e.clientY-b.top)/b.height)*.5,y:((e.clientX-b.left)/b.width-.5)*.6,duration:.5,overwrite:true});
 }
 function reset(){gsap.to(tilt,{x:0,y:0,duration:.8,overwrite:true})}
 paint(0);
 host.prepend(canvas);
 const observer=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;sync()});
 observer.observe(host);
 const dialogs=new MutationObserver(sync);
 document.querySelectorAll('dialog').forEach(d=>dialogs.observe(d,{attributes:true,attributeFilter:['open']}));
 host.addEventListener('pointermove',move);
 host.addEventListener('pointerleave',reset);
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',sync);
 return ()=>{dialogs.disconnect();observer.disconnect();cancelAnimationFrame(frame);gsap.killTweensOf(tilt);document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync)};
}
window.tempoAurora=(page)=>{
 cleanup();cleanup=()=>{};
 const host=document.querySelector('.summary-link');
 if(host)cleanup=sphere(host);
 if(previous!==page&&!reduced.matches){
   const nodes=document.querySelectorAll('main>h1,main>.weekly,main>.dials,main>.circle-tabs,main>.anatomy');
   if(nodes.length)gsap.fromTo(nodes,{y:8},{y:0,stagger:.035,duration:.32,ease:'power2.out',clearProps:'transform'});
 }
 previous=page;
};
