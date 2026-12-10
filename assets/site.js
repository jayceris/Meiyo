/* Meiyo site behaviour. Everything degrades gracefully without it. */
(()=>{
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine=matchMedia("(hover:hover) and (pointer:fine)").matches;
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const fmt=n=>Number(n).toLocaleString("en-US");

  /* scroll progress + nav state */
  const bar=$(".progress"), nav=$(".nav");
  let ticking=false;
  const onScroll=()=>{
    ticking=false;
    const h=document.documentElement.scrollHeight-innerHeight;
    if(bar) bar.style.transform="scaleX("+(h>0?scrollY/h:0)+")";
    if(nav) nav.classList.toggle("scrolled",scrollY>24);
    scrub();
  };
  addEventListener("scroll",()=>{if(!ticking){ticking=true;requestAnimationFrame(onScroll)}},{passive:true});

  /* sliding pill behind nav links: placed instantly on load, animated only on hover */
  const links=$(".links"), pill=$(".links .pill");
  if(links&&pill){
    const place=(a,instant)=>{
      if(instant){pill.style.transition="none"}
      if(!a){pill.style.opacity=0}
      else{pill.style.opacity=1;pill.style.width=a.offsetWidth+"px";pill.style.transform="translateX("+a.offsetLeft+"px)"}
      if(instant){pill.offsetWidth;pill.style.transition=""}
    };
    const cur=$("a[aria-current=page]",links);
    $$("a",links).forEach(a=>{a.addEventListener("mouseenter",()=>place(a));a.addEventListener("focus",()=>place(a))});
    links.addEventListener("mouseleave",()=>place(cur));
    links.addEventListener("focusout",()=>place(cur));
    let hold=false;
    const settle=()=>{if(!hold)place(cur,true)};
    addEventListener("resize",settle);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(settle);
    /* page to page: start the pill where it sat on the last page, then glide to this page's link */
    let prev=null;
    try{prev=JSON.parse(sessionStorage.getItem("meiyo-pill")||"null")}catch(e){}
    if(cur&&prev&&!reduce&&(Math.abs(prev.x-cur.offsetLeft)>1||Math.abs(prev.w-cur.offsetWidth)>1)){
      pill.style.transition="none";pill.style.opacity=1;
      pill.style.width=prev.w+"px";pill.style.transform="translateX("+prev.x+"px)";
      pill.offsetWidth;pill.style.transition="";
      hold=true;setTimeout(()=>{hold=false;place(cur,true)},650);
      requestAnimationFrame(()=>requestAnimationFrame(()=>place(cur)));
    }else settle();
    try{if(cur)sessionStorage.setItem("meiyo-pill",JSON.stringify({x:cur.offsetLeft,w:cur.offsetWidth}))}catch(e){}
  }

  /* light that follows the pointer: headline, medallion, ambient pool */
  const stage=$(".stage"), hero=$(".hero, .bot-hero, .cmd-hero"), h1=$("h1");
  if(fine&&!reduce&&hero){
    let raf=0,px=0,py=0;
    const move=e=>{px=e.clientX;py=e.clientY;if(!raf)raf=requestAnimationFrame(apply)};
    const apply=()=>{
      raf=0;
      if(h1){const r=h1.getBoundingClientRect();h1.style.setProperty("--hx",(px-r.left)+"px");h1.style.setProperty("--hy",(py-r.top)+"px")}
      const hr=hero.getBoundingClientRect();
      hero.style.setProperty("--lx",(px-hr.left)+"px");hero.style.setProperty("--ly",(py-hr.top)+"px");
      if(stage){
        const m=$(".medal",stage), r=stage.getBoundingClientRect();
        const nx=clamp((px-r.left)/r.width,-.2,1.2), ny=clamp((py-r.top)/r.height,-.2,1.2);
        m.style.setProperty("--mx",(nx*100)+"%");m.style.setProperty("--my",(ny*100)+"%");
        m.style.setProperty("--rx",((nx-.5)*18)+"deg");m.style.setProperty("--ry",(-(ny-.5)*18)+"deg");
      }
    };
    hero.addEventListener("pointermove",move,{passive:true});
    hero.addEventListener("pointerleave",()=>{const m=stage&&$(".medal",stage);if(m){m.style.setProperty("--rx","0deg");m.style.setProperty("--ry","0deg")}});
  }

  /* cursor-lit cards */
  if(fine){
    document.addEventListener("pointermove",e=>{
      const t=e.target.closest&&e.target.closest(".spot");
      if(!t)return;
      const r=t.getBoundingClientRect();
      t.style.setProperty("--x",(e.clientX-r.left)+"px");t.style.setProperty("--y",(e.clientY-r.top)+"px");
    },{passive:true});
  }

  /* magnetic buttons */
  if(fine&&!reduce){
    $$(".btn.primary,.nav-join").forEach(b=>{
      b.addEventListener("pointermove",e=>{
        const r=b.getBoundingClientRect();
        b.style.setProperty("--bx",((e.clientX-r.left-r.width/2)*.18)+"px");
        b.style.setProperty("--by",((e.clientY-r.top-r.height/2)*.28)+"px");
      });
      b.addEventListener("pointerleave",()=>{b.style.setProperty("--bx","0px");b.style.setProperty("--by","0px")});
    });
  }

  /* gentle reveal, staggered across siblings of the same row */
  const rv=$$(".rv");
  rv.forEach(el=>{
    if(el.style.getPropertyValue("--d"))return;
    const sib=[...el.parentElement.children].filter(c=>c.classList.contains("rv"));
    const i=sib.indexOf(el);if(i>0)el.style.setProperty("--d",Math.min(i,4)*90+"ms");
  });
  if(!("IntersectionObserver" in window)||reduce){rv.forEach(e=>e.classList.add("in"))}
  else{
    const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target)}}),{threshold:.12,rootMargin:"0px 0px -6% 0px"});
    rv.forEach(e=>io.observe(e));
  }

  /* statement that lights up word by word as you read */
  const sc=$(".scrub"); let words=[];
  if(sc){
    const txt=sc.textContent.trim();
    sc.setAttribute("aria-label",txt);
    sc.innerHTML=txt.split(/\s+/).map(w=>'<span class="w" aria-hidden="true">'+w+"</span>").join(" ");
    words=$$(".w",sc);
  }
  function scrub(){
    if(!words.length||reduce)return;
    const r=sc.getBoundingClientRect(), vh=innerHeight;
    const p=clamp((vh*.82-r.top)/(r.height+vh*.35),0,1);
    const n=Math.round(p*words.length);
    words.forEach((w,i)=>w.classList.toggle("on",i<n));
  }

  /* count-up numbers */
  window.meiyoCount=(el,to)=>{
    if(!el)return;
    to=Number(to);
    if(reduce||!isFinite(to)){el.textContent=fmt(to);return}
    const from=Number(String(el.textContent).replace(/\D/g,""))||0, t0=performance.now(), d=1400;
    const step=t=>{const k=clamp((t-t0)/d,0,1),e=1-Math.pow(1-k,4);el.textContent=fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
  };
  $$("[data-count]").forEach(el=>{
    const to=Number(el.dataset.count), suffix=el.dataset.suffix||"";
    if(reduce||!("IntersectionObserver" in window)){el.textContent=to+suffix;return}
    const io=new IntersectionObserver(es=>es.forEach(en=>{
      if(!en.isIntersecting)return;io.disconnect();
      const t0=performance.now();
      const step=t=>{const k=clamp((t-t0)/1500,0,1),e=1-Math.pow(1-k,4);el.textContent=Math.round(to*e)+suffix;if(k<1)requestAnimationFrame(step)};
      requestAnimationFrame(step);
    }));
    io.observe(el);
  });

  /* live Discord numbers: fills every [data-live=members|online] and reveals its group */
  const gid="1567603943968735243", code="meiyo";
  if($("[data-live]")){
    const put=(kind,v)=>{
      if(v==null||!isFinite(v))return;
      $$('[data-live="'+kind+'"]').forEach(el=>{meiyoCount(el,v);const g=el.closest("[data-live-group]");if(g)g.hidden=false});
    };
    const load=async()=>{
      try{
        const [inv,wid]=await Promise.all([
          fetch("https://discord.com/api/v10/invites/"+code+"?with_counts=true").then(r=>r.ok?r.json():null).catch(()=>null),
          fetch("https://discord.com/api/guilds/"+gid+"/widget.json").then(r=>r.ok?r.json():null).catch(()=>null)
        ]);
        const g=inv&&inv.guild;
        if(g){
          const n=$("#dName");if(n&&g.name)n.textContent=g.name;
          const a=$("#dAvatar");if(a&&g.icon)a.src="https://cdn.discordapp.com/icons/"+gid+"/"+g.icon+".png?size=256";
          const b=$("#dBanner");if(b&&g.banner)b.style.backgroundImage="url('https://cdn.discordapp.com/banners/"+gid+"/"+g.banner+".png?size=1024')";
          put("members",inv.approximate_member_count);put("online",inv.approximate_presence_count);
        }
        if(wid&&Number.isFinite(wid.presence_count))put("online",wid.presence_count);
      }catch(e){/* stats are optional */}
    };
    load();setInterval(load,300000);
  }

  /* tab underline that slides to the active tab */
  $$(".tabs").forEach(tabs=>{
    const ink=$(".ink",tabs);if(!ink)return;
    const move=()=>{
      const a=$(".tab[aria-pressed=true]",tabs);if(!a)return;
      ink.style.width=a.offsetWidth+"px";ink.style.transform="translateX("+a.offsetLeft+"px)";
    };
    tabs.addEventListener("tabchange",()=>{move();const a=$(".tab[aria-pressed=true]",tabs);if(a)tabs.scrollTo({left:Math.max(0,a.offsetLeft-(tabs.clientWidth-a.offsetWidth)/2),behavior:reduce?"auto":"smooth"})});
    addEventListener("resize",move);addEventListener("load",move);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(move);
    move();
  });

  /* directories (bot features, command list): search, category, access level, deep links */
  const dir=$("[data-dir]");
  if(dir){
    const items=$$(".feat[data-cat],.cmd[data-cat]",dir), tabs=$$(".tab"), q=$("#q"), out=$("#shown"), none=$("#none"), seg=$$(".seg button");
    const params=new URLSearchParams(location.search);
    let cat=(location.hash||"").slice(1)||"all", tier="all";
    if(!tabs.some(t=>t.dataset.cat===cat))cat="all";
    if(params.get("q"))q.value=params.get("q");
    const apply=()=>{
      const term=(q.value||"").trim().toLowerCase().replace(/^\//,"");
      let n=0;
      items.forEach(c=>{
        const ok=(cat==="all"||c.dataset.cat.split(" ").includes(cat))&&(tier==="all"||c.dataset.tier===tier)&&(!term||c.dataset.k.includes(term));
        c.classList.toggle("hide",!ok);if(ok)n++;
      });
      const noun=dir.dataset.noun||"result";
      out.innerHTML="<b>"+n+"</b> "+noun+(n===1?"":"s");
      none.classList.toggle("show",n===0);
      dir.classList.toggle("wide-off",cat!=="all"||tier!=="all"||!!term);
    };
    const setTabs=()=>{tabs.forEach(t=>t.setAttribute("aria-pressed",t.dataset.cat===cat?"true":"false"));const w=$(".tabs");if(w)w.dispatchEvent(new Event("tabchange"))};
    const swap=fn=>{dir.classList.add("filtering");fn()};
    tabs.forEach(b=>b.addEventListener("click",()=>{
      cat=b.dataset.cat;setTabs();
      history.replaceState(null,"",cat==="all"?location.pathname+location.search:"#"+cat);
      swap(apply);
    }));
    seg.forEach(b=>b.addEventListener("click",()=>{tier=b.dataset.tier;seg.forEach(x=>x.setAttribute("aria-pressed",x===b?"true":"false"));swap(apply)}));
    q.addEventListener("input",()=>swap(apply));
    const clear=$("#clear");
    if(clear)clear.addEventListener("click",()=>{q.value="";cat="all";tier="all";setTabs();seg.forEach((x,i)=>x.setAttribute("aria-pressed",i===0?"true":"false"));history.replaceState(null,"",location.pathname);swap(apply)});
    document.addEventListener("keydown",e=>{
      if(e.key==="/"&&document.activeElement!==q&&!/input|textarea/i.test(document.activeElement.tagName)){e.preventDefault();q.focus()}
      if(e.key==="Escape"&&document.activeElement===q){q.value="";apply();q.blur()}
    });
    setTabs();apply();
  }

  /* copy a command */
  document.addEventListener("click",e=>{
    const b=e.target.closest&&e.target.closest(".copy");if(!b)return;
    const text=b.dataset.copy;
    const done=()=>{b.classList.add("done");b.setAttribute("aria-label","Copied");const i=b.innerHTML;b.innerHTML='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
      setTimeout(()=>{b.classList.remove("done");b.setAttribute("aria-label","Copy "+text);b.innerHTML=i},1400)};
    const legacy=()=>{const t=document.createElement("textarea");t.value=text;t.setAttribute("readonly","");t.style.cssText="position:fixed;opacity:0";document.body.appendChild(t);t.select();try{document.execCommand("copy")&&done()}catch(_){}t.remove()};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,legacy)}else legacy();
  });

  onScroll();
})();
