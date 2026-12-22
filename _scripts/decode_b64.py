import base64
import os
import re
from collections import defaultdict

parts = defaultdict(list)
if os.path.isdir("_b64"):
    for root, _, files in os.walk("_b64"):
        for fn in files:
            src = os.path.join(root, fn)
            rel = os.path.relpath(src, "_b64")
            m = re.match(r"^(.*)\.b64\.part(\d+)$", rel)
            if m:
                parts[m.group(1)].append((int(m.group(2)), src))
            elif rel.endswith(".b64"):
                parts[rel[:-4]].append((0, src))

for rel, items in sorted(parts.items()):
    items.sort()
    b64_data = "".join(open(p, "r", encoding="ascii").read() for _, p in items)
    raw = base64.b64decode(b64_data)
    dst = os.path.join("dist_site", rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "wb") as out:
        out.write(raw)
    print(f"Decoded {rel} ({len(raw)} bytes, {len(items)} part(s))")
