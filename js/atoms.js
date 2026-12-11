(function(){
  var stage=document.getElementById("at-stage"),list=document.getElementById("at-list"),cnt=document.getElementById("at-count"),V=window.VALK||{name:"Valk"};
  if(!stage)return;
  var RINGS=[{r:18,n:3,d:36,rev:0},{r:31,n:3,d:58,rev:1},{r:42,n:4,d:84,rev:0}];
  function esc(s){var d=document.createElement("div");d.textContent=s;return d.innerHTML;}
  function fmt(n){return Number(n).toLocaleString("ar-IQ");}
  function icon(s){
    var c=esc((s.name||"?").trim().charAt(0));
    if(!s.icon)return '<div class="at-ico">'+c+'</div>';
    return '<img class="at-ico" src="'+esc(s.icon)+'" alt="" loading="lazy" onerror="this.outerHTML=\'<div class=at-ico>'+c+'</div>\'">';
  }
  function render(data){
    data=data.filter(function(s){return s&&s.name;}).sort(function(a,b){return b.members-a.members;});
    var top=data.slice(0,10),rest=data.slice(10),max=Math.max(1,top.length?top[0].members:1),html='<div class="at-nuc"><span>'+V.name+'</span><small>'+fmt(data.length)+' سيرفر</small></div>',i=0;
    RINGS.forEach(function(R,ri){
      var inner="";
      for(var k=0;k<R.n&&i<top.length;k++,i++){
        var s=top[i],size=7+7*Math.sqrt(s.members/max),a=(k/R.n)*2*Math.PI+ri*0.9,x=50+50*Math.cos(a),y=50+50*Math.sin(a);
        inner+='<div class="at-e" style="left:'+x+'%;top:'+y+'%;width:calc(var(--S)*'+(size/100)+')" title="'+esc(s.name)+' — '+fmt(s.members)+' عضو"><div class="at-u" style="--d:'+R.d+'s;animation-direction:'+(R.rev?"normal":"reverse")+'">'+icon(s)+'<span class="at-n">'+esc(s.name)+'</span></div></div>';
      }
      if(inner)html+='<div class="at-ring" style="width:'+(R.r*2)+'%;height:'+(R.r*2)+'%;--d:'+R.d+'s;animation-direction:'+(R.rev?"reverse":"normal")+'">'+inner+'</div>';
    });
    stage.innerHTML=html;
    cnt.textContent=rest.length?"("+fmt(rest.length)+")":"";
    list.innerHTML=rest.length?rest.map(function(s){return '<li>'+icon(s)+'<div><b>'+esc(s.name)+'</b><small>'+fmt(s.members)+' عضو</small></div></li>';}).join(""):'<li class="empty">كل السيرفرات ظاهرة بالمدار.</li>';
  }
  function load(u){return fetch(u,{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json();});}
  load("assets/servers.json").catch(function(){return load("assets/servers.example.json");}).then(render).catch(function(){
    stage.innerHTML='<p class="empty">ما قدرت أحمّل بيانات السيرفرات. إذا فتحت الصفحة من الملفات مباشرة جرّبها من GitHub Pages.</p>';
  });
})();
