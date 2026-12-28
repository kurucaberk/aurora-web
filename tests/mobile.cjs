const assert = require('node:assert/strict')

module.exports = async function mobile(engine,base) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({
      viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,
      colorScheme:'dark',reducedMotion:'no-preference',locale:'tr-TR'
    })
    const errors = []
    page.on('pageerror', err=>errors.push(err.message))
    page.setDefaultTimeout(8500)
    await page.clock.setFixedTime(new Date(2026,11,16,10))
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
    await page.goto(base+'demo/#home')
    await page.waitForSelector('#seasonalAuroraTopGlow[data-light]')
    await page.waitForSelector('#quickPlanInput')
    await page.evaluate(()=>document.fonts.ready)
    const zoom = () => page.evaluate(()=>visualViewport.scale)
    const initial = await zoom()
    assert.equal(initial,1)
    assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'),/user-scalable|maximum-scale/)
    const select = async view=>{
      const tab = page.locator('.nav-list [data-view="'+view+'"]')
      await tab.tap()
      await page.waitForSelector('#view-'+view+'.is-active')
      await page.waitForFunction(()=>!document.documentElement.classList.contains('is-switching-view'))
      return tab
    }
    async function check(view) {
      const issues=await page.evaluate(()=>{
        const found=[]
        if(document.documentElement.scrollWidth>innerWidth+1)found.push('page overflow')
        const controls='input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color],[type=button],[type=submit],[type=reset]),textarea,select,[contenteditable=true]'
        for (const el of document.querySelectorAll(controls)) {
          if (!el.getClientRects().length) continue
          const size=parseFloat(getComputedStyle(el).fontSize)
          if(size<16) found.push([el.id||el.className,size])
        }
        for(const el of document.querySelectorAll('.nav-list .nav-item, #quickPlanForm .plan-action-buttons button, #roleSelector .segment-btn')) {
          const rect=el.getBoundingClientRect()
          if(!rect.width)continue
          if(rect.left < -1 || rect.right>innerWidth+1 || rect.height<43.5 || el.scrollWidth>el.clientWidth+2)
            found.push([el.id||el.dataset.view||el.className,rect.left,rect.right,rect.height,el.scrollWidth,el.clientWidth])
        }
        return found
      })
      assert.deepEqual(issues,[],view+' '+JSON.stringify(issues))
    }
    await check('home')
    await page.tap('#quickPlanInput')
    assert.equal(await zoom(),initial)
    const tab=await select('settings')
    await page.waitForTimeout(420)
    assert.deepEqual(await tab.evaluate(el=>[getComputedStyle(el).outlineStyle,getComputedStyle(el).boxShadow]),['none','none'])
    await page.tap('#settingNameInput')
    assert.equal(await zoom(),initial)
    await page.evaluate(()=>document.activeElement.blur())
    await check('settings')
    await page.evaluate(async()=>{
      const sprites=Array.from(document.querySelectorAll('#seasonalStarfield [data-depth]'))
      if (sprites.length!==24 || sprites.some(el=>!(el instanceof HTMLImageElement))) throw Error('Expected shared phone sprites')
      await Promise.all(sprites.map(el=>el.decode()))
      if (new Set(sprites.map(el=>el.src)).size>10) throw Error('Snow textures not shared')
      const layers=[...sprites,...document.querySelectorAll('#seasonalAuroraTopGlow canvas')]
      if(layers.some(el=>el.getAnimations().length!==1))throw Error('Unexpected animation count')
      window.motion=layers.map(el=>el.getAnimations()[0])
      await Promise.all(motion.map(a=>a.ready))
      window.starts=motion.map(a=>a.currentTime)
      const main=document.getElementById('mainContent')
      const scroller=main.scrollHeight>main.clientHeight+10 && /auto|scroll/.test(getComputedStyle(main).overflowY)?main:document.scrollingElement
      for(let i=0;i<15;i++){
        scroller.scrollTop+=16
        await new Promise(requestAnimationFrame)
      }
      if(scroller.scrollTop<1)throw Error('Settings failed to scroll')
    })
    for(const height of [782,752,844]) await page.setViewportSize({width:390,height})
    await page.waitForTimeout(300)
    await page.evaluate(()=>{
      if(motion.some((a,i)=>a.playState!=='running'||!a.effect.target.isConnected||a.currentTime<=starts[i]))throw Error('Scene stopped or rebuilt')
      if(document.documentElement.hasAttribute('data-aurora-gesture')) throw Error('Touch entered hover path')
    })
    for(const width of [320,430]){
      await page.setViewportSize({width,height:780})
      await page.emulateMedia({colorScheme:width===320?'light':'dark'})
      for(const view of ['home','notes','calendar','aurora-ai','settings']){
        await select(view)
        await check(view+' '+width)
        if(view==='aurora-ai'){
          await page.tap('#aiTitleTrigger')
          await page.fill('#aiTitleInput','Deneme')
          await check('title '+width)
          assert.equal(await zoom(),initial)
          await page.tap('#aiTitleSave')
          assert.equal(await page.innerText('#aiHubChatTitle'),'Deneme')
        }
      }
    }
    assert.deepEqual(errors,[])
    console.log(engine.name(),'mobile controls, zoom, scene continuity OK')
  } finally {await browser.close()}
}
