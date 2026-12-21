"""교수님 논문 목록을 OpenAlex + ORCID에서 받아 data/publications.js 로 저장합니다.

- GitHub Actions(.github/workflows/update-publications.yml)가 매주 자동 실행합니다.
- 직접 실행: python scripts/update_publications.py
- 빼야 할 논문, 주제 수정, 직접 추가할 논문은 data/publications_manual.json 에서 관리합니다.
- 외부 사이트 접속에 실패하면 기존 파일을 그대로 둡니다.
"""
import json
import os
import re
import sys
import urllib.request
from datetime import date

ORCID = "0000-0002-5759-4108"          # 최용준 교수님
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "publications.js")
MANUAL = os.path.join(ROOT, "data", "publications_manual.json")
UA = {"User-Agent": "AnimalENVI-lab-site/1.0"}
API_KEY = os.environ.get("OPENALEX_API_KEY", "")

# 주제 (논문 페이지의 필터 버튼 순서)
TOPICS = [
    ("odor",      "악취·대기환경"),
    ("manure",    "분뇨·자원화"),
    ("ghg",       "온실가스"),
    ("nutrition", "사료·영양"),
    ("welfare",   "사양환경·복지"),
    ("smart",     "정밀축산·AI"),
]
OTHER = ("other", "기타")

# 자동 분류 규칙: 위에서부터 제목에 처음 맞는 키워드의 주제로 분류합니다.
# 틀린 분류는 data/publications_manual.json 의 topic_overrides 로 고치세요.
RULES = [
    ("welfare",   ["heat stress", "temperature-humidity", "temperature–humidity", "behavior", "behaviour", "welfare", "vaccination"]),
    ("smart",     ["deep learning", "machine learning", "image", "sensor", "r application"]),
    ("ghg",       ["greenhouse", "enteric methane", "methane production"]),
    ("manure",    ["methane potential", "methane yield", "biochemical methane", "anaerobic digestion", "poultry carcass", "bedded pack"]),
    ("odor",      ["ammonia", "hydrogen sulfide", "odor", "odour", "odorous", "atmospheric", "particulate"]),
    ("nutrition", ["feed", "dietary", "diet", "rumen", "digestib", "by-product", "supplement", "milk replacer", "probiotic", "growth performance", "productivity"]),
    ("manure",    ["manure", "compost", "leachate", "bedding"]),
]


def get_json(url, headers=None):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def norm_doi(doi):
    return re.sub(r"^https?://(dx\.)?doi\.org/", "", (doi or "").strip().lower()) or None


def norm_title(t):
    return re.sub(r"[^a-z0-9가-힣]", "", (t or "").lower())


def classify(title):
    t = (title or "").lower()
    for key, words in RULES:
        if any(w in t for w in words):
            return key
    return OTHER[0]


def fetch_openalex():
    q = f"&api_key={API_KEY}" if API_KEY else ""
    author = get_json(f"https://api.openalex.org/authors/orcid:{ORCID}?{q.lstrip('&')}")
    aid = author["id"].rsplit("/", 1)[-1]
    works = get_json(
        f"https://api.openalex.org/works?filter=authorships.author.id:{aid}&per-page=200&sort=publication_year:desc{q}"
    )["results"]
    pubs = []
    for w in works:
        if w.get("type") in ("paratext", "erratum", "retraction", "peer-review"):
            continue
        src = (w.get("primary_location") or {}).get("source") or {}
        b = w.get("biblio") or {}
        pages = "–".join(p for p in (b.get("first_page"), b.get("last_page")) if p)
        pubs.append({
            "year": w.get("publication_year"),
            "title": w.get("title") or "",
            "authors": [
                {"name": a["author"]["display_name"], "me": (a["author"].get("id") or "").endswith(aid)}
                for a in w.get("authorships", [])
            ],
            "venue": src.get("display_name") or "",
            "volume": b.get("volume") or "",
            "issue": b.get("issue") or "",
            "pages": pages,
            "doi": norm_doi(w.get("doi")),
            "cited": w.get("cited_by_count", 0),
        })
    stats = {
        "citations": author.get("cited_by_count", 0),
        "h_index": (author.get("summary_stats") or {}).get("h_index", 0),
    }
    return pubs, stats


