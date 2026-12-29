"""One common office location, a Google Maps picker key, and location at clock-in."""
import re
from getpass import getpass
from pathlib import Path


def edit(name, done_marker, pattern, new):
    path = Path(name)
    text = path.read_text(encoding="utf-8")
    if done_marker in text:
        return print("already done:", name)
    text, count = re.subn(pattern, lambda m: new, text, count=1, flags=re.S)
    if not count:
        return print("NOT CHANGED, send me this file:", name)
    path.write_text(text, encoding="utf-8")
    print("updated:", name)


edit("backend/app/services/location_check.py", "office = select(",
     r"    return home or db\.scalar\(mine.*?\.limit\(1\)\)\n",
     '''    office = select(WorkLocation).where(WorkLocation.kind == "OFFICE",
                                        WorkLocation.status == "APPROVED")
    return home or db.scalar(office.order_by(WorkLocation.id.desc()).limit(1))
''')

api_file = "backend/app/api/v1/locations.py"
edit(api_file, "owner = db.scalar",
     r"        if not data\.employee_id.*?status=\"APPROVED\", \*\*values\)\n",
     '''        owner = db.scalar(select(Employee.id).limit(1))
        if not owner:
            raise HTTPException(400, "Add an employee first")
        item = WorkLocation(employee_id=owner, kind="OFFICE", radius_m=200,
                            status="APPROVED", **values)
''')
edit(api_file, '"office": office',
     r"    return \{\"items\": items, \"people\".*?\}\n",
     '''    office = db.scalar(select(WorkLocation.name).where(WorkLocation.kind == "OFFICE")
                       .order_by(WorkLocation.id.desc()).limit(1))
    return {"items": items, "people": people, "today": day_type(today()), "office": office}
''')

header = "export async function api(path, options = {}) {\n"
edit("frontend/src/services/api.js", "/attendance/clock-in", re.escape(header), header +
     '''  if (path === "/attendance/clock-in") {
    const { coords } = await new Promise((ok, fail) => navigator.geolocation.getCurrentPosition(
      ok, () => fail(new Error("Allow location access to clock in")), { enableHighAccuracy: true, timeout: 15000 }));
    options = { ...options, body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }) };
  }
''')

ignore = Path(".gitignore")
if ".env.local" not in ignore.read_text():
    ignore.write_text(ignore.read_text() + "\n.env.local\n")
key = getpass("Paste your Google Maps key (hidden), or press Enter to skip: ").strip()
if key:
    Path("frontend/.env.local").write_text(f"VITE_GOOGLE_MAPS_KEY={key}\n")
    print("map key saved")
