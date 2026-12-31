/* Meiyo site behaviour. Everything degrades gracefully without it. */
(()=>{
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine=matchMedia("(hover:hover) and (pointer:fine)").matches;
  /* press feedback on the game cards (works the same for touch, pen and mouse) */
  if(!window.__press){window.__press=1;let pr=null;
    const up=()=>{if(pr){pr.classList.remove("pressed");pr=null}};
    document.addEventListener("pointerdown",e=>{const g=e.target.closest&&e.target.closest(".game");if(g){up();pr=g;g.classList.add("pressed")}},{passive:true});
    ["pointerup","pointercancel","dragend"].forEach(t=>document.addEventListener(t,()=>setTimeout(up,140),{passive:true}));
    addEventListener("scroll",up,{passive:true});}
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const fmt=n=>Number(n).toLocaleString("en-US");

  let sc=null,words=[],liveT=0,dirKey=null,tabMoves=[],navTo=null,curPath="";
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
    let cur=$("a[aria-current=page]",links);
    if(fine)$$("a",links).forEach(a=>{a.addEventListener("mouseenter",()=>place(a));a.addEventListener("focus",()=>place(a))});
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
    navTo=path=>{
      $$("a",links).forEach(a=>{const h=a.getAttribute("href");if(h===path)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
      const bd=$(".nav .brand");if(bd){if(path==="/")bd.setAttribute("aria-current","page");else bd.removeAttribute("aria-current")}
      cur=$("a[aria-current=page]",links);hold=false;place(cur);
    };
    try{sessionStorage.setItem("meiyo-pill",JSON.stringify(cur?{x:cur.offsetLeft,w:cur.offsetWidth}:null))}catch(e){}
  }

  /* cursor-lit cards */
  if(fine){
    document.addEventListener("pointermove",e=>{
      const t=e.target.closest&&e.target.closest(".spot:not(.game)");
      if(!t)return;
      const r=t.getBoundingClientRect();
      t.style.setProperty("--x",(e.clientX-r.left)+"px");t.style.setProperty("--y",(e.clientY-r.top)+"px");
    },{passive:true});
  }

  /* magnetic buttons */
  const magnet=b=>{
    b.addEventListener("pointermove",e=>{
      const r=b.getBoundingClientRect();
      b.style.setProperty("--bx",((e.clientX-r.left-r.width/2)*.18)+"px");
      b.style.setProperty("--by",((e.clientY-r.top-r.height/2)*.28)+"px");
    });
    b.addEventListener("pointerleave",()=>{b.style.setProperty("--bx","0px");b.style.setProperty("--by","0px")});
  };
  if(fine&&!reduce)$$(".nav-join").forEach(magnet);
  function scrub(){
    if(!words.length||reduce)return;
    const r=sc.getBoundingClientRect(), vh=innerHeight;
    const p=clamp((vh*.82-r.top)/(r.height+vh*.35),0,1);
    const n=Math.round(p*words.length);
    words.forEach((w,i)=>w.classList.toggle("on",i<n));
  }

  /* Live Discord profile on the team card. Reads a private backend that only ever returns avatar, name, banner and status.
     Stays off until PROFILE_URL is set; if the backend is down or stale the card keeps its built-in content. */
  const PROFILE_URL="";
  let pfTimer=0;
  const PF_SVG={
    online:'<svg class="sv" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="#23a55a"/></svg>',
    dnd:'<svg class="sv" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="#f23f43"/><rect x="5" y="8.4" width="10" height="3.2" rx="1.6" fill="#0b0a0d"/></svg>',
    offline:'<svg class="sv" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="#80848e"/><circle cx="10" cy="10" r="3.6" fill="#0b0a0d"/></svg>'
  };
  const PF_LABEL={online:"Online",idle:"Idle",dnd:"Do not disturb",offline:"Offline"};
  const initProfile=()=>{
    clearInterval(pfTimer);pfTimer=0;
    const card=$(".member");if(!card||!PROFILE_URL)return;
    const stat=$(".mstat",card),idleHTML=stat?stat.innerHTML:"";
    const img=(url,ok)=>{const i=new Image();i.onload=()=>ok(url);i.src=url};
    const apply=d=>{
      if(stat&&PF_LABEL[d.status]){stat.setAttribute("aria-label",PF_LABEL[d.status]);stat.innerHTML=d.status==="idle"?idleHTML:PF_SVG[d.status]}
      const av=$(".mav img",card);
      if(av&&d.avatarUrl&&av.getAttribute("src")!==d.avatarUrl)img(d.avatarUrl,u=>{av.src=u});
      const nm=$(".mname h2",card);if(nm&&d.displayName)nm.textContent=d.displayName;
      const hd=$(".mhandle",card);if(hd&&d.username)hd.textContent=d.username;
      const cs=$(".mcs",card);if(cs){cs.textContent=d.customStatus||"";cs.hidden=!d.customStatus}
      const mb=$(".mb",card);
      if(mb){
        if(d.bannerUrl)img(d.bannerUrl,u=>{mb.style.background="url("+u+") center/cover no-repeat"});
        else if(d.accent)mb.style.background="linear-gradient(180deg,"+d.accent+" 0%,#121016 100%)";
      }
    };
    const load=()=>{
      if(document.hidden)return;
      fetch(PROFILE_URL.replace(/\/+$/,"")+"/profile").then(r=>r.ok?r.json():null).then(d=>{if(d&&d.updatedAt&&Date.now()-d.updatedAt<15*60*1000)apply(d)}).catch(()=>{});
    };
    load();pfTimer=setInterval(load,60000);
  };

  function initPage(){
  initProfile();
  /* game photos: paint each once into a small canvas sized to its card, then drop the big decoded image.
     Scrolling then only moves a ready bitmap, so nothing re-decodes or re-rasterises */
  $$(".game .art").forEach(art=>{
    const im=$("img",art);if(!im)return;let lastW=0;
    const paint=()=>{
      const w=art.clientWidth,h=art.clientHeight;if(!w||!h||!im.naturalWidth)return;
      const dpr=Math.min(devicePixelRatio||1,2);let cv=$("canvas",art);
      if(!cv){cv=document.createElement("canvas");art.appendChild(cv)}
      cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
      const ctx=cv.getContext("2d");if(!ctx)return;
      /* keep the photo's logo above the title: zoom in anchored to the bottom edge until the logo clears the text */
      const k0=Math.max(cv.width/im.naturalWidth,cv.height/im.naturalHeight);
      const f=parseFloat(art.dataset.f)||0,h3=art.parentNode.querySelector("h3");
      let z=1;if(f&&h3){const room=(h3.offsetTop-10)*dpr,drop=(1-f)*im.naturalHeight*k0;z=Math.min(innerWidth<=680?1.4:1.3,Math.max(1,(cv.height-room)/drop))}
      const k=k0*z,dw=im.naturalWidth*k,dh=im.naturalHeight*k;
      const xf=innerWidth<=680&&art.dataset.x?parseFloat(art.dataset.x):.5; /* narrow phones: slide the crop so the logo stays whole */
      ctx.drawImage(im,(cv.width-dw)*xf,f?cv.height-dh:(cv.height-dh)/2,dw,dh);
      art.classList.add("painted");lastW=w;window.__art=null;
    };
    const go=()=>{im.decode?im.decode().then(paint,paint):paint()};
    im.complete&&im.naturalWidth?go():im.addEventListener("load",go,{once:true});
    let t;addEventListener("resize",()=>{clearTimeout(t);t=setTimeout(()=>{if(Math.abs(art.clientWidth-lastW)>8)paint()},250)},{passive:true});
  });
  tabMoves=[];dirKey=null;
  if(fine&&!reduce)$$(".btn.primary").forEach(magnet);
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


  /* gentle reveal, staggered across siblings of the same row */
  const rv=$$(".rv");
  rv.forEach(el=>{
    if(el.style.getPropertyValue("--d"))return;
    const sib=[...el.parentElement.children].filter(c=>c.classList.contains("rv"));
    const i=sib.indexOf(el);if(i>0)el.style.setProperty("--d",Math.min(i,4)*90+"ms");
  });
  if(!("IntersectionObserver" in window)||reduce){rv.forEach(e=>e.classList.add("in"))}
  else{
    /* reveals repeat: a card appears as it enters the screen and is reset once fully off it, so it plays again on the way back */
    const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.intersectionRatio>=.12)en.target.classList.add("in");else if(!en.isIntersecting)en.target.classList.remove("in")}),{threshold:[0,.12],rootMargin:"0px 0px -6% 0px"});
    if(document.documentElement.classList.contains("soft")){
      /* swapped in by navigation: what is already on screen appears at once, the rest reveals on scroll */
      rv.forEach(e=>{const r=e.getBoundingClientRect();if(r.top<innerHeight*.94){e.style.transition="none";e.classList.add("in");e.offsetWidth;e.style.transition=""}})
    }
    rv.forEach(e=>{if(!e.classList.contains("game"))io.observe(e)});
  }

  /* statement that lights up word by word as you read */
  sc=$(".scrub"); words=[];
  if(sc){
    const txt=sc.textContent.trim();
    sc.setAttribute("aria-label",txt);
    sc.innerHTML=txt.split(/\s+/).map(w=>'<span class="w" aria-hidden="true">'+w+"</span>").join(" ");
    words=$$(".w",sc);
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
      const wait=document.documentElement.classList.contains("soft")?650:0;
      const t0=performance.now()+wait;
      const step=t=>{const k=clamp((t-t0)/1500,0,1),e=1-Math.pow(1-k,4);el.textContent=Math.round(to*e)+suffix;if(k<1)requestAnimationFrame(step)};
      requestAnimationFrame(step);
    }));
    io.observe(el);
  });

  /* live Discord numbers: fills every [data-live=members|online] and reveals its group */
  const gid="1567603943968735243", code="meiyo";
  clearInterval(liveT);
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
    load();liveT=setInterval(load,300000);
  }

  /* tab underline that slides to the active tab */
  $$(".tabs").forEach(tabs=>{
    const ink=$(".ink",tabs);if(!ink)return;
    const move=()=>{
      const a=$(".tab[aria-pressed=true]",tabs);if(!a)return;
      ink.style.width=a.offsetWidth+"px";ink.style.transform="translateX("+a.offsetLeft+"px)";
    };
    tabs.addEventListener("tabchange",()=>{move();const a=$(".tab[aria-pressed=true]",tabs);if(a)tabs.scrollTo({left:Math.max(0,a.offsetLeft-(tabs.clientWidth-a.offsetWidth)/2),behavior:reduce?"auto":"smooth"})});
    tabMoves.push(move);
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
    /* after any filter change, bring the results to the top of the screen, just under the sticky bar */
    const toTop=smooth=>{
      const tools=$(".tools",dir), stuck=tools&&getComputedStyle(tools).position==="sticky";
      const head=(nav?nav.getBoundingClientRect().bottom:72)+(stuck?tools.offsetHeight:0)+8;
      const y=Math.max(0,out.getBoundingClientRect().top+scrollY-head);
      if(Math.abs(y-scrollY)>2)scrollTo({top:y,behavior:smooth&&!reduce?"smooth":"auto"});
    };
    const swap=(fn,smooth)=>{dir.classList.add("filtering");fn();toTop(smooth!==false)};
    tabs.forEach(b=>b.addEventListener("click",()=>{
      cat=b.dataset.cat;setTabs();
      history.replaceState(null,"",cat==="all"?location.pathname+location.search:"#"+cat);
      swap(apply);
    }));
    seg.forEach(b=>b.addEventListener("click",()=>{tier=b.dataset.tier;seg.forEach(x=>x.setAttribute("aria-pressed",x===b?"true":"false"));swap(apply)}));
    q.addEventListener("input",()=>swap(apply,false));
    const clear=$("#clear");
    if(clear)clear.addEventListener("click",()=>{q.value="";cat="all";tier="all";setTabs();seg.forEach((x,i)=>x.setAttribute("aria-pressed",i===0?"true":"false"));history.replaceState(null,"",location.pathname);swap(apply)});
    dirKey=e=>{
      if(e.key==="/"&&document.activeElement!==q&&!/input|textarea/i.test(document.activeElement.tagName)){e.preventDefault();q.focus()}
      if(e.key==="Escape"&&document.activeElement===q){q.value="";apply();q.blur()}
    };
    setTabs();apply();
  }

  }
  addEventListener("resize",()=>tabMoves.forEach(f=>f()));addEventListener("load",()=>tabMoves.forEach(f=>f()));
  document.addEventListener("keydown",e=>{if(dirKey)dirKey(e)});
  initPage();

  /* copy a command */
  document.addEventListener("click",e=>{
    const b=e.target.closest&&e.target.closest(".copy");if(!b)return;
    const text=b.dataset.copy;
    const done=()=>{b.classList.add("done");b.setAttribute("aria-label","Copied");const i=b.innerHTML;b.innerHTML='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
      setTimeout(()=>{b.classList.remove("done");b.setAttribute("aria-label","Copy "+text);b.innerHTML=i},1400)};
    const legacy=()=>{const t=document.createElement("textarea");t.value=text;t.setAttribute("readonly","");t.style.cssText="position:fixed;opacity:0";document.body.appendChild(t);t.select();try{document.execCommand("copy")&&done()}catch(_){}t.remove()};
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,legacy)}else legacy();
  });

  /* soft navigation: the nav stays alive, only the page swaps, and the pill glides */
  const PAGES=new Set(["/","/bot/","/pricing/","/commands/","/team/","/terms/","/privacy/"]);
  const norm=u=>{let p=u.pathname;if(!/\.[a-z0-9]+$/i.test(p)&&!p.endsWith("/"))p+="/";return PAGES.has(p)?p:null};
  curPath=norm(location);
  const cache=new Map();
  const get=p=>{
    if(!cache.has(p))cache.set(p,fetch(p,{credentials:"same-origin"}).then(r=>r.ok?r.text():Promise.reject(r.status)).catch(e=>{cache.delete(p);throw e}));
    return cache.get(p);
  };
  const swapTo=(html,u)=>{
    const d=new DOMParser().parseFromString(html,"text/html");
    document.documentElement.classList.add("soft","seen");
    const tag=$('script[src*="site.js"]');
    [...document.body.children].forEach(n=>{if(!n.matches(".progress,.nav-shell,.pg-ghost,.wh-streak")&&n.tagName!=="SCRIPT")n.remove()});
    [...d.body.children].forEach(n=>{
      if(n.matches(".progress,.nav-shell,.splash")||n.tagName==="SCRIPT")return;
      const c=document.importNode(n,true);
      document.body.insertBefore(c,tag);
    });
    document.title=d.title;
    ["meta[name=description]","link[rel=canonical]"].forEach(q=>{const a=$(q,d),b=$(q);if(a&&b)b.setAttribute(a.tagName==="META"?"content":"href",a.getAttribute(a.tagName==="META"?"content":"href"))});
    curPath=norm(u);
    if(navTo)navTo(curPath);
    const root=document.documentElement;root.style.scrollBehavior="auto";
    const t=u.hash&&$(decodeURIComponent(u.hash));
    if(t)t.scrollIntoView();else scrollTo(0,0);
    root.style.scrollBehavior="";
    words=[];sc=null;initPage();onScroll();
  };
  /* page whoosh: the old page slides away and the new one sweeps in out of a blur. Set WHOOSH to false to switch it off. */
  const WHOOSH=true,ORDER=[...PAGES];let whEnd=null;
  const wrapPage=()=>{
    const kids=[...document.body.children].filter(n=>!n.matches(".progress,.nav-shell,.splash,.pg-ghost,.wh-streak")&&n.tagName!=="SCRIPT");
    const w=document.createElement("div");w.className="pg-wrap";document.body.insertBefore(w,kids[0]);kids.forEach(k=>w.appendChild(k));return w;
  };
  const unwrapPage=w=>{while(w.firstChild)document.body.insertBefore(w.firstChild,w);w.remove()};
  const whoosh=(hp,u)=>{
    if(whEnd)whEnd();
    /* mark the page as already shown BEFORE wrapping it: moving nodes into the wrapper would otherwise restart the opening animations and blank the page */
    document.documentElement.classList.add("soft","seen");
    const dir=ORDER.indexOf(norm(u))>ORDER.indexOf(curPath)?1:-1;
    const streak=document.createElement("div");streak.className="wh-streak"+(dir>0?" r":"");document.body.appendChild(streak);
    const out=wrapPage();out.style.setProperty("--wd",dir);out.classList.add("wh-out");
    let inn=null,arrived=false,done=false,ready=false,html=null,t1,t2;
    const end=()=>{if(done)return;done=true;clearTimeout(t1);clearTimeout(t2);whEnd=null;
      if(inn)unwrapPage(inn);
      if(arrived)out.remove();else unwrapPage(out);
      streak.remove()};
    whEnd=end;
    const arrive=()=>{
      if(done||arrived||!ready||html===null)return;arrived=true;t2=setTimeout(end,1400);
      /* freeze the old page where it is as a see-through ghost, so it keeps fading while the new page arrives */
      const y=scrollY,h0=out.offsetHeight;
      out.style.cssText="position:fixed;top:"+(-y)+"px;left:0;right:0;z-index:30;pointer-events:none;clip-path:inset("+y+"px 0 "+Math.max(0,h0-y-innerHeight)+"px 0)";
      out.style.setProperty("--wd",dir);out.classList.add("pg-ghost");
      out.addEventListener("animationend",()=>out.remove(),{once:true});
      swapTo(html,u);
      inn=wrapPage();inn.style.setProperty("--wd",dir);inn.classList.add("wh-in");
      inn.addEventListener("animationend",end,{once:true});
    };
    /* the old page starts leaving at once; the new one arrives when it has loaded (first visits no longer wait before anything moves) */
    t1=setTimeout(()=>{ready=true;arrive()},140);
    hp.then(h=>{html=h;arrive()},()=>{end();location.href=u.href});
  };
  const go=(u,push)=>{
    const p=norm(u);
    if(navTo&&p&&p!==curPath)navTo(p); /* highlight and label switch the instant you tap, not after the page has loaded */
    if(WHOOSH&&!reduce&&!u.hash){if(push)history.pushState(null,"",p+u.search+u.hash);whoosh(get(p),u);return}
    get(p).then(h=>{
      if(push)history.pushState(null,"",p+u.search+u.hash);
      if(whEnd)whEnd();swapTo(h,u)
    }).catch(()=>{location.href=u.href});
  };
  document.addEventListener("click",e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest&&e.target.closest("a[href]");if(!a||a.target||a.hasAttribute("download"))return;
    const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;
    const p=norm(u);if(!p)return;
    if(p===curPath){if(u.hash)return;e.preventDefault();scrollTo({top:0,behavior:reduce?"auto":"smooth"});return}
    e.preventDefault();go(u,true);
  });
  addEventListener("popstate",()=>{const p=norm(location);if(!p)return;if(p===curPath&&location.hash)return;go(new URL(location.href),false)});
  const warm=e=>{const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;const u=new URL(a.href,location.href);const p=u.origin===location.origin&&norm(u);if(p&&p!==curPath)get(p).catch(()=>{})};
  document.addEventListener("pointerover",warm,{passive:true});document.addEventListener("touchstart",warm,{passive:true});
  /* fetch every page and the team avatar right away so the first visit to a tab is as quick as the second */
  PAGES.forEach(p=>{if(p!==curPath)get(p).catch(()=>{})});
  {const a=new Image();a.decoding="async";a.src="/assets/jay.webp";if(a.decode)a.decode().catch(()=>{})}

  onScroll();
})();