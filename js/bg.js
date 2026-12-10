/* خلفية هادئة: نجوم خافتة تتجاوب مع المؤشر بنعومة، وميل ثلاثي الأبعاد خفيف للبطاقات. تتوقف مع تقليل الحركة. */
(function(){
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var pg=document.body.dataset.page;
if(pg&&matchMedia('(hover:hover)').matches){document.addEventListener('pointermove',function(e){
 var el=e.target.closest&&e.target.closest('.stat,.sim');
 document.querySelectorAll('[data-tilt]').forEach(function(n){if(n!==el){n.style.transform='';n.removeAttribute('data-tilt')}});
 if(!el)return;var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
 el.setAttribute('data-tilt','');el.style.transition='transform .2s';el.style.transform='perspective(900px) rotateY('+(x*5)+'deg) rotateX('+(-y*5)+'deg)'})}
var cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none';document.body.appendChild(cv);
var x=cv.getContext('2d'),W,H,P=[],m={x:-1e3,y:-1e3},cols=['#94A3B8','#94A3B8'];
function rs(){W=cv.width=innerWidth;H=cv.height=innerHeight;var n=Math.min(40,Math.round(W*H/24000));P=[];for(var i=0;i<n;i++)P.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.18,vy:(Math.random()-.5)*.18,c:cols[i%2]})}
addEventListener('resize',rs);rs();
addEventListener('pointermove',function(e){m.x=e.clientX;m.y=e.clientY});
function tick(){requestAnimationFrame(tick);if(document.hidden)return;x.clearRect(0,0,W,H);
 P.forEach(function(p){var dx=p.x-m.x,dy=p.y-m.y,d=Math.hypot(dx,dy);if(d<140&&d>1){p.vx+=dx/d*.01;p.vy+=dy/d*.01}
  p.vx*=.99;p.vy*=.99;if(Math.abs(p.vx)+Math.abs(p.vy)<.06){p.vx+=(Math.random()-.5)*.01;p.vy+=(Math.random()-.5)*.01}
  p.x=(p.x+p.vx+W)%W;p.y=(p.y+p.vy+H)%H;x.fillStyle=p.c;x.globalAlpha=.35;x.beginPath();x.arc(p.x,p.y,1.2,0,6.283);x.fill()});
 x.lineWidth=1;
 for(var i=0;i<P.length;i++){for(var j=i+1;j<P.length;j++){var d=Math.hypot(P[i].x-P[j].x,P[i].y-P[j].y);if(d<120){x.globalAlpha=(1-d/120)*.12;x.strokeStyle=P[i].c;x.beginPath();x.moveTo(P[i].x,P[i].y);x.lineTo(P[j].x,P[j].y);x.stroke()}}
  var dm=Math.hypot(P[i].x-m.x,P[i].y-m.y);if(dm<150){x.globalAlpha=(1-dm/150)*.3;x.strokeStyle='#C7D0F5';x.beginPath();x.moveTo(P[i].x,P[i].y);x.lineTo(m.x,m.y);x.stroke()}}
 x.globalAlpha=1}
requestAnimationFrame(tick);
})();
