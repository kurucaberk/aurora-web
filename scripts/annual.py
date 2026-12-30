"""Publish rolling extensions separately from immutable, pinned v1 files."""
from datetime import date
from pathlib import Path
import holidays
import json

out = Path("packs/annual")
out.mkdir(exist_ok=True)
for path in sorted(Path("packs/v1").glob("*.json")):
    code = path.stem
    if code == "en":
        continue
    country, _, sub = code.partition("-")
    if code == "GB-EAW":
        sub = "ENG"  # England and Wales share the bank holiday schedule.
    years = {}
    for year in range(max(2036, date.today().year-1), max(2037, date.today().year+11)):
        options = dict(subdiv=sub or None, years=[year])
        cal = holidays.country_holidays(country, language="en_US", **options)
        local = holidays.country_holidays(country, language="tr", **options) if country=="TR" else {}
        rows = [[d.strftime("%m%d"), name.replace("&", "and"), local.get(d,""), str(d)]
                for d,name in sorted(cal.items()) if d.year==year]
        if rows:
            years[str(year)] = rows
    if years:
        doc = dict(schema=1, id=code, years=years)
        (out/path.name).write_text(json.dumps(doc, ensure_ascii=False)+"\n", encoding="utf-8")
