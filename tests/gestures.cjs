const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:8000/";

async function simulate(page, demo) {
  const stats=await page.evaluate(async demo=>{
    const root=document.documentElement;
    const link=document.querySelector(demo?".sidebar .nav-item.is-active":".nav-links a.is-active");
    const lens=link.closest("[data-lg-track]").querySelector(".lg-lens");
    const frames = demo ? ["far","mid","near","front"].map(depth=>
      document.querySelector('#seasonalStarfield [data-depth="'+depth+'"]')).concat(document.querySelector("#seasonalAuroraTopGlow canvas"))
      : [document.querySelector("#seasonalGarland .starlight")];
    const motion=frames.map(el=>el.getAnimations()[0]);
    await Promise.all(motion.map(a=>a.ready));
    const start=motion.map(a=>a.currentTime);
    const y = window.scrollY;
    const initial=lens.style.getPropertyValue("--lg-mx");
    const sample=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const dispatch=e=>{ if(!link.dispatchEvent(e)) throw Error("Blocked native input: "+e.type); };
    dispatch(new Event("gesturestart",{bubbles:true,cancelable:true}));
    for(let i=0;i<16;i++){
      dispatch(new WheelEvent("wheel",{bubbles:true,cancelable:true,deltaY:i%2?1.125:-.75,ctrlKey:i%3===0}));
      dispatch(new Event("gesturechange",{bubbles:true,cancelable:true}));
      dispatch(new PointerEvent("pointerover",{bubbles:true,pointerType:"mouse"}));
      dispatch(new PointerEvent("pointermove",{bubbles:true,pointerType:"mouse",clientX:i*33}));
      await sample();
      if(!root.hasAttribute("data-aurora-gesture")||link.hasAttribute("data-glint")||
         initial!==lens.style.getPropertyValue("--lg-mx")) throw Error("Gesture crossed into hover feedback");
    }
    dispatch(new Event("gestureend",{bubbles:true,cancelable:true}));
    if(y!==window.scrollY) throw Error("Synthetic input caused a manual scroll");
    return motion.map((a,i)=>{
      if(a!==frames[i].getAnimations()[0] || a.playState!=="running" || !(a.currentTime>start[i])) throw Error("Interrupted scene: "+a.animationName);
      return [a.animationName,Math.round(a.currentTime-start[i])];
    });
  },demo);
  console.log(demo?"demo":"site","stationary gesture",stats);
  await page.waitForFunction(()=>!document.documentElement.hasAttribute("data-aurora-gesture"));
}

