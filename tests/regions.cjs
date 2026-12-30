const assert=require("node:assert/strict");
module.exports=async function regions(engine,base) {
  const b=await engine.launch();
  try{
    const page=await b.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(10000);
    const downloads=[];
    page.on("request",r=>{if(r.url().includes("/packs/v1/"))downloads.push(r.url().split("/").pop())});
    page.on("pageerror",e=>console.log("Region error",e.message));
    await page.goto(base+"demo/#settings");
    await page.waitForSelector("#regionDetails");
    assert.deepEqual(downloads,[]);
    await page.click('[data-language="en"]');
    await page.waitForFunction(()=>document.documentElement.lang==="en");
    assert.equal((await page.textContent("#view-settings h1")).trim(),"Settings");
    const toggle=page.locator("#regionDetails summary");
    const shape=()=>toggle.evaluate(el=>{
      const s=getComputedStyle(el);
      return [el.offsetWidth,el.offsetHeight,s.borderRadius,s.borderTopWidth];
    });
    const resting=await shape();
    assert.ok(resting[1]>=44 && parseFloat(resting[2])>0 && parseFloat(resting[3])>0);
    await toggle.hover();
    assert.deepEqual(await shape(),resting);
    await toggle.click();
    assert.ok(await page.locator("#regionDetails[open]").count());
    await page.fill("#regionSearch","Japonya");
    assert.equal(await page.locator(".region-row:visible").count(),1);
    assert.ok(await page.isVisible('[data-pack="JP"]'));
    await page.fill("#regionSearch","");
    for(const id of ["DE-BE","TR"]){
      await page.click('[data-pack="'+id+'"]');
      await page.waitForSelector('[data-mode="'+id+'"]');
    }
    assert.deepEqual(downloads.sort(),["DE-BE.json","DE.json","TR.json","en.json"]);
    const facts=()=>page.evaluate(()=>[
      HolidayEngine.getHolidayForDate("2027-03-08")?.name,
      HolidayEngine.getHolidayForDate("2027-04-23")?.planningType,
      HolidayEngine.getHolidayForDate("2027-10-03")?.name,
      DateTimeParser.extract("Project meeting tomorrow at 14:00").cleanText
    ]);
    const expected=["International Women’s Day & Eid al-Fitr",null,"German Unity Day","Project meeting"];
    assert.deepEqual(await facts(),expected);
    assert.equal(await page.evaluate(()=>HolidayEngine._dayLeaveCost(DateUtils.parseLocalDate("2027-04-23"))),1);
    await page.reload();
    await page.waitForFunction(()=>document.documentElement.lang==="en");
    assert.deepEqual(await facts(),expected);
    assert.equal(downloads.length,4);
    await page.evaluate(()=>Router.navigate("settings"));
    await page.locator("#regionDetails").evaluate(d=>d.open=true);
    await page.click('[data-mode="TR"]');
    assert.equal(await page.evaluate(()=>HolidayEngine.getHolidayForDate("2027-10-28").planningType),"half");
    await page.click('[data-pack="DE-BE"]');
    assert.equal(await page.evaluate(()=>HolidayEngine.getHolidayForDate("2027-03-08")?.name),"Eid al-Fitr");
    await page.route("**/packs/v1/US.json",route=>route.fulfill({body:"{}"}));
    await page.click('[data-pack="US"]');
    await page.waitForFunction(()=>document.querySelector("#packStatus").textContent.includes("Could not"));
    assert.equal(await page.evaluate(()=>HolidayEngine.getHolidayForDate("2027-10-28").planningType),"half");
    await page.click('[data-language="tr"]');
    await page.waitForFunction(()=>document.documentElement.lang==="tr");
    assert.equal((await page.textContent("#view-settings h1")).trim(),"Ayarlar");
    await page.waitForFunction(()=>document.querySelector('[data-code="TR"] img')?.naturalWidth>0);
    assert.equal(await page.locator('[data-code="TR"] img').getAttribute("src").then(src=>src.endsWith("/flags/tr.svg")),true);
    const interrupted=await page.evaluate(async()=>{
      const draft=document.getElementById("regionSearch");
      draft.value="Türkiye";
      const task=ClassicTasks.run(()=>new Promise(()=>{})).catch(e=>e===ClassicTasks.cancelled);
      window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",cancelable:true}));
      return [await task,draft.value];
    });
    assert.deepEqual(interrupted,[true,"Türkiye"]);
    console.log("Regions OK",engine.name());
  } finally {await b.close()}
};
