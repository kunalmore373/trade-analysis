import json
import os
from pathlib import Path
import requests

API_URL = "http://127.0.0.1:8000/extract-trades"
API_KEY = os.getenv("INTERNAL_API_KEY", "dont_be_rich_be_wealth")

ROOT = Path(__file__).resolve().parent
GROUND_TRUTH = json.loads((ROOT / "ground_truth.json").read_text(encoding="utf-8"))

FIELDS = [
    "entry_time", "symbol", "side", "trade_type", "quantity",
    "entry_price", "stop_loss", "target", "exit_time", "exit_price",
    "setup_code", "emotion_code", "followed_plan", "note",
]


def norm(val):
    if val is None or val == "": #change None && "" to ""
        return ""
    if isinstance(val, float) and val.is_integer(): #change float && int to string i.e 1500.00 and 1500 becomes "1500"
        return str(int(val))
    return str(val).strip().upper() #remove space and change upper case to lower


field_hits = {f: 0 for f in FIELDS}
field_total = {f: 0 for f in FIELDS}

for filename, expected_rows in GROUND_TRUTH.items():
    img_path = ROOT / "raw_images" / filename
    if not img_path.exists():
        print(f"[SKIP] Missing image: {img_path}")
        continue

    with open(img_path, "rb") as f:
        res = requests.post(
            API_URL,
            headers={"X-API-Key": API_KEY},
            files={"file": (filename, f, "image/jpeg")},
            timeout=60,
        )
    res.raise_for_status()
    actual_rows = res.json()["rows"]

    print(f"\n=== {filename}: expected {len(expected_rows)} rows, got {len(actual_rows)} ===")
    for idx, exp in enumerate(expected_rows):
        act = actual_rows[idx] if idx < len(actual_rows) else {}
        for field in FIELDS:
            field_total[field] += 1
            if norm(exp.get(field)) == norm(act.get(field)):
                field_hits[field] += 1
            else:
                print(f"  Row {idx+1} [{field}] expected={exp.get(field)!r} got={act.get(field)!r}")

print("\n--- Per-Column Accuracy ---")
total_hits = sum(field_hits.values())
total_cells = sum(field_total.values())
for field in FIELDS:
    t = field_total[field]
    acc = (field_hits[field] / t * 100) if t else 0.0
    print(f"  {field:<15}: {field_hits[field]}/{t} ({acc:.1f}%)")

overall = (total_hits / total_cells * 100) if total_cells else 0.0
print(f"\nOVERALL FIELD ACCURACY: {total_hits}/{total_cells} ({overall:.1f}%)")

#comments 