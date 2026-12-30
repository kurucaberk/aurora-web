const assert=require('node:assert/strict')
const { chromium, webkit }=require('playwright')
const base=process.env.BASE_URL || 'http://127.0.0.1:8000/'
async function checkWeekInChat(page) {
  await page.waitForSelector("#aiHubInput");
  await page.waitForFunction(()=>!document.documentElement.classList.contains("is-switching-view"));
  await page.evaluate(async()=>{
    for (const id of ["seasonalStarfield","seasonalAuroraTopGlow"]) {
      const el=document.getElementById(id);
      if (!el.getClientRects().length || getComputedStyle(el).visibility==="hidden") throw Error("Missing "+id);
      const motion=el.querySelector("canvas, [data-depth]").getAnimations()[0];
      if (!motion || motion.playState!=="running") throw Error("Paused "+id);
      await motion.ready;
      const t=motion.currentTime;
      for(let i=0;i<10 && !(motion.currentTime>t);i++) await new Promise(r=>setTimeout(r,50));
      if (!(motion.currentTime>t)) throw Error("Frozen "+[id,t,motion.currentTime,motion.playState,motion.animationName,document.documentElement.className]);
    }
    const css=getComputedStyle(document.querySelector(".ai-hub-shell"));
    if(!css.backgroundColor.startsWith("rgba(") || !(css.backdropFilter || css.webkitBackdropFilter || "").includes("blur(2px)")) {
      throw Error("AI glass "+css.backgroundColor+" "+(css.backdropFilter||css.webkitBackdropFilter));
    }
    const draft = WeekPlan.command("düne bir yıl dönümü oluştur Ford Son Binişimdi diye").calendarPlan;
    const timed = WeekPlan.command("saat 12.00",draft).calendarPlan;
    const untimed = WeekPlan.command("saat önemli değil tüm günde olur dün tarihine Ford Son Binişim diye",draft).calendarPlan;
    const yesterday = DateUtils.toLocalDateStr(DateUtils.addDays(new Date(),-1));
    if (draft?.startDate!==yesterday || timed?.title!=="Ford Son Binişimdi" || timed.time!=="12:00" ||
        untimed?.title!=="Ford Son Binişim" || !untimed.allDay || untimed.time!=="" || untimed.startDate!==yesterday ||
        WeekPlan.command("vazgeç",draft).calendarPlan) throw Error("Lost anniversary context");
    const quick = "yarın agalarla keyif";
    if (TextUtils.quickType(quick,DateTimeParser.extract(quick),"note")!=="event" ||
        TextUtils.quickType("yarın not al",DateTimeParser.extract("yarın not al"),"event")!=="note" ||
        TextUtils.quickLabel("agalarla keyif","Geçirme")!=="Keyif") throw Error("Quick plan type or label");
    const sunday=new Date(2026,11,27);
    const plan=WeekPlan.suggest("Gelecek haftayı vize haftası olarak işaretle",sunday);
    if (plan?.date!=="2026-12-28" || plan.endDate!=="2027-01-03" || WeekPlan.dates({...plan,endDate:"2027-01-04"})) throw Error("Wrong year boundary");
    if (WeekPlan.suggest("Gelecek hafta salı final sınavı ekle") ||
        WeekPlan.suggest("Öbür hafta final haftası mı?") ||
        WeekPlan.suggest("Bu hafta final haftası, işaretleme")) throw Error("Unexpected week proposal");
  });
  const count = () => page.evaluate(()=>DataStore.getAllItems().filter(i=>i.title==="Final haftası" && !i.time && i.type==="event").length);
  const before=await count();
  await page.fill("#aiHubInput","öbür haftam final haftası işaret o haftayı");
  await page.click("#aiHubSendBtn");
  const btn=page.locator('#aiHubMessages [data-week-start="2026-12-21"]').last();
  await btn.waitFor({state:"visible",timeout:5000});
  assert.match(await btn.innerText(),/21\.12\.2026.*27\.12\.2026/);
  assert.equal(await btn.getAttribute("data-saved"), "true");
  assert.equal(await count(),before+7);
  await page.evaluate(async()=>{
    const plan={...AuroraAiHub.messages.at(-1).actions[0],op:"addWeek"};
    if ((await DataStore.createWeek(plan))?.length!==0) throw Error("Duplicate week");
    for (const day of WeekPlan.dates(plan)) {
      if (DataStore.getItemsByDate(day).filter(i=>i.title===plan.title && !i.time).length!==1) throw Error("Missing day "+day);
    }
  });
  await btn.click();
  await page.waitForSelector("#view-calendar.is-active");
  assert.equal(await page.evaluate(()=>CalendarView.selectedDate),"2026-12-21");
  await page.evaluate(async()=>{
    const originalDay=CalendarView.selectedDate;
    CalendarView.focusDate("2020-12-26");
    if ($("calItemType").value!=="anniversary" || !$("calItemType").querySelector('[value="event"]').disabled) throw Error("Past day guard");
    $("calItemTitle").value="Ford Son Binişim";
    $("calItemForm").requestSubmit();
    const instance = year=>DataStore.getItemsByDate(year+"-12-26").find(i=>i.title==="Ford Son Binişim");
    if (instance(2019) || Annual.displayTitle(instance(2021))!=="Ford Son Binişim · 1. senesi" ||
        Annual.displayTitle(instance(2022))!=="Ford Son Binişim · 2. senesi" || instance(2020).id!==instance(2021).id) throw Error("Past anniversary");
    CalendarView.focusDate("2020-12-26");
    CalendarView.renderDetail();
    const anniversaryCard = document.querySelector("#calDayItemsList .day-item-card.is-anniversary");
    const restingStyle = () => [getComputedStyle(anniversaryCard).opacity,
      getComputedStyle(anniversaryCard.querySelector(".day-item-title")).fontStyle].join("/");
    if (!anniversaryCard?.querySelector(".time-passed-badge") || restingStyle() !== "0.5/italic") {
      throw Error("Missing past-date styling");
    }
    const dayList = document.querySelector("#calDayItemsList");
    for (const animation of CalendarView._dayMotions || []) {
      if (animation.effect.getTiming().iterations!==1) throw Error("Day transition repeated");
      for(const t of [0,.5,.99,1]){
        animation.currentTime=animation.effect.getTiming().duration*t;
        if (restingStyle()!=="0.5/italic" || getComputedStyle(dayList).opacity!=="1") throw Error("Day style changed during transition");
      }
      animation.finish();
    }
    if (getComputedStyle(dayList).transform!=="none" || getComputedStyle(dayList).opacity!=="1") throw Error("Day list did not settle");
    DataStore.deleteItem(instance(2020).id);
    CalendarView.focusDate(originalDay);
    await DataStore.whenWritesSettled();
    Toast.show("Etkinlik eklendi");
  });
  await page.waitForSelector("#toast.is-visible");
  await page.evaluate(()=>{
    const rect=$("toast").getBoundingClientRect();
    if (Math.abs(rect.left+rect.width/2-innerWidth/2)>2 || rect.top<0 || rect.top>150) throw Error("Toast is off center");
  });
  await page.click('.nav-item[data-view="aurora-ai"]');
  await page.waitForFunction(()=>!document.documentElement.classList.contains("is-switching-view"));
  assert.equal(await page.locator("#aiHubMessages .ai-hub-msg").last().evaluate(el=>getComputedStyle(el).animationName),"none");
  await page.fill("#aiHubInput","hepsini kaldır");
  await page.click("#aiHubSendBtn");
  await page.waitForFunction(()=>!AuroraAiHub.sending);
  assert.equal(await count(),before);
  assert.match(await page.locator("#aiHubMessages .ai-hub-msg").last().innerText(),/7 kaydı kaldırdım/);
  for (const prompt of ["düne bir yıl dönümü oluştur Ford Son Binişimdi diye","saat 12.00"]) {
    await page.fill("#aiHubInput",prompt);
    await page.click("#aiHubSendBtn");
    await page.waitForFunction(()=>!AuroraAiHub.sending);
  }
  await page.evaluate(()=>{
    const item = DataStore.getAllItems().find(it=>it.title==="Ford Son Binişimdi");
    if (item?.time!=="12:00" || Annual.kind(item)!=="anniversary" || !Annual.displayTitle(item).endsWith("1. senesi")) throw Error("Annual chat follow-up");
  });
}

