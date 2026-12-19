const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch()
 try{
  const p=await b.newPage({viewport:{width:1360,height:898},colorScheme:'dark'})
  p.setDefaultTimeout(6000)
  const base='http://127.0.0.1:8000/'
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  await p.clock.setFixedTime(new Date(2026,11,16,10))
  await p.goto(base)
  await p.evaluate(()=>document.fonts.ready)
  await capture('landing')
  await p.click('#siteThemeToggle')
  await capture('morning')
  await p.goto(base+'demo/#calendar')
  await p.waitForSelector('.cal-day-cell')
  await p.evaluate(()=>document.fonts.ready)
  async function capture(name){
   await p.mouse.move(2,2)
   await p.waitForTimeout(720)
   const data=(await p.screenshot({type:'jpeg',quality:86,clip:{x:0,y:40,width:1360,height:858}})).toString('base64')
   for(let i=0;i<data.length;i+=24000)console.log('SHOT-'+name+' '+data.slice(i,i+24000))
  }
  await capture('calendar')
  await p.emulateMedia({colorScheme:'light'})
  await capture('ice')
  await p.emulateMedia({colorScheme:'dark'})
  await p.click('[data-cal-mode="week"]')
  await p.waitForSelector('#northWeek')
  await capture('week')
  for(const view of ['notes','holidays','aurora-ai','home']){
   await p.click('.nav-item[data-view="'+view+'"]')
   await p.waitForSelector('#view-'+view+'.is-active')
   await capture(view)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})