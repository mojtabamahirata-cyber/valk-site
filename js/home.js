/* الصفحة الرئيسية: المحاكاة الحية للدعم الذكي + حركة (توهج يتبع المؤشر بزنبرك، بارالاكس مربوط بالتمرير).
   المحاكاة تستخدم نفس فكرة البوت: مطابقة كلمات بين السؤال والمعلومات، وإذا ما اكو تطابق يرفض ويوجّه. */
(function(){
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- مطابقة عربية مبسّطة (مثل smart_kit.py بالبوت) ---------- */
  var STOP="في من الى على عن هل ما ماذا شنو شلون كيف وين متى ليش لماذا هذا هذه هاي هذي ذلك التي الذي انا انت هو هي نحن هم كان او ام ان اذا لو مع بس لكن يعني بعد قبل حتى اي ايش شو لي لك له لها عند عندي".split(" ");
  function norm(s){return (s||"").toLowerCase().replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي");}
  function stem(w){var P=["وال","بال","لل","كال","ال"];for(var i=0;i<P.length;i++){if(w.indexOf(P[i])===0&&w.length-P[i].length>=2)return w.slice(P[i].length);}return w;}
  function tokens(s){return norm(s).split(/[^\u0600-\u06FFa-z0-9]+/).map(stem).filter(function(w){return w.length>=2&&STOP.indexOf(w)<0;});}
  function score(q,e){
    var tt=tokens(e.t),bt=tokens(e.b),sc=0;
    q.forEach(function(w){
      [[tt,2],[bt,1]].some(function(p){
        var hit=p[0].some(function(x){return x===w||(w.length>=4&&x.length>=4&&(x.indexOf(w)===0||w.indexOf(x)===0));});
        if(hit){sc+=p[1];return true;}return false;
      });
    });
    return sc;
  }
  var KB=[
    {t:"سعر الاشتراك",b:"الاشتراك الشهري 5 دولار ويتجدد تلقائياً."},
    {t:"أوقات الدعم",b:"الدعم يشتغل يومياً من 9 صباحاً إلى 11 مساءً بتوقيت بغداد."},
    {t:"التقديم للفريق",b:"للتقديم افتح تذكرة من قسم «التقديم» واكتب خبرتك."}
  ];
  function answer(q){
    var qt=tokens(q),best=null,bs=0;
    KB.forEach(function(e){var s=score(qt,e);if(s>bs){bs=s;best=e;}});
    return best?{out:false,text:best.b}:{out:true};
  }

  /* ---------- واجهة المحاكاة ---------- */
  var log=document.getElementById("sim-log");
  if(log){
    var form=document.getElementById("sim-form"),inp=document.getElementById("sim-in"),busy=false,touched=false;
    var empty=log.querySelector(".sim-empty");
    function row(who,node,cls){
      if(empty){empty.remove();empty=null;}
      var m=document.createElement("div");m.className="msg";
      var av=document.createElement("div");av.className="av"+(who==="bot"?" bot":"");
      av.innerHTML=who==="bot"?'<img src="assets/logo.svg" alt="">':VI.svg("users",16);
      var box=document.createElement("div");
      var b=document.createElement("b");b.textContent=who==="bot"?"Valk":"أنت";
      var bub=document.createElement("div");bub.className="bub"+(cls?" "+cls:"");
      bub.appendChild(node);box.appendChild(b);box.appendChild(bub);m.appendChild(av);m.appendChild(box);
      log.appendChild(m);log.scrollTop=log.scrollHeight;return bub;
    }
    function txt(s){return document.createTextNode(s);}
    function ask(q){
      q=(q||"").trim().slice(0,200);if(!q||busy)return;busy=true;
      row("me",txt(q));
      var t=document.createElement("span");t.className="typing";t.innerHTML="<i></i><i></i><i></i>";
      var bub=row("bot",t);
      setTimeout(function(){
        var a=answer(q);bub.textContent="";
        if(a.out){
          bub.classList.add("out");
          bub.appendChild(txt("هذا السؤال خارج المعلومات المضافة لهذا السيرفر، فما أكدر أجاوب عليه بدقة.\nتكدر تسأل بـ "));
          var c=document.createElement("span");c.className="ch";c.textContent="#الدعم";bub.appendChild(c);
          bub.appendChild(txt(" أو تفتح تذكرة."));
        }else{bub.appendChild(txt(a.text));}
        log.scrollTop=log.scrollHeight;busy=false;
      },reduce?0:750);
    }
    form.addEventListener("submit",function(e){e.preventDefault();touched=true;ask(inp.value);inp.value="";});
    document.querySelectorAll("[data-q]").forEach(function(b){b.addEventListener("click",function(){touched=true;ask(b.dataset.q);});});
    setTimeout(function(){if(!touched)ask("كم سعر الاشتراك؟");},1500);   /* لحظة وحدة تعرض شكل الرد، وتوقف لو تفاعل الزائر */
  }

  if(reduce)return;

  /* ---------- توهج يتبع المؤشر (زنبرك مخمّد) ---------- */
  var tx=innerWidth/2,ty=innerHeight*.3,cx=tx,cy=ty,root=document.documentElement;
  addEventListener("pointermove",function(e){tx=e.clientX;ty=e.clientY;},{passive:true});
  /* ---------- بارالاكس مربوط بالتمرير ---------- */
  var mocks=[].slice.call(document.querySelectorAll(".mock"));
  function frame(){
    cx+=(tx-cx)*.09;cy+=(ty-cy)*.09;
    root.style.setProperty("--mx",cx.toFixed(1)+"px");root.style.setProperty("--my",cy.toFixed(1)+"px");
    root.style.setProperty("--sy",Math.min(scrollY,900));
    mocks.forEach(function(m){
      var r=m.getBoundingClientRect();
      if(r.bottom<-80||r.top>innerHeight+80)return;
      var off=(r.top+r.height/2-innerHeight/2)*-.05;
      m.style.setProperty("--py",Math.max(-26,Math.min(26,off)).toFixed(1));
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