async function checkSnow(page, reduced) {
  const counts = await page.evaluate(still => {
    const field = document.getElementById("seasonalStarfield");
    if (!field || getComputedStyle(field).pointerEvents !== "none") throw Error("Snow must be behind controls");
    let lastSize = 0, lastTime = Infinity;
    const result = [];
    for (const depth of ["far","mid","near","front"]) {
      const group = Array.from(field.querySelectorAll('[data-depth="'+depth+'"]'));
      if (!group.length) throw Error("Missing snow depth "+depth);
      const sizes = [], times = [];
      for (const flake of group) {
        const css = getComputedStyle(flake);
        const size = parseFloat(css.width);
        const duration = parseFloat(css.getPropertyValue("--fall"));
        if (!(size>lastSize && duration<lastTime && parseFloat(css.opacity)>0)) throw Error("Incorrect depth "+depth);
        const motions = flake.getAnimations().map(a=>a.animationName);
        const required = document.documentElement.matches("[data-mac-motion], [data-touch-motion]")
          ? [depth==="far"?"macDistantSnow":"macSnowfall"]
          : depth==="far" ? ["crystalFall"] : ["crystalFall","snowFlutter"];
        if (still ? motions.length : motions.length!==required.length || required.some(name=>!motions.includes(name)))
          throw Error("Snow motion "+depth+" "+motions);
        sizes.push(size);
        times.push(duration);
      }
      const example = group[0];
      const tile = document.createElement("canvas");
      tile.width = tile.height = 64;
      const ctx = tile.getContext("2d");
      ctx.drawImage(example,0,0,64,64);
      if (!ctx.getImageData(32,32,1,1).data[3]) throw Error("Blank snow");
      lastSize = Math.max(...sizes);
      lastTime = Math.min(...times);
      result.push(group.length);
    }
    return result;
  }, reduced);
  assert.ok(counts[0]>counts[1] && counts[1]>counts[2] && counts[2]>counts[3]);
  assert.ok(counts.reduce((sum,n)=>sum+n,0)<=80);
}

async function checkPanorama(page, dark) {
  await page.waitForFunction(mode=>document.getElementById("seasonalAuroraTopGlow")?.dataset.light===mode,
    dark ? "aurora" : "lake");
  const coverage = await page.evaluate(() => {
    const sky = document.getElementById("seasonalAuroraTopGlow");
    const crop = getComputedStyle(sky).backgroundPosition.split(",").pop().trim();
    return [...sky.querySelectorAll("canvas")].map(layer=>{
      const css = getComputedStyle(layer);
      const {width:w,height:h} = layer;
      const pixels = layer.getContext("2d").getImageData(0,0,w,h).data;
      let sky=0, water=0, shore=0;
      for(let y=0; y<h; y++) for(let x=0; x<w; x++) {
        if(pixels[(y*w+x)*4+3]<12) continue;
        if(y/h<.59) sky++;
        else if(y/h>=.685) water++;
        else shore++;
      }
      return {sky,water,shore,aligned:css.objectFit==="cover" && css.objectPosition===crop};
    });
  });
  assert.equal(coverage.length,3);
  for(const c of coverage) {
    assert.ok(c.aligned && !c.shore,JSON.stringify(c));
    assert.ok(dark ? c.sky>100 : c.sky===0 && c.water>50, JSON.stringify(c));
  }
}

