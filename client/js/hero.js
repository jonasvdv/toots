// Home page illustration: a flowing staff whose notes light up in turn.
import { $, reduceMotion } from './dom.js';

let heroT=0,heroI=0;
export function drawHero(){
 const art=$('#heroart');
 const W=1000,H=420,gap=11,X0=440;
 const yc=x=>{const u=(x-X0)/(W-X0);return 318-170*u+26*Math.sin(u*Math.PI*2.3)};
 let s=`<defs><linearGradient id="sfade" gradientUnits="userSpaceOnUse" x1="${X0}" x2="${X0+170}"><stop offset="0" stop-color="#1d1b16" stop-opacity="0"/><stop offset="1" stop-color="#1d1b16" stop-opacity=".55"/></linearGradient>
 <radialGradient id="glow"><stop offset="0" stop-color="#b8924a" stop-opacity=".45"/><stop offset="1" stop-color="#b8924a" stop-opacity="0"/></radialGradient></defs>
 <rect width="${W}" height="${H}" fill="#fffefa"/>`;
 for(let k=-2;k<=2;k++){let d='';for(let x=X0;x<=W+10;x+=10)d+=(x===X0?'M':'L')+x+' '+(yc(x)+k*gap).toFixed(1)+' ';s+=`<path d="${d}" fill="none" stroke="url(#sfade)" stroke-width="1.4"/>`}
 // notes: [x, staff step (0 = middle line, + is up), beam group]
 const notes=[[560,1],[605,3],[650,2,1],[686,4,1],[735,0],[780,5,2],[816,3,2],[862,6],[905,4,3],[941,2,3],[980,1]];
 const pos=n=>{const x=n[0],y=yc(x)-n[1]*gap/2;return{x,y}};
 notes.forEach((n,i)=>{const{x,y}=pos(n);
  let ledg='';if(Math.abs(n[1])>=6)for(let st=6;st<=n[1];st+=2){const ly=yc(x)-st*gap/2;ledg+=`<line x1="${x-13}" x2="${x+13}" y1="${ly}" y2="${ly}" stroke="currentColor" stroke-width="1.4"/>`}
  const up=n[1]<0,sx=up?x+7.3:x-7.3,sy=up?y-36:y+36;
  s+=`<g class="hn" data-i="${i}" color="#1d1b16"><circle cx="${x}" cy="${y}" r="26" fill="url(#glow)" opacity="0"/>${ledg}<ellipse cx="${x}" cy="${y}" rx="8.2" ry="5.8" transform="rotate(-22 ${x} ${y})" fill="currentColor"/><line x1="${sx}" x2="${sx}" y1="${y+(up?-1:1)}" y2="${sy}" stroke="currentColor" stroke-width="1.8"/></g>`;
  n.stemEnd={x:sx,y:sy};
 });
 const groups={};notes.forEach(n=>{if(n[2])(groups[n[2]]=groups[n[2]]||[]).push(n)});
 Object.values(groups).forEach(g=>{const a=g[0].stemEnd,b=g[g.length-1].stemEnd;s+=`<path d="M${a.x-1} ${a.y}L${b.x+1} ${b.y}L${b.x+1} ${b.y-6}L${a.x-1} ${a.y-6}Z" fill="#1d1b16"/>`});
 art.innerHTML=s;
}
function lightNext(){
 const gs=$('#heroart').querySelectorAll('.hn');if(!gs.length)return;
 gs.forEach(g=>{g.setAttribute('color','#1d1b16');g.firstChild.setAttribute('opacity','0')});
 const g=gs[heroI%gs.length];g.setAttribute('color','#a0761f');g.firstChild.setAttribute('opacity','1');heroI++;
}
export function startHero(){stopHero();lightNext();if(!reduceMotion)heroT=setInterval(lightNext,520)}
export function stopHero(){clearInterval(heroT)}