async function test(engine) {
  const browser=await engine.launch();
  try {
    const page=await browser.newPage({viewport:{width:1360,height:820},deviceScaleFactor:2,reducedMotion:"no-preference"});
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>console.error(e.message));
    page.on('console',m=>{if(m.type()==="error") console.error(m.text())});
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,"platform",{value:"MacIntel"});
      Object.defineProperty(navigator,"userAgentData",{value:undefined});
    });
    await page.clock.setFixedTime(new Date(2026,11,16,10));
    await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base);
    await page.waitForSelector("html[data-mac-motion] .site-nav .lg-lens",{state:"attached"});
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('.nav-links a[href="#ekranlar"]').click();
    await page.waitForFunction(()=>document.querySelector("#ekranlar").getBoundingClientRect().top<250);
    await page.waitForTimeout(800);
    await page.waitForSelector("#seasonalGarland .starlight",{state:"attached"});
    await simulate(page,false);
    await page.mouse.move(710,580);
    for(const delta of [95,155,260,420,580,460,-360,-230,180,300,160,60,12,5,1]){
      await page.mouse.wheel(0,delta);
      await page.waitForTimeout(25);
    }
    await page.waitForTimeout(550);
    const geometry=await page.evaluate(()=>{
      const a=document.querySelector(".nav-links a.is-active");
      const l=document.querySelector(".nav-links .lg-lens").getBoundingClientRect();
      const r=a.getBoundingClientRect();
      return [Math.abs(l.left-r.left),Math.abs(l.width-r.width),window.scrollY];
    });
    assert(geometry[0]<2 && geometry[1]<2 && geometry[2]>0,JSON.stringify(geometry));
    await page.goto(base+"demo/");
    await page.waitForSelector("#seasonalStarfield img");
    await page.waitForSelector("#seasonalAuroraTopGlow[data-light]");
    await page.waitForSelector(".sidebar .nav-item.is-active");
    await page.waitForTimeout(500);
    await simulate(page,true);
    await page.click('.sidebar-footer .nav-item[data-view=settings]');
    await page.waitForSelector('#view-settings.is-active');
    await page.waitForFunction(()=>!document.documentElement.classList.contains("is-switching-view"));
    await page.mouse.move(680,470);
    await page.evaluate(()=>{
      const field=document.querySelector("#seasonalStarfield");
      const sprites=[...field.querySelectorAll("img[data-depth]")];
      if(!sprites.length || new Set(sprites.map(el=>el.src)).size>10) throw Error("Unshared snow textures");
      const animations=sprites.map(el=>el.getAnimations()[0]);
      const initial=animations.map(a=>a.currentTime);
      let cancelled=0, wheels=0, peak=0;
      window.addEventListener("wheel",e=>{wheels++; if(e.defaultPrevented)cancelled++},{passive:true});
      window.addEventListener("scroll",e=>{
        peak=Math.max(peak,e.target===document ? scrollY : e.target.scrollTop);
      },{capture:true,passive:true});
      window.motionReport=()=>({wheels,cancelled,peak,continuous:animations.every((a,i)=>
        a.playState==="running" && a.currentTime>initial[i] && sprites[i].getAnimations()[0]===a)});
    });
    for(const delta of [5,15,30,70,110,90,50,24,16,6,2,1,-30,-60,-50,-15,-1]){
      await page.mouse.wheel(0,delta);
      await page.waitForTimeout(20);
    }
    await page.waitForTimeout(350);
    const report=await page.evaluate(()=>window.motionReport());
    console.log(engine.name(),"native scroll",report);
    assert(report.peak>50 && report.wheels>0 && !report.cancelled && report.continuous,JSON.stringify(report));
    const navigation=await page.evaluate(async()=>{
      const garland=document.querySelector('#seasonalGarland')
      const art=[...garland.children]
      const field=document.querySelector('#seasonalStarfield')
      const first=field.firstElementChild
      const sky=document.querySelector('#seasonalAuroraTopGlow canvas')
      const motion=[first,sky,art[1]].map(e=>e.getAnimations()[0])
      const changes=new MutationObserver(records=>{replacements+=records.length})
      let replacements=0
      changes.observe(garland,{childList:true})
      const frame=()=>new Promise(r=>requestAnimationFrame(r))
      const durations=[]
      for (const view of ['home','calendar','notes','holidays','aurora-ai','settings','home','calendar','notes','holidays','aurora-ai','settings']){
        const start=performance.now()
        Router.navigate(view)
        durations.push(Math.round(performance.now()-start))
        await frame()
        await frame()
        if(!document.querySelector('#view-'+view+'.is-active'))throw Error("Wrong panel "+view)
      }
      await new Promise(r=>setTimeout(r,540))
      changes.disconnect()
      if (replacements || !art.every((el,i)=>garland.children[i]===el) || field.firstElementChild!==first ||
          !motion.every(a=>a.playState==='running' && a.effect.target.isConnected)) throw Error('Scene rebuilt on tab change')
      return {replacements,dispatchMs:durations}
    })
    console.log(engine.name(),'navigation',JSON.stringify(navigation))
    await page.click(".nav-item[data-view=notes]")
    await page.waitForSelector("#notesGrid > *",{state:"attached"})
    await page.goBack()
    await page.waitForSelector("#view-settings.is-active")
    await page.goForward()
    await page.waitForSelector("#view-notes.is-active")
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(()=>[...document.querySelectorAll("#seasonalStarfield img")].every(c=>!c.getAnimations().length));
    console.log(engine.name(),"gesture isolation OK");
  } finally { await browser.close(); }
}
(async()=>{for(const engine of [webkit,chromium])await test(engine)})().catch(e=>{console.error(e); process.exitCode=1});
