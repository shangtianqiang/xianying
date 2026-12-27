"""把 data/prompts.json 整理成画廊页面用的 data.js。
用法: python3 gallery/build-data.py
图片尺寸优先取 sizes.json（{id: [宽, 高]}，实测值），其次 originalResolution，最后按 ratio 推测。"""
import json, re
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE.parent / "data" / "prompts.json"
OUT = HERE / "data.js"
IMG = "https://zaowu.maolai.cc/api/r2-image?key="
TAG_FIX = {"\ufffd\ufffd博朋克": "赛博朋克", "人\ufffd\ufffd\ufffd摄影": "人像摄影"}
MODEL = {"ChatGPT Image 2": "GPT Image 2", "image-link": ""}
TITLE_KEYS = ("title", "标题", "主题", "type", "图像类型", "类型", "subject", "主体", "concept", "style", "风格")

def first_string(o, depth=0):
    if isinstance(o, str): return o
    if isinstance(o, dict) and depth < 3:
        for k in TITLE_KEYS:
            if k in o and (s := first_string(o[k], depth + 1)): return s
        for v in o.values():
            if s := first_string(v, depth + 1): return s
    return ""

def title(p):
    s = p.strip()
    if s.startswith("{") and not s.startswith("{argument"):
        try: s = first_string(json.loads(s)) or s
        except ValueError:
            m = re.search(r'"(?:%s)"\s*:\s*"([^"]{4,})"' % "|".join(TITLE_KEYS), s) or re.search(r':\s*"([^"]{6,})"', s)
            s = m[1] if m else s
    s = re.sub(r'\{argument[^}]*default="([^"]*)"[^}]*\}', r"\1", s)
    s = re.sub(r"^\s*\[中文\]\s*", "", s).split("[English]")[0]
    s = re.sub(r"[#*`>_\[\]{}]|https?://\S+", " ", s)
    s = re.sub(r"\s+", " ", s).strip(" \"'“”‘’:：,，-—")
    if not s: return "未命名"
    if len(re.findall(r"[\u4e00-\u9fff]", s)) > len(s) * .3:
        head = re.split(r"[，。；！？,;\n]", s)
        t = head[0] if len(head[0]) >= 6 else "，".join(head[:2])
        return t if len(t) <= 26 else t[:25] + "…"
    t = re.split(r"(?<=[a-z])[.;:]\s|, ", s)[0]
    if len(t) < 12: t = s
    if len(t) > 58: t = t[:57].rsplit(" ", 1)[0] + "…"
    return t[0].upper() + t[1:]

cache = json.loads((HERE / "sizes.json").read_text(encoding="utf-8"))
rows, guessed = [], 0
for x in json.loads(SRC.read_text(encoding="utf-8")):
    m = re.match(r"(\d+)x(\d+)$", x.get("originalResolution") or "")
    if x["id"] in cache: w, h = cache[x["id"]]
    elif m: w, h = int(m[1]), int(m[2])
    else:
        a, b = (int(n) for n in x["ratio"].split(":")); w, h = a * 100, b * 100; guessed += 1
    src = x.get("sourceUrl") or ""
    rows.append(dict(
        id=x["id"], t=title(x["prompt"]), p=x["prompt"].strip(), w=w, h=h,
        m=MODEL.get(x["modelLabel"], x["modelLabel"]),
        g=list(dict.fromkeys(TAG_FIX.get(t, t) for t in x["tags"])),
        v=x["viewCount"] or 0, c=x["duplicateCount"] or 0, d=x["createdAt"][:10],
        s=src if src.startswith(("https://", "http://")) else "",
        k=x["imageUrl"].split("key=", 1)[1]))
OUT.write_text("window.IMG_BASE=%s;\nwindow.PROMPTS=%s;\n" % (json.dumps(IMG), json.dumps(rows, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")), encoding="utf-8")
print(len(rows), "条，尺寸靠比例推测的", guessed, "条，", OUT.stat().st_size // 1024, "KB")