def fetch_orcid():
    h = {"Accept": "application/json"}
    groups = get_json(f"https://pub.orcid.org/v3.0/{ORCID}/works", h)["group"]
    out = []
    for g in groups:
        s = g["work-summary"][0]
        doi = None
        for e in (s.get("external-ids") or {}).get("external-id", []):
            if e.get("external-id-type") == "doi":
                doi = norm_doi(e.get("external-id-value"))
        year = ((s.get("publication-date") or {}).get("year") or {}).get("value")
        out.append({
            "put_code": s["put-code"],
            "year": int(year) if year else None,
            "title": ((s.get("title") or {}).get("title") or {}).get("value", ""),
            "venue": (s.get("journal-title") or {}).get("value", ""),
            "doi": doi,
        })
    return out


def orcid_authors(put_code):
    """ORCID 상세 정보에서 저자 목록을 가져옵니다 (OpenAlex에 없는 논문만)."""
    try:
        d = get_json(f"https://pub.orcid.org/v3.0/{ORCID}/work/{put_code}", {"Accept": "application/json"})
        names = [
            ((c.get("credit-name") or {}).get("value") or "")
            for c in (d.get("contributors") or {}).get("contributor", [])
        ]
        # ORCID에는 철자 오류("Yognjun")가 있을 수 있어 성(Choi)+Y 이니셜로 판별
        return [{"name": n, "me": bool(re.search(r"\bchoi\b", n, re.I)) and n.strip().upper().startswith("Y")}
                for n in names if n]
    except Exception:
        return []


def main():
    manual = {"exclude_dois": [], "exclude_titles": [], "topic_overrides": {}, "extra": []}
    if os.path.exists(MANUAL):
        with open(MANUAL, encoding="utf-8") as f:
            manual.update(json.load(f))

    try:
        pubs, stats = fetch_openalex()
        orcid = fetch_orcid()
    except Exception as e:  # 접속 실패 시 기존 목록 유지
        print(f"::warning::논문 정보를 받아오지 못해 기존 목록을 유지합니다: {e}")
        return 0

    seen_doi = {p["doi"] for p in pubs if p["doi"]}
    seen_title = {norm_title(p["title"]) for p in pubs}
    for o in orcid:  # OpenAlex에 없는 ORCID 논문 추가
        if (o["doi"] and o["doi"] in seen_doi) or norm_title(o["title"]) in seen_title:
            continue
        pubs.append({
            "year": o["year"], "title": o["title"], "authors": orcid_authors(o["put_code"]),
            "venue": o["venue"], "volume": "", "issue": "", "pages": "", "doi": o["doi"], "cited": None,
        })
        seen_title.add(norm_title(o["title"]))
        if o["doi"]:
            seen_doi.add(o["doi"])

    for x in manual["extra"]:  # 직접 추가한 논문
        if norm_title(x.get("title")) not in seen_title:
            x.setdefault("authors", [])
            x["authors"] = [a if isinstance(a, dict) else {"name": a, "me": a == "Yongjun Choi"} for a in x["authors"]]
            pubs.append({"volume": "", "issue": "", "pages": "", "doi": None, "cited": None, **x})

    ex_doi = {norm_doi(d) for d in manual["exclude_dois"]}
    ex_title = {norm_title(t) for t in manual["exclude_titles"]}
    pubs = [p for p in pubs if p["doi"] not in ex_doi and norm_title(p["title"]) not in ex_title]

    overrides = {norm_doi(k): v for k, v in manual["topic_overrides"].items()}
    for p in pubs:
        p["topic"] = p.get("topic") or overrides.get(p["doi"]) or classify(p["title"])

    pubs.sort(key=lambda p: (-(p["year"] or 0), p["title"]))

    # 피인용수·h-index는 제외한 논문을 뺀, 홈페이지에 실린 논문만으로 계산
    cites = sorted((p["cited"] or 0 for p in pubs), reverse=True)
    stats = {
        "citations": sum(cites),
        "h_index": sum(1 for i, c in enumerate(cites, 1) if c >= i),
    }
    data = {
        "updated": date.today().isoformat(),
        "stats": {**stats, "total": len(pubs)},
        "topics": [{"key": k, "label": l} for k, l in TOPICS] + [{"key": OTHER[0], "label": OTHER[1]}],
        "publications": pubs,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// 자동 생성 파일입니다. 직접 고치지 말고 data/publications_manual.json 을 수정하세요.\n")
        f.write("window.PUBLICATIONS = ")
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write(";\n")
    print(f"논문 {len(pubs)}편 저장 → {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
