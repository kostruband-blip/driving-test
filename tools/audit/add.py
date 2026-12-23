"""Append screening findings to findings.jsonl.

Usage: python3 add.py <<'END'
<question>|<category>|<severity>|<pdr/law reference>|<reason in Russian>
END
Categories: law_change, possible_wrong_answer, outdated_image, ambiguous, expert_review, cannot_verify, typo.
"""
import json, sys, pathlib
CATS = {"law_change", "possible_wrong_answer", "outdated_image", "ambiguous", "expert_review", "cannot_verify", "typo"}
SEV = {"high", "medium", "low"}
out = pathlib.Path(__file__).with_name("findings.jsonl")
n = 0
with out.open("a", encoding="utf-8") as f:
    for line in sys.stdin:
        line = line.rstrip("\n")
        if not line.strip():
            continue
        q, cat, sev, ref, reason = line.split("|", 4)
        assert cat in CATS and sev in SEV, line
        for k in q.split(","):
            f.write(json.dumps({"q": k.strip(), "category": cat, "severity": sev, "ref": ref.strip(), "reason": reason.strip()}, ensure_ascii=False) + "\n")
            n += 1
print("added", n)
