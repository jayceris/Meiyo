/* Meiyo site behaviour. Everything degrades gracefully without it. */
(()=>{
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine=matchMedia("(hover:hover) and (pointer:fine)").matches;
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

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

  /* sliding pill behind nav links */
  const links=$(".links"), pill=$(".links .pill");
  if(links&&pill){
    const place=a=>{
      if(!a){pill.style.opacity=0;return}
      pill.style.opacity=1;pill.style.width=a.offsetWidth+"px";pill.style.transform="translateX("+a.offsetLeft+"px)";
    };
    const cur=$("a[aria-current=page]",links);
    $$("a",links).forEach(a=>{a.addEventListener("mouseenter",()=>place(a));a.addEventListener("focus",()=>place(a))});
    links.addEventListener("mouseleave",()=>place(cur));
    addEventListener("load",()=>place(cur));addEventListener("resize",()=>place(cur));
    place(cur);
  }

  /* light that follows the pointer: hero medallion + headline */
  const stage=$(".stage"), hero=$(".hero, .bot-hero"), h1=$("h1");
  if(fine&&!reduce&&hero){
    let raf=0,px=0,py=0;
    const move=e=>{px=e.clientX;py=e.clientY;if(!raf)raf=requestAnimationFrame(apply)};
    const apply=()=>{
      raf=0;
      if(h1){const r=h1.getBoundingClientRect();h1.style.setProperty("--hx",(px-r.left)+"px");h1.style.setProperty("--hy",(py-r.top)+"px")}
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

  /* gentle reveal of large blocks */
  const rv=$$(".rv");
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
  const fmt=n=>Number(n).toLocaleString("en-US");
  window.meiyoCount=(el,to)=>{
    if(!el)return;
    to=Number(to);
    if(reduce||!isFinite(to)){el.textContent=fmt(to);return}
    const from=Number(String(el.textContent).replace(/\D/g,""))||0, t0=performance.now(), d=1400;
    const step=t=>{const k=clamp((t-t0)/d,0,1),e=1-Math.pow(1-k,4);el.textContent=fmt(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
  };
  $$("[data-count]").forEach(el=>{
    const to=el.dataset.count, suffix=el.dataset.suffix||"";
    if(!("IntersectionObserver" in window)){el.textContent=to+suffix;return}
    const io=new IntersectionObserver(es=>es.forEach(en=>{
      if(!en.isIntersecting)return;io.disconnect();
      if(reduce){el.textContent=to+suffix;return}
      const t0=performance.now();
      const step=t=>{const k=clamp((t-t0)/1500,0,1),e=1-Math.pow(1-k,4);el.textContent=Math.round(to*e)+suffix;if(k<1)requestAnimationFrame(step)};
      requestAnimationFrame(step);
    }));
    io.observe(el);
  });

  /* live Discord numbers */
  const gid="1567603943968735243", code="meiyo";
  if($("#dMembers")||$("#liveOnline")){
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
          if(inv.approximate_member_count!=null)meiyoCount($("#dMembers"),inv.approximate_member_count);
          if(inv.approximate_presence_count!=null){meiyoCount($("#dOnline"),inv.approximate_presence_count);const l=$("#liveOnline");if(l){l.textContent=fmt(inv.approximate_presence_count);const w=l.closest(".live");if(w)w.hidden=false}}
        }
        if(wid&&Number.isFinite(wid.presence_count)){meiyoCount($("#dOnline"),wid.presence_count);const l=$("#liveOnline");if(l){l.textContent=fmt(wid.presence_count);const w=l.closest(".live");if(w)w.hidden=false}}
      }catch(e){/* stats are optional */}
    };
    load();setInterval(load,300000);
  }

  /* bot page: search + category filter */
  const grid=$("#feats");
  if(grid){
    const cards=$$(".feat",grid), chips=$$(".chip-b"), q=$("#q"), out=$("#shown"), none=$("#none");
    let cat="all";
    const apply=()=>{
      const term=(q.value||"").trim().toLowerCase();
      let n=0;
      cards.forEach(c=>{
        const ok=(cat==="all"||c.dataset.cat.split(" ").includes(cat))&&(!term||c.textContent.toLowerCase().includes(term)||c.dataset.k.includes(term));
        c.classList.toggle("hide",!ok);if(ok)n++;
      });
      out.textContent=n+(n===1?" feature":" features");
      none.classList.toggle("show",n===0);
      grid.classList.toggle("wide-off",cat!=="all"||!!term);
    };
    const swap=fn=>{
      if(document.startViewTransition&&!reduce){document.startViewTransition(fn)}else fn();
    };
    chips.forEach(b=>b.addEventListener("click",()=>{
      cat=b.dataset.cat;chips.forEach(x=>x.setAttribute("aria-pressed",x===b?"true":"false"));swap(apply);
    }));
    q.addEventListener("input",()=>swap(apply));
    document.addEventListener("keydown",e=>{if(e.key==="/"&&document.activeElement!==q&&!/input|textarea/i.test(document.activeElement.tagName)){e.preventDefault();q.focus()}});
    apply();
  }

  onScroll();
})();