async function test(engine,width) {
  const b=await engine.launch({executablePath:engine===chromium ? process.env.CHROMIUM_PATH : engine.executablePath()})
  try {
    const p=await b.newPage({viewport:{width,height:870},hasTouch:width<769,colorScheme:'light'})
    const errors=[]
    p.setDefaultTimeout(4800)
    p.on('pageerror', e=>errors.push(e.message))
    p.on('console', msg=>{if(msg.text().includes('INIT ERROR')) errors.push(msg.text())})
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
    await p.clock.setFixedTime(new Date(2026,11,16,10))
    await p.goto(base)
    await p.evaluate(()=>{
      const signature=id=>{
        const card=document.querySelector(id+" .download-box");
        const box=card.getBoundingClientRect(),style=getComputedStyle(card);
        return [box.left,box.right,style.padding,style.backgroundImage,style.backgroundColor,
          style.borderRadius,style.boxShadow,getComputedStyle(card.querySelector("h2")).fontSize].join("|");
      };
      if(signature("#legacy")!==signature("#indir"))throw Error("Legacy and download surfaces differ");
      if(document.querySelector("#legacySignup").href!=="https://tally.so/r/VpVoPa")throw Error("Missing opt-in link");
    });
    await p.evaluate(()=>document.fonts.ready)
    assert.equal(await p.locator('[data-release]').innerText(),'Son sürüm')
    assert.match(await p.locator('#unsignedNotice').innerText(),/yayıncı imzası/)
    assert((await p.locator('#winDownloadCard').innerText()).includes('Windows 10/11'))
    assert((await p.locator('#macDownloadCard').innerText()).includes('macOS 12+'))
    assert(await p.locator('.brand img').evaluate(e=>e.naturalWidth>0 && e.clientWidth>0))
    await p.emulateMedia({colorScheme:'dark'})
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark')
    await p.emulateMedia({colorScheme:'light'})
    await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-theme'))
    // Measure immediately, before a color transition could conceal mixed themes.
    for(const size of width<769?[320,360,375,412,430,390]:[768,950,1024,1161,1672,1920,1360]){
      await p.setViewportSize({width:size,height:size===1920?745:870})
      const problems=await p.evaluate(()=>{
        const q=s=>document.querySelector(s), issues=[]
        const rect=s=>q(s).getBoundingClientRect()
        const nav=rect('.site-nav'), bar=rect('.nav-actions'), cta=rect('.nav-actions .btn')
        if(innerWidth<950 && rect('.hero').height<innerHeight/2-1)issues.push('hero too short')
        if(innerWidth>=950 && (rect('.nav-links a').height<40 || rect('.nav-links').right>bar.left || rect('.nav-links').left<rect('.brand').right))issues.push('nav hit area')
        if(rect('.brand').right>bar.left || bar.right>nav.right || cta.height>44 || cta.top<nav.top || cta.bottom>nav.bottom)issues.push('header bounds')
        if(document.documentElement.scrollWidth>innerWidth || rect('.nav-inner').width<q('.nav-inner').scrollWidth-1)issues.push('overflow')
        if(Math.abs(rect('.hero .btn-secondary').top-rect('.hero .btn-primary').top)>2)issues.push('split CTA')
        for(const el of document.querySelectorAll('.hero-cta a,.nav-actions a,.tour-picker button')){
          if(el.clientWidth && el.scrollWidth>el.clientWidth+1)issues.push('label overflow '+el.innerText)
        }
        const choices=[...document.querySelectorAll('.tour-picker button')]
        if(innerWidth<=640){
          const cells=choices.map(b=>b.getBoundingClientRect())
          if(cells.some(c=>c.height<46 || c.left<14 || c.right>innerWidth-14)
            || cells[1].left-cells[0].right<10 || cells[2].top-cells[0].bottom<10)issues.push('tour spacing')
          if(rect('.hero h1').top-nav.bottom<90 || rect('.hero-sub').top-rect('.hero h1').bottom<12)issues.push('hero spacing')
        }
        if(choices.some(b=>b.getBoundingClientRect().right>rect('.tour-picker').right+1))issues.push('tour edge')
        for(const dark of [true,false]){
          q('#siteThemeToggle').click()
          if(innerWidth>=950){
            const hero=getComputedStyle(q('.hero'))
            if(!hero.backgroundPosition.endsWith('35%') || rect('.hero').height<Math.min(innerWidth/3,innerHeight*.85)-1)issues.push('landscape crop '+hero.backgroundPosition)
          }
          if(innerWidth===1920){
            const landscape=rect('.hero'), picker=rect('.tour-picker')
            console.log('landscape',landscape.height)
            if(landscape.height<632 || picker.top<540 || picker.bottom>landscape.bottom || rect('.hero-cta').bottom>=picker.top)issues.push('wide landscape layout '+landscape.height+' '+picker.top)
          }
          const bg=dark?'rgb(0, 16, 34)':'rgb(231, 242, 250)'
          if(getComputedStyle(document.body).backgroundColor!==bg)issues.push('page palette')
          for(const s of ['.hero .btn-primary','.site-nav .btn-primary']){
            const st=getComputedStyle(q(s))
            if(st.backgroundColor!==(dark?'rgb(150, 248, 215)':'rgb(0, 100, 80)') || st.color!==(dark?'rgb(0, 41, 50)':'rgb(255, 255, 255)'))issues.push(s+' '+st.backgroundColor+' '+st.color)
          }
        }
        return issues
      })
      if(size===1920 && process.env.CI){
        await p.evaluate(()=>document.querySelector('#siteThemeToggle').click())
        await p.screenshot({path:engine.name()+'-1920-landscape.png'})
        await p.evaluate(()=>document.querySelector('#siteThemeToggle').click())
      }
      assert.deepEqual(problems,[],size+'px '+problems.join(', '))
    }
    await p.emulateMedia({colorScheme:'dark'})
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    assert.equal(await p.locator('html').getAttribute('data-theme'),null,'Manual theme preserved')
    await p.emulateMedia({colorScheme:'light'})
    assert.equal(await p.locator('.tour-picker button').count(),6)
    const choices=p.locator('.tour button[aria-controls]')
    assert.equal(await choices.count(),6)
    const panel=p.locator('.tour-panel:not([hidden])')
    for(const choice of await choices.all()){
      await choice.click()
      assert.equal(await panel.count(),1)
      assert.equal(await panel.getAttribute('id'),await choice.getAttribute('aria-controls'))
      await panel.locator('.tour-image').click()
      await p.waitForSelector('#imageViewer[open]')
      await p.locator('#imageViewer img').evaluate(e=>e.decode())
      assert.match(await panel.locator('img').getAttribute('src'),/-light\.jpg\?v=342$/)
      for (const mode of ['dark','light']) {
        await p.evaluate(m=>window.AuroraWebTheme.set(m),mode)
        await p.locator('#imageViewer img').evaluate(e=>e.decode())
        assert.equal(await p.locator('#imageViewer img').getAttribute('data-screen'),(await panel.getAttribute('id')).slice(5))
        assert(await p.locator('#imageViewer img').evaluate((e,m)=>e.src.endsWith('-'+m+'.jpg?v=342') && e.naturalWidth===1360,mode))
      }
      await p.click('#imageViewer button')
    }
    await choices.first().click()
    for (const theme of ['light','dark']) {
      await panel.locator('img').evaluate(e=>e.decode())
      assert(await panel.locator('img').evaluate((e,t)=>e.naturalWidth>0 && e.src.endsWith('-'+t+'.jpg?v=342'),theme))
      await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
      assert(await p.evaluate(()=>{
        const nav=document.querySelector('.site-nav'),style=getComputedStyle(nav)
        return document.querySelector('.hero').getBoundingClientRect().top<=1 &&
          document.querySelector('.hero-copy').getBoundingClientRect().top>=nav.getBoundingClientRect().bottom &&
          style.backgroundColor.startsWith('rgba') && (style.backdropFilter||style.webkitBackdropFilter||'').includes('blur')
      }))
      await p.waitForFunction(()=>document.querySelector('#seasonalGarland')?.dataset.foliage===(document.documentElement.dataset.theme==='dark'?'pine':'frost'))
      const scene=await p.locator('.hero').first().evaluate(el=>getComputedStyle(el).backgroundImage)
      assert(scene.includes("rgba(0, 0, 0, 0.06)"), "Missing landing panorama shade")
      assert(scene.includes(theme==='light'?'polar-morning.webp':'aurora-night.webp'))
      await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))))
      if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-hero-'+theme+'.png'})
      await p.click('#siteThemeToggle')
    }
    await p.click('#siteThemeToggle')
    await p.evaluate(()=>localStorage.setItem('aurora.portrait.v1','igloo'))
    await panel.locator('a').click()
    await p.waitForSelector('.cal-day-cell')
    assert.equal(await p.getAttribute('html','data-theme'),'dark')
    assert.equal(await p.getAttribute('#themeSelector [aria-checked=true]','data-theme-choice'),'dark')
    await p.evaluate(()=>document.querySelector('#themeSelector [data-theme-choice=system]').click())
    assert.equal(await p.getAttribute('html','data-theme'),null)
    if(width<=768) {
      const row = await p.locator('#calMobileUpcomingList .cal-upcoming-item').first().elementHandle()
      await p.setViewportSize({width,height:812})
      await p.waitForTimeout(260)
      assert(await row.evaluate(el=>el.isConnected),'Mobile browser chrome should not rebuild the list')
      await p.setViewportSize({width,height:870})
    }
    await p.waitForTimeout(400)
    await p.evaluate(async()=>{
      const api=window.__AURORA_DEMO_ADAPTER__.ai;
      const history=(await api.sessions.get("demo_chat_1")).session.messages;
      for (const message of ["düzelt bu durumu","bugünkü çakışmayı düzelt"]) {
        const {actions}=await api.chat({message,history});
        if (actions.length!==1 || actions[0].op!=="reschedule" || !actions[0].itemId)
          throw Error("Expected an existing event move: "+JSON.stringify(actions));
      }
      if ((await api.chat({message:"bunu düzelt"})).actions.length) throw Error("Missing context proposed an event");
    })
    assert.equal(await p.locator('#auroraDemoBar .demo-bar-pill').innerText(),'Demo')
    assert(await p.locator('.brand-logo-img,.demo-mobile-icon').evaluateAll(els=>els.some(e=>e.naturalWidth>0 && e.clientWidth>0)))
    assert(await p.evaluate(()=>{
      const garland=document.querySelector('#seasonalGarland').getBoundingClientRect()
      const sidebar=document.querySelector('.sidebar').getBoundingClientRect()
      return (innerWidth>768 ? Math.abs(garland.y+garland.height/2-sidebar.bottom)<3
        : Math.abs(garland.y+garland.height/2-sidebar.top)<2) &&
        getComputedStyle(document.querySelector('#seasonalStarfield [data-depth]')).animationName===(document.documentElement.matches("[data-mac-motion], [data-touch-motion]")?'macDistantSnow':'crystalFall') &&
        getComputedStyle(document.querySelector('#seasonalAuroraTopGlow canvas')).animationName==='polarCurtain' && getComputedStyle(document.querySelector('#seasonalAuroraTopGlow')).transform==='none'
    }))
    assert.equal(await p.locator('#seasonalGarland canvas').count(),3)
    if(width>768) {
      assert.equal(await p.locator('.nav-list .nav-item:visible').count(),5)
      assert.equal(await p.locator('.sidebar-footer .profile-initials').innerText(),'M')
      const profile = p.locator('.sidebar-footer .nav-item[data-view=settings]')
      await profile.click()
      await p.waitForSelector('#view-settings.is-active')
      await p.mouse.move(1,1)
      await p.waitForTimeout(400)
      const state = await profile.evaluate(el => {
        const css=getComputedStyle(el)
        return [css.boxShadow.includes("15px"),css.outlineStyle,css.borderTopColor]
      })
      assert.deepEqual(state,[true,'none','rgba(0, 0, 0, 0)'])
      await p.click('.nav-item[data-view=calendar]')
      await p.waitForSelector('#view-calendar.is-active')
    } else {
      assert(await p.locator('.nav-list [data-view=settings]').isVisible())
    }
    if(width>768 && await p.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches)){
      const nav=p.locator('.nav-item[data-view=notes]').first()
      const brand=p.locator('#sidebarBrandBtn')
      await brand.hover()
      assert.equal(await brand.getAttribute('data-glint'),null)
      assert.equal(await brand.evaluate(el=>getComputedStyle(el).boxShadow),'none')
      const before=await nav.boundingBox()
      await nav.hover()
      await p.waitForFunction(()=>document.querySelector('.nav-item[data-view=notes]').hasAttribute('data-glint'))
      assert.equal(await nav.getAttribute('data-glint'),'pill')
      const after=await nav.boundingBox()
      assert(Math.abs(after.x-before.x)<1 && Math.abs(after.y-before.y)<1)
    }
    await checkSnow(p,false)
    // Simulate hiding a tab even when the CI browser has a single visible page.
    await p.evaluate(async()=>{
      const layers=['#seasonalStarfield [data-depth]','#seasonalStarfield [data-depth=near]','#seasonalAuroraTopGlow canvas','#seasonalGarland .starlight']
        .map(selector=>document.querySelector(selector))
      const animations=layers.flatMap(node=>node.getAnimations())
      await Promise.all(animations.map(a=>a.ready))
      const before=animations.map(a=>a.currentTime)
      const visibility=hidden=>{
        Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
        document.dispatchEvent(new Event('visibilitychange'))
      }
      visibility(true)
      if(layers.some(el=>getComputedStyle(el).animationPlayState!=='paused'))throw Error('Hidden animation still running')
      window.dispatchEvent(new Event('resize'))
      await new Promise(r=>setTimeout(r,250))
      visibility(false)
      delete document.hidden
      if(animations.some((a,i)=>!a.effect.target.isConnected || Math.abs(a.currentTime-before[i])>50 ||
        getComputedStyle(a.effect.target).animationPlayState!=='running'))throw Error('Effect skipped or restarted on resume')
      await Promise.all(animations.map(a=>a.ready))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      for (const [i,a] of animations.entries()) {
        if(a.currentTime<=before[i] || a.playState!=='running')
          throw Error('Effect stayed paused '+[a.animationName,a.playState,before[i],a.currentTime])
      }
    })
    await p.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await p.locator('#seasonalGarland .starlight').first().evaluate(e=>getComputedStyle(e).animationName),'none')
    await p.waitForFunction(()=>[...document.querySelectorAll('#seasonalStarfield [data-depth]')].every(el=>
      getComputedStyle(el).animationName==='none' && el.getAnimations().length===0))
    await checkSnow(p,true)
    await p.emulateMedia({reducedMotion:'no-preference'})
    await p.waitForFunction(()=>{
      const expected=document.documentElement.matches("[data-mac-motion], [data-touch-motion]") ? 'macSnowfall' : 'crystalFall,snowFlutter'
      const animations=document.querySelector('#seasonalStarfield [data-depth=near]').getAnimations()
      return animations.map(a=>a.animationName).join(',')===expected && animations.every(a=>a.playState==='running')
    })
    await p.evaluate(()=>{window.tasks=[];if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(l=>tasks.push(...l.getEntries().map(e=>[Router.currentView,CalendarView.viewMode,e.duration]))).observe({type:'longtask'})})
    let glass
    await p.evaluate(async()=>{
      const art = new Image()
      art.src = new URL('../ui/pendants.svg',location.href).href
      await art.decode()
      art.src = new URL('../ui/polar-morning.webp?v=323a',location.href).href
      await art.decode()
      if(art.naturalWidth!==2172 || art.naturalHeight!==724)throw Error('Unexpected morning panorama')
      art.src = new URL('../site/aurora-night.webp?v=fjord1',location.href).href
      await art.decode()
      if(art.naturalWidth!==2172 || art.naturalHeight!==724)throw Error('Unexpected night panorama')
      if(document.querySelector('#seasonalGarland #winterPendants'))throw Error('Pendants attached to garland')
    })
    for(const theme of ['light','dark','light']) {
      await p.emulateMedia({colorScheme:theme})
      await p.waitForFunction(t=>getComputedStyle(document.documentElement).colorScheme===t,theme)
      await p.waitForFunction(t=>document.querySelector('#seasonalGarland')?.dataset.foliage===(t==='dark'?'pine':'frost'),theme)
      await p.waitForFunction(()=>!document.documentElement.classList.contains('palette-swap'))
      await p.waitForTimeout(100)
      await checkPanorama(p,theme==='dark')
      await checkSnow(p,false)
      const state = await p.evaluate(()=>{
        const sky=getComputedStyle(document.getElementById('seasonalAuroraTopGlow'))
        const scene=document.documentElement.dataset.theme==='dark'?'aurora-night.webp':'polar-morning.webp'
        if(!sky.backgroundImage.includes("rgba(0, 0, 0, 0.06)"))throw Error("Missing calendar panorama shade")
        if(!sky.backgroundImage.includes(scene))throw Error('Wrong calendar panorama '+sky.backgroundImage)
        if(innerWidth<=768) {
          const panel=getComputedStyle(document.querySelector('#calMobileUpcomingCard'))
          const alpha=Number(panel.backgroundColor.match(/, ([\d.]+)\)$/)?.[1])
          if(!(alpha>=.72 && alpha<1))throw Error('Upcoming card fill '+panel.backgroundColor)
          if(!(panel.backdropFilter || panel.webkitBackdropFilter || '').includes('blur('))throw Error('Missing upcoming card blur')
        }
        const today=document.querySelector('#calendarGrid .is-today')
        if(today.querySelector('.cal-today-dot') || !['none','normal'].includes(getComputedStyle(today.querySelector('.cal-day-num-group'),'::after').content))throw Error('Legacy dot')
        const ring=today.querySelector('.cal-today-ring')
        if(!ring || getComputedStyle(ring).animationName!=='auroraToday' || getComputedStyle(ring).pointerEvents!=='none')throw Error('Today ring')
        if(!['none','normal'].includes(getComputedStyle(today,'::before').content))throw Error('Unexpected stripe on current day')
        if(innerWidth>=1024){
          const more=document.querySelector('#calendarGrid .is-today .cal-pill-more')
          const first=today.querySelector('.cal-pill')
          if(more && first && more.getBoundingClientRect().bottom>first.getBoundingClientRect().top+1)throw Error('Calendar count overlaps first event')
          const label=document.querySelector('.nav-list .nav-item.is-active .nav-label')
          if(label && !document.documentElement.matches('[data-theme=dark]') && !['rgb(255, 255, 255)','rgb(6, 47, 44)'].includes(getComputedStyle(label).color))throw Error('Active navigation contrast')
        }
        const chip=document.querySelector('#calendarGrid .cal-day-items .cal-pill')
        if(innerWidth>=1024 && chip && (parseFloat(getComputedStyle(chip).borderRadius)<9 || parseFloat(getComputedStyle(chip).borderLeftWidth)!==0))throw Error('Event pill shape')
        const badge=today.querySelector('.cal-day-num').getBoundingClientRect()
        if(Math.abs(badge.width-badge.height)>1)throw Error('Date badge should be round')
        const card = getComputedStyle(document.querySelector('.calendar-board'))
        const pendants = document.querySelector('#winterPendants').getBoundingClientRect()
        const logo = document.querySelector(innerWidth>768?'#sidebarBrandBtn':'.demo-mobile-icon').getBoundingClientRect()
        if(!pendants.width || pendants.right>logo.left)throw Error('Pendants overlap logo')
        if(Math.abs(parseFloat(card.backgroundColor.split(',').pop())-.56)>.01 || !card.backgroundColor.includes('rgba'))throw Error('Glass opacity: '+card.backgroundColor)
        const gift = document.querySelector('.calendar-layout .winter-perch[data-ornament=gifts]')
        const panel = document.querySelector('#dayDetailPanel').getBoundingClientRect()
        const rect = gift.getBoundingClientRect()
        if (rect.width<25 || Math.abs(rect.bottom-panel.top)>2 || rect.left<panel.left || rect.right>panel.right) throw Error('Gift placement '+JSON.stringify([rect,panel]))
        return [card.backgroundColor.split(',').pop(),card.borderRadius,card.backdropFilter||card.webkitBackdropFilter,card.padding]
      })
      if(glass)assert.deepEqual(state,glass)
      glass = state
      if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-'+theme+'.png'})
      if(process.env.CI)await p.locator('.calendar-board').screenshot({path:engine.name()+'-'+width+'-month-'+theme+'.png'})
      assert(await p.evaluate(()=>{
        const cells=Array.from(document.querySelectorAll('.cal-day-cell')).map(e=>e.getBoundingClientRect())
        return cells.length>=28 && cells.every(c=>c.width>0&&(innerWidth>=1024 ? c.width>c.height && c.height>=42 : Math.abs(c.width-c.height)<1)) && cells.filter(c=>c.top===cells[0].top).length===7
      }))
    }
    if(width>768) {
      const days=p.locator('#calendarGrid .cal-day-cell:not(.has-critical):not(.is-selected):not(.is-outside)')
      for (const index of [1,2,3,4,5,6,2]) {
        const day=days.nth(index)
        await day.hover()
        assert(await day.evaluate(el=>{
          const css=getComputedStyle(el)
          return !el.hasAttribute('data-glint') && css.transitionDuration.split(',').every(t=>parseFloat(t)===0)
        }), 'A day must respond without a trailing transition')
      }
    }
    assert.equal(await p.locator('#auroraMascotBtn').count(),0)
    assert.equal(await p.locator('#seasonalPreviewBtn').count(),0)
    await p.click('[data-cal-mode="week"]')
    assert.equal(await p.locator('#northWeek button').count(),7)
    assert.equal(await p.locator('#northWeek .week-count').count(),7)
    assert.equal(await p.locator('#northWeek [aria-current=date] .cal-today-ring').count(),1)
    const weekAlpha=await p.locator('#northWeek button[aria-pressed=false]').first().evaluate(el=>{
      const css=getComputedStyle(el)
      if(!(css.backdropFilter || css.webkitBackdropFilter || '').includes('blur('))throw Error('Missing week glass')
      return Number(css.backgroundColor.match(/, ([\d.]+)\)$/)?.[1])
    })
    assert(weekAlpha>.45 && weekAlpha<.7)
    if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-week.png'})
    await p.click('#northWeek button[data-date="2026-12-20"]')
    await p.click('#calNextBtn')
    await p.click('#calNextBtn')
    assert.equal(await p.locator('#northWeek [aria-pressed=true]').getAttribute('data-date'),'2027-01-03')
    await p.click('#calPrevBtn')
    await p.click('#calTodayBtn')
    await p.click('[data-cal-mode="timeline"]')
    await p.waitForSelector('#calTimelinePane')
    await p.waitForSelector('.day-overview')
    assert.equal(await p.locator('.day-scale span').count(),9)
    if(width>768)assert(await p.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const pane=box('#calTimelinePane'),date=box('.cal-tl-date-title'),summary=box('.cal-tl-summary')
      const scale=box('.day-scale'),first=box('.day-scale span'),last=box('.day-scale span:last-child')
      return date.left-pane.left>=16 && pane.right-summary.right>=16 &&
        Math.abs(first.left+first.width/2-scale.left)<1 && Math.abs(last.left+last.width/2-scale.right)<1
    }),'Daily header insets and hour labels')
    for(const [hour,minute,near] of [[17,53,true],[18,0,true],[18,11,false],[10,0,false]]){
      await p.clock.setFixedTime(new Date(2026,11,16,hour,minute))
      assert(await p.evaluate(({hour,minute,near})=>{
        CalendarView.tickNowLine()
        const line=document.getElementById('calTlNowLine')
        const guide=document.querySelectorAll('.cal-tl-gridline')[18]
        const rows=document.querySelectorAll('.cal-tl-hour-row')
        return Math.abs(parseFloat(line.style.top)-(hour+minute/60)*52)<0.01 &&
          guide.classList.contains('is-near-now')===near &&
          rows[18].classList.contains('is-near-now')===near &&
          getComputedStyle(rows[17]).backgroundColor==='rgba(0, 0, 0, 0)' &&
          getComputedStyle(rows[17]).transform==='none'
      },{hour,minute,near}), 'Time indicator near '+hour+':'+minute)
    }
    if(width<769){
      assert(!await p.locator('#calTlScroll').isVisible())
      for (const narrow of [320,360,375,393,428,390]){
        await p.setViewportSize({width:narrow,height:870})
        await p.waitForTimeout(150)
        assert(await p.evaluate(()=>{
          const rect=id=>document.getElementById(id).getBoundingClientRect()
          const a=rect('calPrevBtn'), b=rect('calMonthLabel'), c=rect('calNextBtn')
          const m=rect('calModeSwitcher'), t=rect('calTodayBtn'), bar=rect('auroraDemoBar')
          const fits=el=>el.scrollWidth<=el.clientWidth+1
          const label=document.querySelector('#view-calendar .aurora-ambient-text')
          const refresh=document.querySelector('#view-calendar .aurora-ambient-refresh')
          if(label && refresh && label.getBoundingClientRect().top<refresh.getBoundingClientRect().bottom-2)return false
          const buttons=[...document.querySelectorAll('#calModeSwitcher button,#calTodayBtn,#auroraDemoBar .demo-bar-btn')]
          return a.left>=0 && a.right<=b.left+1 && b.right<=c.left+1 && c.right<=innerWidth
            && Math.abs(t.right-c.right)<1 && m.right+6<=t.left && t.width>=70 && t.height>=44
            && buttons.every(fits) && fits(document.querySelector('#auroraDemoBar')) && bar.width<=innerWidth
        }),'Day navigation at '+narrow)
      }
      await p.click('.day-expand')
      await p.waitForSelector('#calTlScroll')
      assert(await p.locator('#calTlScroll').evaluate(e=>e.scrollHeight<=e.clientHeight+2 && e.scrollWidth<=e.clientWidth+2))
      assert(await p.locator('#calTimelinePane').evaluate(e=>e.scrollWidth<=e.clientWidth+2))
      assert(await p.evaluate(()=>{
        const labels=document.querySelectorAll('#calTlCanvas .cal-tl-hour-row span')
        const lines=document.querySelectorAll('#calTlTrack .cal-tl-gridline')
        const bounds=document.querySelector('#calTlScroll').getBoundingClientRect()
        return labels.length===24 && [...labels].every((el,i)=>{
          const r=el.getBoundingClientRect(),line=lines[i].getBoundingClientRect()
          return Math.abs(r.top+r.height/2-line.top)<1 && r.left>=bounds.left &&
            r.right<=line.left-6 && r.top>=bounds.top && r.bottom<=bounds.bottom
        })
      }),'Hour labels centred on guides, including midnight')
      if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-hours.png'})
      await p.click('.day-expand')
    }
    await p.waitForTimeout(520)
    if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-day.png'})
    await p.evaluate(()=>{
      const show = textOverride => AmbientAiManager._mountBar('view-calendar','calendar',{textOverride})
      show('Geçici özet')
      show('Son özet')
    })
    await p.waitForFunction(()=>document.querySelector('#view-calendar .aurora-ambient-text')?.textContent==='Son özet')
    await p.click('[data-cal-mode="month"]')
    await p.waitForSelector('.cal-day-cell.is-selected')
    for(const view of ['notes' ,'holidays','settings','aurora-ai','home','calendar','aurora-ai']) {
      await p.click('.nav-item[data-view="'+view+'"]')
      await p.waitForSelector('#view-'+view+'.is-active')
      if(view==='settings'){
        await p.waitForSelector('#northPortrait')
        assert(await p.locator('.settings-container').evaluate(e=>{
          const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect()
          return Math.abs(a.left+a.right-b.left-b.right)<4 && Math.abs(a.left+a.right-innerWidth)<24
        }))
        assert.equal(await p.locator('#northPortrait input').count(),0)
        assert.equal(await p.locator('#northPortrait button').count(),6)
        assert.equal(await p.locator('#northPortrait [data-icon=igloo]').count(),0)
        assert.equal(await p.evaluate(()=>localStorage.getItem('aurora.portrait.v1')),'')
        assert.equal(await p.locator('#northPortrait button').first().textContent().then(t=>t.slice(-4)),'Harf')
        assert.equal(await p.getAttribute('#northPortrait [data-icon=""]','aria-pressed'),'true')
        await p.click('#northPortrait [data-icon=bear]')
        await p.keyboard.press('ArrowLeft')
        await p.keyboard.press('Enter')
        assert.equal(await p.getAttribute('#northPortrait [data-icon=fox]','aria-pressed'),'true')
        if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-profile.png'})
        await p.evaluate(async()=>{const i=new Image();i.src='../ui/portraits.webp';await i.decode();if(i.width!==480)throw Error('Avatar sheet')})
      }
      if(view==='settings') for (const theme of ['dark','light','system']) {
        await p.locator('#themeSelector [data-theme-choice="'+theme+'"]').click()
        await p.waitForFunction(t=>document.documentElement.dataset.themeChoice===t,theme)
        const selected=p.locator('#themeSelector [aria-checked=true]')
        assert.equal(await selected.getAttribute('data-theme-choice'),theme)
        assert.equal(await selected.evaluate(el=>getComputedStyle(el,'::after').visibility),'visible')
        assert.equal(await p.evaluate(()=>localStorage.getItem('auroraSiteTheme')),theme)
      }
      if(view==='aurora-ai') {
        await p.waitForSelector('.ai-hub-shell')
        const chatBounds=await p.locator('.ai-hub-shell').boundingBox()
        assert(chatBounds.width <= Math.min(width-16,1141) && chatBounds.x>=8 && chatBounds.height<=801+Number(width<769)*100,'Chat panel must leave a visible margin')
        if(width>768 && await p.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches)){
          const toggle=p.locator('#aiHubToggleSbBtn')
          await toggle.hover()
          await p.waitForFunction(()=>document.querySelector('#aiHubToggleSbBtn').hasAttribute('data-glint'))
          assert.equal(await toggle.getAttribute('data-glint'),'round')
          assert.equal(await toggle.evaluate(el=>getComputedStyle(el).borderRadius),'50%')
          assert.equal(await toggle.evaluate(el=>getComputedStyle(el).transform),'none')
        }
        if(width<769){
          await p.waitForSelector('#aiHubToggleSbBtn')
          assert.equal(await p.getAttribute('#aiHubToggleSbBtn','aria-expanded'),'false')
          await p.tap('#aiHubToggleSbBtn')
          await p.tap('#aiHistoryClose')
          assert(!await p.locator('#aiHubSidebar').isVisible())
          for(const [w,h] of [[320,568],[390,440],[390,870]]){
            await p.setViewportSize({width:w,height:h})
            await p.waitForFunction(() => {
              const el=document.getElementById('aiHubSendBtn'), r=el.getBoundingClientRect()
              return r.right<=innerWidth && r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            },null,{timeout:2400}).catch(async error=>{
              const details=await p.evaluate(()=>{
                const el=document.getElementById('aiHubSendBtn'), r=el.getBoundingClientRect()
                return [innerWidth,innerHeight,visualViewport.height,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,80),
                  ...['#mainContent','#aiHubStage','#aiHubSendBtn','.sidebar'].map(s=>[s,document.querySelector(s).getBoundingClientRect().toJSON()])]
              })
              console.log('Button bounds',JSON.stringify(details))
              throw error
            })
          }
        }
        await p.click('#aiHubOpenPrefsBtn')
        await p.waitForSelector('#aiHubPrefsBody')
        const prefsAlpha=await p.locator('#aiHubPrefsDrawer').evaluate(el=>{
          const css=getComputedStyle(el)
          if(!(css.backdropFilter || css.webkitBackdropFilter || '').includes('blur('))throw Error('Missing panel glass')
          return Number(css.backgroundColor.match(/, ([\d.]+)\)$/)?.[1])
        })
        assert(prefsAlpha>weekAlpha && prefsAlpha<.9)
        assert(await p.locator('#seasonalAuroraTopGlow').isVisible())
        const draft = p.locator('#aiPersonalInstrInput')
        await draft.fill('Önce yaklaşan planları göster.')
        await p.click('#aiHubClosePrefsBtn')
        await p.click('#aiHubOpenPrefsBtn')
        assert.equal(await draft.inputValue(),'Önce yaklaşan planları göster.')
        const times=await p.evaluate(async()=>{
          let el=document.getElementById('aiHubPrefsBody'),frames=[],prev
          const range=el.scrollHeight-el.clientHeight
          if(range<=0)throw new Error('Panel cannot scroll')
          for(let n=0;n<61;n++){
            let now=await new Promise(requestAnimationFrame)
            if(prev)frames.push(now-prev)
            prev=now
            el.scrollTop=range*(1-Math.cos(n*Math.PI/15))/2
          }
          return frames.sort((a,b)=>a-b).map(Math.round)
        })
        console.log(engine.name(),width,'frame median/p95',times[29],times[56])
        await p.click('[data-ai-tone=balanced]')
        await p.locator('[data-ai-tone=balanced]').press('ArrowRight')
        await p.keyboard.press('ArrowRight')
        assert.equal(await p.getAttribute('[data-ai-tone=motivating]','aria-checked'),'true')
        await p.click('#aiProfileSaveBtn')
        await p.waitForFunction(()=>!document.getElementById('aiProfileSaveBtn').disabled && DataStore.getUserSettings().aiTone==='motivating')
        await p.click('#aiHubClosePrefsBtn')
        await p.locator('#aiHubPrefsBackdrop').waitFor({state:'hidden'})
        assert(await p.locator('#aiHubPrefsBackdrop').evaluate(el=>el.inert))
        // Check untrusted text separately so fixtures never enter a saved conversation.
        assert(await p.evaluate(()=>{
          const content = 'Yarın için plan <img src=x>'
          return ['user','assistant'].every(role=>{
            const container = document.createElement('div')
            AuroraAiHub.renderReply(container,{role,content})
            return !container.querySelector('img') && container.textContent===content
          })
        }))
        await p.fill('#aiHubInput','Yarınki planlarımı gözden geçirip boş bir saat önerir misin?')
        await p.click('#aiHubSendBtn')
        await p.waitForFunction(()=>!AuroraAiHub.sending && document.querySelector('#aiHubMessages strong'))
        assert.equal(await p.locator('#aiHubMessages .ai-hub-msg-text img').count(),0)
        assert(await p.locator('#aiHubMessages .ai-hub-msg-text').first().evaluate(e=>parseFloat(getComputedStyle(e).lineHeight)>27))
        if(width<769){
          await p.tap('#aiHubToggleSbBtn')
          await p.locator('.ai-hub-session-btn').first().tap()
          await p.waitForSelector('#aiHubSidebar',{state:'hidden'})
        }
        if(width>768){
          const row=p.locator('.ai-hub-session-btn').first()
          await row.hover()
          assert.equal(await row.getAttribute('data-glint'),null)
          assert.equal(await row.evaluate(el=>getComputedStyle(el).backgroundImage),'none')
        }
        assert(!(await p.locator('#aiHubMessages').innerText()).includes('<img src=x>'))
        await p.waitForFunction(()=>!document.querySelector('#aiHubMessages').getAnimations({subtree:true}).some(a=>a.playState==='running' && a.effect.getTiming().iterations!==Infinity))
        if(process.env.CI)await p.screenshot({path:engine.name()+'-'+width+'-chat.png'})
      }
      if(view==='home'){
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        const plan=p.locator('#quickPlanInput')
        await plan.click()
        await p.keyboard.type('test')
        assert(await plan.evaluate(el=>el===document.activeElement && getComputedStyle(el).outlineStyle==='none'))
        await plan.fill('')
        await p.keyboard.press('Tab')
        assert(await p.evaluate(()=>!document.documentElement.hasAttribute('data-pointer-focus')))
        await plan.focus()
        assert(await plan.evaluate(el=>getComputedStyle(el).outlineStyle!=='none'),'Keyboard focus stays visible')
        await p.evaluate(async()=>{
          const dialog=document.getElementById('cmdDialog')
          const overlay=document.getElementById('cmdOverlay')
          const sample=()=>{
            const css=getComputedStyle(dialog)
            const filter=css.backdropFilter || css.webkitBackdropFilter || ''
            if(!filter.includes('blur(') || !css.backgroundColor.startsWith('rgba('))throw Error('Missing search glass '+filter+' '+css.backgroundColor)
            if([overlay,dialog].some(el=>getComputedStyle(el).opacity!=='1'||el.getAnimations().length))throw Error('Unstable search overlay')
            return [css.backgroundColor,css.backgroundImage,filter].join('|')
          }
          document.getElementById('homeCmdTriggerBtn').click()
          if(document.activeElement.id!=='cmdInput')throw Error('Search input not immediately ready')
          const first=sample()
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
          if(first!==sample())throw Error('Search changed on paint')
        })
        await p.fill('#cmdInput','Takvim')
        assert(await p.locator('#cmdList .cmd-item').count()>0)
        await p.keyboard.press('Escape')
        await p.locator('#cmdOverlay').waitFor({state:'hidden'})
      }
    }
    await checkWeekInChat(p)
    const originalTitle=await p.innerText('#aiHubChatTitle')
    const titleBox=await p.locator('#aiTitleTrigger').boundingBox()
    await p.click('#aiTitleTrigger')
    const editBox=await p.locator('#aiTitleInput').boundingBox()
    assert(editBox.x===titleBox.x && editBox.y===titleBox.y && editBox.height===titleBox.height && Math.abs(editBox.width-titleBox.width)<2)
    await p.fill('#aiTitleInput','İ')
    const short=await p.locator('#aiTitleInput').boundingBox()
    assert(short.width < 18 && short.x===titleBox.x)
    await p.fill('#aiTitleInput','W'.repeat(80))
    const long=await p.locator('#aiTitleInput').boundingBox()
    const prefs=await p.locator('#aiHubOpenPrefsBtn').boundingBox()
    assert(long.width>short.width && long.x+long.width<=prefs.x+1)
    await p.fill('#aiTitleInput','   ')
    await p.press('#aiTitleInput','Enter')
    assert.equal(await p.innerText('#aiHubChatTitle'),originalTitle)
    await p.click('#aiTitleTrigger')
    await p.fill('#aiTitleInput','İptal')
    await p.press('#aiTitleInput','Escape')
    assert.equal(await p.innerText('#aiHubChatTitle'),originalTitle)
    await p.click('#aiTitleTrigger')
    await p.fill('#aiTitleInput','Aralık planları')
    await p.press('#aiTitleInput','Enter')
    await p.waitForFunction(()=>document.querySelector('#aiHubChatTitle').textContent==='Aralık planları')
    await p.evaluate(async()=>{
      const id=AuroraAiHub.activeSessionId
      if ((await AuroraApi.ai.sessions.get(id)).session.title!=='Aralık planları') throw Error('Rename not persisted')
      const hub=AuroraAiHub
      const input=document.querySelector('#aiHubInput')
      input.value='Yalnızca ilk sohbette'
      hub.startNewChat()
      if(input.value) throw Error('Draft crossed sessions')
      await hub.openSession(id)
      if(input.value!=='Yalnızca ilk sohbette')throw Error('Draft was lost')
      const original=hub.messages
      hub.messages=Array.from({length:36},(_,i)=>({role:'user',content:'Sınav '+i}))
      hub.renderMessages()
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const stage=document.getElementById('aiHubStage')
      stage.scrollTop=0
      hub.messages.push({role:'assistant',content:'Son yanıt'})
      hub.renderMessages(true)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      if(stage.scrollTop>1 || document.querySelector('#aiJumpReply').hidden) throw Error('Reading position lost')
      hub.messages=original
      hub.renderMessages()
      const pending=document.createElement('div')
      AuroraAiHub.renderReply(pending,{_pending:true,content:'Düşünüyor'})
      if(!pending.matches('[role=status]') || !pending.querySelector('.ai-pulse'))throw Error('Missing animation')
    })
    await p.evaluate(async()=>{
      const api=AuroraApi.ai.sessions;
      const {session}=await api.create("neler yapabiliyorsun");
      const id=session.id;
      const response=await AuroraApi.ai.chat({message:"neler yapabiliyorsun",sessionId:id,history:[]});
      if(!response.reply.includes("Odak")) throw Error("Missing feature overview");
      if(!(await api.generateTitle(id,session.title)).title.includes("Aurora")) throw Error("Title");
      await api.organize([id],"group","Çalışma");
      await api.organize([id],"trash");
      if(!(await api.search("yapabiliyorsun",true)).includes(id)) throw Error("Chat search");
      await api.organize([id],"restore");
      const restored=(await api.list()).sessions.find(s=>s.id===id);
      if(restored?.groupName!=="Çalışma" || restored.trashed) throw Error("Lost group");
      DayPlan.open(25);
      if(document.querySelectorAll("#weekLoad button").length!==7) throw Error("Weekly load");
      document.querySelector("#weekLoad button:nth-child(2)").click();
      if(document.querySelector("#weekLoad button:nth-child(2)").getAttribute("aria-pressed")!=="true") throw Error("Day selection");
      const card=document.getElementById("dayPlan");
      if(card.scrollWidth>card.clientWidth+2) throw Error("Plan overflow "+card.scrollWidth+"/"+card.clientWidth);
    })

    assert.deepEqual(await p.evaluate(() => {
    const summary = (title, labels) => CalendarView.nextEventSummary({title,time:"11:00"},labels);
    return [summary("Ekip Haftalık Toplantısı"),summary("Uçuş"),summary("Akşam yemeği"),
      summary("Kahve",[{title:"Kahve",kind:"meetup"}]),summary("Uçak bileti al")];
  }),["Saat 11:00 · Toplantınız var — Ekip Haftalık Toplantısı","Saat 11:00 · Uçuşunuz var.",
    "Saat 11:00 · Akşam yemeğiniz var.","Saat 11:00 · Buluşmanız var — Kahve","Saat 11:00 · Uçak bileti al"]);
  await p.evaluate(async () => {
    const hub = AuroraAiHub;
    Router.navigate("aurora-ai");
    hub.startNewChat();
    const title = document.getElementById("aiHubChatTitle");
    const rename = () => {
      document.getElementById("aiTitleTrigger").click();
      document.getElementById("aiTitleInput").value = "xxx";
      hub.closeTitleEditor(false,true);
      if (title.textContent !== "xxx") throw Error("Temporary title");
    };
    rename();
    document.getElementById("aiHubNewChatBtn").click();
    if (hub.draftTitle || title.textContent !== "Yeni Sohbet") throw Error("New chat title leaked");
    rename();
    Router.navigate("home");
    if (hub.draftTitle || title.textContent !== "Yeni Sohbet") throw Error("Draft title survived exit");
    const summary = await AuroraApi.ai.chat({message:"Bugünkü planlarımı özetler misin?"});
    if (summary.actions?.[0]?.op !== "openDay") throw Error("Summary proposed an unrelated event");
  });
  const focusDate = await p.evaluate(() => {
      DayPlan.open(25);
      document.querySelector("#weekLoad button:nth-child(2)").click();
      const date = DayPlan.week()[1].date;
      document.querySelector("#planSlots button:last-child").click();
      return date;
    });
    await p.waitForSelector('#view-calendar[data-mode="timeline"] #calTimelinePane');
    assert.equal(await p.evaluate(() => CalendarView.selectedDate),focusDate);
    assert.equal(await p.getAttribute('[data-cal-mode="timeline"]','aria-selected'),'true');
    await p.evaluate(date=>{
      const node=document.createElement("div");
      const content="Takvim → **Günlük Akış**'tan aç. Ayarlar ve Notlar. Takvimci.";
      AuroraAiHub.renderReply(node,{role:"assistant",content,actions:[{op:"openDay",date}]});
      const buttons=[...node.querySelectorAll("button.ai-inline-route")];
      if (buttons.map(b=>b.dataset.viewTarget).join()!=="month,timeline,settings,notes") throw Error(node.innerHTML);
      buttons[0].click();
      if (CalendarView.viewMode!=="month") throw Error("Month navigation");
      buttons[1].click();
      if (CalendarView.viewMode!=="timeline" || CalendarView.selectedDate!==date) throw Error("Timeline target");
      const user=document.createElement("div");
      AuroraAiHub.renderReply(user,{role:"user",content});
      if (user.querySelector("button")) throw Error("User input became interactive");
    },focusDate);
    assert.deepEqual(errors,[])
    const tasks = await p.evaluate(()=>window.tasks)
    console.log(engine.name(),width,'OK',engine===chromium ? {longTasksMs:tasks} : 'Long Tasks API unavailable')
  } finally {await b.close()}
}
;(async()=>{
  for(const engine of [webkit,chromium])await require('./regions.cjs')(engine,base)
  for(const engine of [webkit,chromium])await require('./mobile.cjs')(engine,base)
  for(const engine of [chromium,webkit])for(const width of [1360,390])await test(engine,width)})().catch(e=>{console.error(e);process.exitCode=1})
