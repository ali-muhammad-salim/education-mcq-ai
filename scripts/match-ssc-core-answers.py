"""Propagate corroborated keys across identical text questions and option sets."""
import collections
import json
from pathlib import Path
import re
import unicodedata


def normalize(text):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", text).casefold())


def signature(q):
    if q.get("tableOptions") or any(
        not isinstance(item, str) or item.startswith("/ssc-core/")
        for part in q["parts"] for item in part
    ):
        return None
    stem, *options = [normalize(" ".join(part)) for part in q["parts"]]
    if not stem or len(options) != 4 or len(set(options)) != 4 or not all(options):
        return None
    return (stem, tuple(sorted(options))), options


for f in Path("data/sscCore").glob("[ip]*.json"):
    papers = json.loads(f.read_text(encoding="utf8"))
    indexed = collections.defaultdict(list)
    entries = []
    for paper in papers:
        if paper["part"] == 1:
            entries.extend((paper, q) for q in paper["questions"])
    for paper, q in entries:
        match = signature(q)
        if match and q.get("key") and not q.get("editorial") and not q.get("answerSource"):
            sig, opts = match
            indexed[(paper["lang"], sig)].append((paper, q, opts[ord(q["key"]) - 65]))
    edits = 0
    for paper, q in entries:
        match = signature(q)
        if q.get("key") or not match:
            continue
        sig, opts = match
        matches = indexed[(paper["lang"], sig)]
        keys = {answer for _, _, answer in matches}
        if len(keys) != 1:
            continue
        source, original, answer = matches[0]
        q["key"] = chr(65 + opts.index(answer))
        q["answerSource"] = {"paper": source["id"], "n": original["n"], "year": source["year"], "kind": source["kind"]}
        edits += 1
    if edits:
        f.write_text(json.dumps(papers, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
        print(f"{f.name}: {edits} matched answers")
