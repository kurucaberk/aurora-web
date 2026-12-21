// Refresh the tour with a clean demo profile, a fixed sample week and no outside connections.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch();
  try {
    for (const mode of ["light","dark"]) {
      const page = await browser.newPage({viewport:{width:1360,height:858},colorScheme:mode,locale:"tr-TR",timezoneId:"Europe/Istanbul"});
      const errors=[];
      page.on("pageerror", err=>errors.push(err.message));
      await page.route("**/*", route=>route.request().url().startsWith("http://127.0.0.1:8000/") ? route.continue():route.abort());
      await page.clock.setFixedTime(new Date("2026-12-16T10:00:00+03:00"));
      await page.goto("http://127.0.0.1:8000/demo/#calendar");
      await page.waitForSelector(".cal-day-cell.is-selected",{timeout:12000});
      await page.evaluate(()=>document.fonts.ready);
      for(const screen of ["calendar","week","home","notes","holidays","aurora-ai"]) {
        const view=screen==="week"?"calendar":screen;
        if(screen==="week") await page.click('[data-cal-mode="week"]');
        else if(screen!=="calendar") await page.click('.nav-item[data-view="'+view+'"]');
        await page.waitForSelector("#view-"+view+".is-active");
        if(screen==="aurora-ai") {
          await page.evaluate(()=>AuroraAiHub.openSession("demo_chat_1"));
          await page.waitForSelector("#aiHubMessages .ai-hub-msg");
        }
        await page.mouse.move(1,1);
        await page.waitForTimeout(750);
        assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme||"light"),mode);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.deepEqual(errors,[]);
        console.log("Capture",screen,mode);
        await page.screenshot({path:"site/"+screen+"-"+mode+".jpg",quality:94,caret:"hide"});
      }
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
