"""Regenerate the international public holiday data with holidays==0.111."""
from pathlib import Path
import json
import holidays

assert holidays.__version__ == "0.111"
codes = "FR ES IT NL BE AT PT PL IE SE FI NO DK GR CA BR MX AR AU NZ JP KR SG IN ID PH ZA CN AE AZ GB-SCT GB-NIR".split()
for code in codes:
    country, _, sub = code.partition("-")
    calendar = holidays.country_holidays(country, subdiv=sub or None, years=range(2026,2036), language="en_US")
    years = {}
    for d, name in sorted(calendar.items()):
        if 2026 <= d.year <= 2035:
            years.setdefault(str(d.year), []).append([d.strftime("%m%d"), name, "", str(d)])
    assert len(years)==10 and all(len(x)>=3 for x in years.values()), code
    raw = json.dumps(dict(schema=1,id=code,source="https://github.com/vacanza/holidays/tree/v0.111",years=years),ensure_ascii=False,separators=(",",":"))
    (Path("packs/v1") / (code+".json")).write_text(raw+"\n",encoding="utf-8")
    print("CALENDAR",raw)
