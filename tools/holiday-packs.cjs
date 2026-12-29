// Recurring national rules only. Check government announcements for exceptional closures.
const fs = require("node:fs");
function buildCalendars() {
  const packs = {};
  const pack = (id, source) => packs[id] = {schema:1,id,source,years:{}};
  const tr=pack("TR","https://vakithesaplama.diyanet.gov.tr/"),us=pack("US","https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/");
  const de=pack("DE","https://www.bundesbank.de/en/tasks/payment-systems/services/holidays"),berlin=pack("DE-BE","https://www.berlin.de/"),by=pack("DE-BY","https://www.stmi.bayern.de/");
  const uk=pack("GB-EAW","https://www.gov.uk/bank-holidays");
  function easter(y) {
    const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4;
    const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30;
    const i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
    return new Date(Date.UTC(y,2,22+h+l-7*m));
  }
  const turkey={"2026":{"ramazanArefe":"2026-03-19","ramazanDays":["2026-03-20","2026-03-21","2026-03-22"],"kurbanArefe":"2026-05-26","kurbanDays":["2026-05-27","2026-05-28","2026-05-29","2026-05-30"]},"2027":{"ramazanArefe":"2027-03-08","ramazanDays":["2027-03-09","2027-03-10","2027-03-11"],"kurbanArefe":"2027-05-15","kurbanDays":["2027-05-16","2027-05-17","2027-05-18","2027-05-19"]},"2028":{"ramazanArefe":"2028-02-26","ramazanDays":["2028-02-27","2028-02-28","2028-02-29"],"kurbanArefe":"2028-05-04","kurbanDays":["2028-05-05","2028-05-06","2028-05-07","2028-05-08"]},"2029":{"ramazanArefe":"2029-02-14","ramazanDays":["2029-02-15","2029-02-16","2029-02-17"],"kurbanArefe":"2029-04-23","kurbanDays":["2029-04-24","2029-04-25","2029-04-26","2029-04-27"]},"2030":{"ramazanArefe":"2030-02-04","ramazanDays":["2030-02-05","2030-02-06","2030-02-07"],"kurbanArefe":"2030-04-13","kurbanDays":["2030-04-14","2030-04-15","2030-04-16","2030-04-17"]},"2031":{"ramazanArefe":"2031-01-24","ramazanDays":["2031-01-25","2031-01-26","2031-01-27"],"kurbanArefe":"2031-04-02","kurbanDays":["2031-04-03","2031-04-04","2031-04-05","2031-04-06"]},"2032":{"ramazanArefe":"2032-01-13","ramazanDays":["2032-01-14","2032-01-15","2032-01-16"],"kurbanArefe":"2032-03-21","kurbanDays":["2032-03-22","2032-03-23","2032-03-24","2032-03-25"]},"2033":{"ramazanArefe":"2033-01-02","ramazanDays":["2033-01-03","2033-01-04","2033-01-05"],"kurbanArefe":"2033-03-11","kurbanDays":["2033-03-12","2033-03-13","2033-03-14","2033-03-15"]},"2034":{"ramazanArefe":"2033-12-22","ramazanDays":["2033-12-23","2033-12-24","2033-12-25"],"kurbanArefe":"2034-02-28","kurbanDays":["2034-03-01","2034-03-02","2034-03-03","2034-03-04"]},"2035":{"ramazanArefe":"2034-12-12","ramazanDays":["2034-12-13","2034-12-14","2034-12-15"],"kurbanArefe":"2035-02-18","kurbanDays":["2035-02-19","2035-02-20","2035-02-21","2035-02-22"]}};
  const iso=d=>d.toISOString().slice(0,10);
  const plus=(d,n)=>new Date(+d+n*86400000);
  for(let y=2026;y<=2035;y++){
    const day=(m,d)=>new Date(Date.UTC(y,m-1,d));
    const nth=(m,w,n)=>day(m,1+(w+7-day(m,1).getUTCDay())%7+7*(n-1));
    const lastMon=m=>plus(day(m+1,0),-((day(m+1,0).getUTCDay()+6)%7));
    const add=(p,id,en,local,d,extra=[])=>{
      const date=iso(d),yr=date.slice(0,4);
      (p.years[yr]??=[]).push([id,en,local,date,...extra]);
    };
    add(tr,"yilbasi","New Year’s Day","Yılbaşı",day(1,1));
    add(tr,"23nisan","National Sovereignty and Children’s Day","Ulusal Egemenlik ve Çocuk Bayramı",day(4,23));
    add(tr,"1mayis","Labour and Solidarity Day","Emek ve Dayanışma Günü",day(5,1));
    add(tr,"19mayis","Commemoration of Atatürk, Youth and Sports Day","Atatürk'ü Anma, Gençlik ve Spor Bayramı",day(5,19));
    add(tr,"15temmuz","Democracy and National Unity Day","Demokrasi ve Millî Birlik Günü",day(7,15));
    add(tr,"30agustos","Victory Day","Zafer Bayramı",day(8,30));
    add(tr,"29ekim","Republic Day","Cumhuriyet Bayramı",day(10,28),[2,true]);
    const table=turkey[y];
    add(tr,'ramazan','Eid al-Fitr','Ramazan Bayramı',new Date(table.ramazanArefe),[4,true]);
    add(tr,'kurban','Eid al-Adha','Kurban Bayramı',new Date(table.kurbanArefe),[5,true]);
    if(y===2035) add(tr,'ramazan','Eid al-Fitr','Ramazan Bayramı',day(12,1),[4,true]);
    const sun=easter(y);
    add(de,"new","New Year’s Day","Neujahr",day(1,1));
    add(de,"good","Good Friday","Karfreitag",plus(sun,-2));
    add(de,"easter","Easter Monday","Ostermontag",plus(sun,1));
    add(de,"labour","Labour Day","Tag der Arbeit",day(5,1));
    add(de,"ascension","Ascension Day","Christi Himmelfahrt",plus(sun,39));
    add(de,"whit","Whit Monday","Pfingstmontag",plus(sun,50));
    add(de,"unity","German Unity Day","Tag der Deutschen Einheit",day(10,3));
    add(de,"xmas","Christmas Day","1. Weihnachtstag",day(12,25));
    add(de,"boxing","Second Day of Christmas","2. Weihnachtstag",day(12,26));
    add(berlin,"womens","International Women’s Day","Internationaler Frauentag",day(3,8));
    add(by,"epiphany","Epiphany","Heilige Drei Könige",day(1,6));
    add(by,"corpus","Corpus Christi","Fronleichnam",plus(sun,60));
    add(by,"all","All Saints’ Day","Allerheiligen",day(11,1));
    const usa=(key,name,date)=>{
      const observed=plus(date,date.getUTCDay()===6?-1:date.getUTCDay()===0?1:0);
      add(us,key,name+(+observed===+date?"":" (observed)"),"",observed);
    };
    usa("new","New Year’s Day",day(1,1));
    usa("mlk","Martin Luther King Jr. Day",nth(1,1,3));
    usa("wa","Washington’s Birthday",nth(2,1,3));
    usa("mem","Memorial Day",lastMon(5));
    usa("june","Juneteenth",day(6,19));
    usa("july","Independence Day",day(7,4));
    usa("labor","Labor Day",nth(9,1,1));
    usa("oct","Columbus Day",nth(10,1,2));
    usa("veterans","Veterans Day",day(11,11));
    usa("thanks","Thanksgiving",nth(11,4,4));
    usa("xmas","Christmas Day",day(12,25));
    const british=(id,name,date,observed=date)=>add(uk,id,name+(+observed===+date?"":" (substitute day)"),"",observed);
    const ny=day(1,1);
    british("new","New Year’s Day",ny,plus(ny,[1,0,0,0,0,0,2][ny.getUTCDay()]));
    british("good","Good Friday",plus(sun,-2));
    british("easter","Easter Monday",plus(sun,1));
    british("may","Early May bank holiday",nth(5,1,1));
    british("spring","Spring bank holiday",lastMon(5));
    british("summer","Summer bank holiday",lastMon(8));
    for(const date of [25,26]){
      const d=day(12,date);
      british("dec"+date,date===25?"Christmas Day":"Boxing Day",d,plus(d,[0,6].includes(d.getUTCDay())?2:0));
    }
  }
  for(const p of Object.values(packs)) for(const year of Object.values(p.years)) year.sort((a,b)=>a[3].localeCompare(b[3]));
  return packs;
}
for (const [id,pack] of Object.entries(buildCalendars())) {
  fs.writeFileSync("packs/v1/"+id+".json",JSON.stringify(pack,null,1)+"\n");
}
