/* ورقة مطبوعة تتمزق بالمؤشر وتكشف كوكب Valk تحتها. WebGL يدوي بدون مكتبات. التمزق يلتئم ببطء. */
(function(){
var cv=document.getElementById('tearcv');if(!cv)return;
var reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
var gl=cv.getContext('webgl',{antialias:false});if(!gl)return;
var VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
var FS=[
'precision highp float;uniform sampler2D P,U;uniform vec2 R;uniform float T,O;uniform vec3 Z[18];',
'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}',
'float fb(vec2 p){return n(p)*.5+n(p*2.1)*.3+n(p*4.4)*.2;}',
'float sm(float a,float b,float k){float x=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,x)+k*x*(1.-x);}',
'void main(){vec2 uv=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y;',
' float d=O>.001?.235*O-length((p-vec2(0.,-.03))*vec2(1.14,1.))+(fb(p*3.+3.)-.5)*.16*O:-1.;',
' for(int i=0;i<18;i++){if(Z[i].z>0.)d=sm(d,Z[i].z-length(p-Z[i].xy),.045);}',
' d+=(n(p*13.)-.5)*.1+(n(p*42.)-.5)*.044+(n(p*120.)-.5)*.012;',
' vec3 pc=texture2D(P,uv).rgb,uc=texture2D(U,uv).rgb,c;float w=mix(.007,.023,n(p*20.+7.));',
' if(d>0.){c=uc*(.42+.58*smoothstep(0.,.075,d));}',
' else if(d>-w){c=vec3(.984,.98,.965)-n(p*260.)*.06;c*=.9+.1*smoothstep(-w,0.,d);}',
' else{float l=smoothstep(-w-.05,-w,d);c=pc*(1.-.13*l)+.05*smoothstep(-w-.014,-w-.003,d);}',
' c+=(h(gl_FragCoord.xy+T)-.5)*.018;gl_FragColor=vec4(c,1.);}'].join('\n');
function sh(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o}
var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return;
gl.useProgram(pr);
var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
var al=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
var U={};['P','U','R','T','O','Z'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k==='Z'?'Z[0]':k)});
function tex(i){var t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
tex(0);tex(1);gl.uniform1i(U.P,0);gl.uniform1i(U.U,1);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
function cnv(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c}
function paper(w,h){var c=cnv(w,h),x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#B8C3D6');g.addColorStop(1,'#92A2BD');x.fillStyle=g;x.fillRect(0,0,w,h);
 x.strokeStyle='rgba(30,41,59,.11)';x.lineWidth=1;for(var i=0;i<w;i+=30){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.stroke()}for(i=0;i<h;i+=30){x.beginPath();x.moveTo(0,i);x.lineTo(w,i);x.stroke()}
 x.strokeStyle='rgba(30,41,59,.16)';for(var r=.18;r<1.4;r+=.16){x.beginPath();x.arc(w/2,h*.58,h*r,0,6.283);x.stroke()}
 x.fillStyle='rgba(30,41,59,.09)';x.font='700 '+Math.round(h*.62)+'px Inter,Helvetica,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('VALK',w/2,h*.5);
 x.fillStyle='rgba(30,41,59,.5)';x.font='500 '+Math.round(Math.max(12,h*.04))+'px "IBM Plex Sans Arabic",sans-serif';x.fillText('الحماية  ·  المستويات  ·  الترحيب  ·  الألعاب  ·  التقارير',w/2,h*.9);return c}
function under(w,h){var c=cnv(w,h),x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#020617');g.addColorStop(1,'#0B1120');x.fillStyle=g;x.fillRect(0,0,w,h);
 for(var i=0;i<260;i++){x.fillStyle='rgba(226,232,240,'+(.15+Math.random()*.55)+')';x.fillRect(Math.random()*w,Math.random()*h,1.4,1.4)}
 var cx=w/2,cy=h*.62,R=h*.62,pg=x.createRadialGradient(cx-R*.3,cy-R*.4,R*.1,cx,cy,R);pg.addColorStop(0,'#26344D');pg.addColorStop(1,'#050A18');
 x.fillStyle=pg;x.beginPath();x.arc(cx,cy,R,0,6.283);x.fill();x.strokeStyle='rgba(212,180,131,.55)';x.lineWidth=2;x.beginPath();x.arc(cx,cy,R,3.75,5.35);x.stroke();
 x.strokeStyle='rgba(148,163,184,.14)';x.lineWidth=1;for(i=-3;i<=3;i++){x.beginPath();x.ellipse(cx,cy,Math.abs(i)*R/3.4+1,R,0,0,6.283);x.stroke()}
 for(i=0;i<140;i++){var a=-1.57+(Math.random()-.5)*1.7,bh=h*(.012+Math.random()*.05*(1-Math.abs(a+1.57)));x.save();x.translate(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.rotate(a+1.57);
  x.fillStyle='#1B2740';x.fillRect(-3,-bh,6,bh);if(Math.random()<.6){x.fillStyle='rgba(212,180,131,.85)';x.fillRect(-1,-bh+3,2,2)}x.restore()}
 return c}
var W,H,start=performance.now(),tears=[],mouse=null,lp=null,vis=true,raf=0,hint=document.querySelector('.tear-hint');
function up(i,c){gl.activeTexture(gl.TEXTURE0+i);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)}
function size(){var d=Math.min(devicePixelRatio||1,1.5),r=cv.getBoundingClientRect();W=cv.width=Math.max(2,Math.round(r.width*d));H=cv.height=Math.max(2,Math.round(r.height*d));gl.viewport(0,0,W,H);up(0,paper(W,H));up(1,under(W,H));draw(performance.now())}
function pt(e){var r=cv.getBoundingClientRect();return[(e.clientX-r.left-r.width/2)/r.height,-(e.clientY-r.top-r.height/2)/r.height]}
function add(x,y,r,l){tears.push({x:x,y:y,r:r,l:l,t:performance.now()});if(tears.length>40)tears.shift()}
cv.addEventListener('pointermove',function(e){var p=pt(e);mouse=p;if(hint)hint.style.opacity=0;if(!lp||Math.hypot(p[0]-lp[0],p[1]-lp[1])>.055){add(p[0],p[1],.085+Math.random()*.03,2800);lp=p}});
cv.addEventListener('pointerleave',function(){mouse=null});
cv.addEventListener('pointerdown',function(e){var p=pt(e);add(p[0],p[1],.17,4200)});
var Zs=new Float32Array(54);
function ss(a){a=Math.min(1,Math.max(0,a));return a*a*(3-2*a)}
function draw(now){var a=reduce?1:Math.min(1,Math.max(0,(now-start-350)/1500)),O=reduce?1:1-Math.pow(1-a,4)+Math.sin(a*Math.PI)*.05,k=0,i;Zs.fill(0);
 if(mouse&&!reduce){Zs[0]=mouse[0];Zs[1]=mouse[1];Zs[2]=.075;k=1}
 tears=tears.filter(function(t){return now-t.t<t.l});
 for(i=tears.length-1;i>=0&&k<18;i--){var t=tears[i],ag=(now-t.t)/t.l,r=t.r*Math.min(1,ag/.07)*(1-ss(ag));if(r>.004){Zs[k*3]=t.x;Zs[k*3+1]=t.y;Zs[k*3+2]=r;k++}}
 gl.uniform2f(U.R,W,H);gl.uniform1f(U.T,(now%1000)/1000);gl.uniform1f(U.O,O);gl.uniform3fv(U.Z,Zs);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function loop(now){if(!vis)return;draw(now);raf=requestAnimationFrame(loop)}
size();addEventListener('resize',function(){clearTimeout(size.t);size.t=setTimeout(size,200)});
if(!reduce&&'IntersectionObserver' in window){new IntersectionObserver(function(es){vis=es[0].isIntersecting;cancelAnimationFrame(raf);if(vis)raf=requestAnimationFrame(loop)}).observe(cv)}else if(!reduce)raf=requestAnimationFrame(loop);
})();
