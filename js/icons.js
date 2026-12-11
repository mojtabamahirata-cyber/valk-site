/* مجموعة أيقونات SVG للموقع (بدل الإيموجي). الاستخدام: VI.svg("shield", 24) */
(function(){
  var P={
    scroll:"M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 13h8 M8 17h5",
    scale:"M12 3v18 M6 21h12 M5 7h14 M5 7l-3 8a4 4 0 0 0 6 0z M19 7l-3 8a4 4 0 0 0 6 0z",
    mail:"M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 7l-10 6L2 7",
    radar:"M12 20h.01 M8.5 16.4a5 5 0 0 1 7 0 M5 12.9a10 10 0 0 1 14 0 M2 9.4a15 15 0 0 1 20 0",
    box:"M21 8l-9-5-9 5v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8",
    users:"M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M21 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    radio:"M4 8h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z M8 8l10-5 M7 14h6 M7 17h3",
    swap:"M7 7h13l-3-3 M17 17H4l3 3",
    search:"M21 21l-4.3-4.3 M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z",
    idcard:"M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M5 16c0-1.5 1.5-2.5 3-2.5s3 1 3 2.5 M14 9h5 M14 13h4",
    spark:"M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z M19 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
    key:"M21 2l-9.6 9.6 M15.5 7.5l3 3L22 7l-3-3 M7.5 21.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11z",
    dice:"M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 8h.01 M16 8h.01 M12 12h.01 M8 16h.01 M16 16h.01",
    museum:"M3 21h18 M5 21V10 M9 21V10 M15 21V10 M19 21V10 M2 10l10-7 10 7z",
    eye:"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    shield:"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4",
    menu:"M4 6h16 M4 12h16 M4 18h16",
    x:"M18 6L6 18 M6 6l12 12",
    check:"M20 6L9 17l-5-5",
    plus:"M12 5v14 M5 12h14"
  };
  window.VI={svg:function(n,s){s=s||22;return '<svg viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px"><path d="'+(P[n]||P.spark)+'"/></svg>';}};
  document.querySelectorAll("[data-vi]").forEach(function(el){el.innerHTML=VI.svg(el.getAttribute("data-vi"),+el.getAttribute("data-s")||26);});
})();
