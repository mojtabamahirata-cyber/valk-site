/* خلفية متحركة تفاعلية: نجوم تتجاوب مع المؤشر، موجة عند الضغط، وشهب. تتوقف مع تقليل الحركة. */
(function(){
var pg=document.body.dataset.page||'panel';if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var C={home:['#3B82F6','#A855F7','#EC4899'],fun:['#EC4899','#FBBF24','#A855F7'],commands:['#5EEAD4','#3B82F6'],updates:['#A855F7','#3B82F6'],servers:['#3B82F6','#5EEAD4'],support:['#5EEAD4','#A855F7'],legal:['#8E8AB4'],panel:['#8B7CFF','#3DDBB4']}[pg]||['#8B7CFF'];
var calm=pg==='legal'||pg==='panel';
var cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';document.body.appendChild(cv);
var x=cv.getContext('2d'),W,H,P=[],m={x:-1e3,y:-1e3},rip=[],met=[],tm=0;
function rs(){W=cv.width=innerWidth;H=cv.height=innerHeight;var n=Math.min(calm?45:90,Math.round(W*H/16000));P=[];for(var i=0;i<n;i++)P.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,c:C[i%C.length]})}
addEventListener('resize',rs);rs();
addEventListener('pointermove',function(e){m.x=e.clientX;m.y=e.clientY});
addEventListener('pointerdown',function(e){rip.push({x:e.clientX,y:e.clientY,r:0})});
function tick(t){requestAnimationFrame(tick);if(document.hidden)return;x.clearRect(0,0,W,H);
 rip.forEach(function(q){q.r+=6});rip=rip.filter(function(q){return q.r<420});
 P.forEach(function(p){var dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);if(d<130&&d>1){p.vx+=dx/d*.03;p.vy+=dy/d*.03}
  rip.forEach(function(q){var e=Math.hypot(p.x-q.x,p.y-q.y);if(Math.abs(e-q.r)<18&&e>1){p.vx+=(p.x-q.x)/e*.6;p.vy+=(p.y-q.y)/e*.6}});
  p.vx*=.985;p.vy*=.985;if(Math.abs(p.vx)+Math.abs(p.vy)<.12){p.vx+=(Math.random()-.5)*.02;p.vy+=(Math.random()-.5)*.02}
  p.x=(p.x+p.vx+W)%W;p.y=(p.y+p.vy+H)%H;x.fillStyle=p.c;x.globalAlpha=.8;x.beginPath();x.arc(p.x,p.y,1.6,0,6.283);x.fill()});
 x.lineWidth=1;
 for(var i=0;i<P.length;i++){for(var j=i+1;j<P.length;j++){var d=Math.hypot(P[i].x-P[j].x,P[i].y-P[j].y);if(d<110){x.globalAlpha=(1-d/110)*.25;x.strokeStyle=P[i].c;x.beginPath();x.moveTo(P[i].x,P[i].y);x.lineTo(P[j].x,P[j].y);x.stroke()}}
  var dm=Math.hypot(P[i].x-m.x,P[i].y-m.y);if(dm<170){x.globalAlpha=(1-dm/170)*.5;x.strokeStyle='#fff';x.beginPath();x.moveTo(P[i].x,P[i].y);x.lineTo(m.x,m.y);x.stroke()}}
 rip.forEach(function(q){x.globalAlpha=1-q.r/420;x.strokeStyle=C[0];x.lineWidth=2;x.beginPath();x.arc(q.x,q.y,q.r,0,6.283);x.stroke()});
 if(!calm&&t-tm>3500){tm=t;met.push({x:Math.random()*W,y:-20,vx:-4-Math.random()*3,vy:5+Math.random()*3,l:0})}
 met.forEach(function(s){s.x+=s.vx;s.y+=s.vy;s.l+=1;var g=x.createLinearGradient(s.x,s.y,s.x-s.vx*10,s.y-s.vy*10);g.addColorStop(0,'#fff');g.addColorStop(1,'transparent');x.globalAlpha=.9;x.strokeStyle=g;x.lineWidth=2;x.beginPath();x.moveTo(s.x,s.y);x.lineTo(s.x-s.vx*10,s.y-s.vy*10);x.stroke()});
 met=met.filter(function(s){return s.y<H+60&&s.x>-80});x.globalAlpha=1}
requestAnimationFrame(tick);
})();
