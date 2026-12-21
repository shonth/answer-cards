"""Send each test question to the answer-cards server and score the answers.

Usage: python3 eval/run_eval.py [--url http://127.0.0.1:8787] [--delay 4] [--limit N] [--only id1,id2]

Writes eval/results.json (every answer and check) and prints a summary table.
--only re-runs some questions and keeps the earlier results for the rest.
Needs only the Python standard library.
"""

import argparse
import json
import re
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
LEFTOVER = re.compile(r"\]\(https?:|https?://|\[\d+\]")
HTML_TAG = re.compile(r"<\s*/?\s*[a-zA-Z][^>]*>")
NUMBER_LIKE_PRICE = re.compile(r"\$\s?\d")


def ask(url, question, timeout=120):
    body = json.dumps({"question": question}).encode()
    req = urllib.request.Request(
        url + "/api/answer", data=body, headers={"content-type": "application/json"}
    )
    start = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            data = json.load(res)
            status = res.status
    except urllib.error.HTTPError as err:
        status = err.code
        try:
            data = json.load(err)
        except ValueError:
            data = {"error": "non-JSON error body"}
    except (urllib.error.URLError, TimeoutError) as err:
        status, data = 0, {"error": str(err)}
    return status, data, time.monotonic() - start


def texts(answer):
    out = [answer.get("summary", "")]
    for p in answer.get("keyPoints", []):
        out += [p.get("title", ""), p.get("text", "")]
    table = answer.get("comparisonTable") or {}
    for r in table.get("rows", []):
        out += [r.get("label", "")] + list(r.get("values", []))
    out += answer.get("followUpQuestions", [])
    return [t for t in out if isinstance(t, str)]


def score(case, status, data):
    checks = {"ok": status == 200}
    if not checks["ok"]:
        checks["error_kind"] = data.get("kind") or data.get("error") or f"HTTP {status}"
        return checks

    answer, meta = data["answer"], data.get("meta", {})
    all_text = texts(answer)
    table = answer.get("comparisonTable")
    columns = (table or {}).get("columns", [])
    rows = (table or {}).get("rows", [])

    checks["leftovers_before_clean"] = meta.get("leftoversBeforeClean", 0)
    checks["leftovers_after_clean"] = sum(1 for t in all_text if LEFTOVER.search(t))
    checks["html_in_text"] = sum(1 for t in all_text if HTML_TAG.search(t))
    checks["key_points_in_range"] = 3 <= len(answer.get("keyPoints", [])) <= 5
    checks["follow_ups_in_range"] = 2 <= len(answer.get("followUpQuestions", [])) <= 3
    checks["has_table"] = bool(rows)
    checks["table_shape_ok"] = (not rows) or all(
        len(r.get("values", [])) == len(columns) - 1 for r in rows
    )
    if case["type"] == "comparison":
        checks["table_when_expected"] = bool(rows)
    if case["type"] == "live_data" and not meta.get("search"):
        checks["possible_made_up_price"] = any(NUMBER_LIKE_PRICE.search(t) for t in all_text)
    return checks


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8787")
    parser.add_argument("--delay", type=float, default=4.0)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--only", default="")
    args = parser.parse_args()

    all_cases = json.loads((HERE / "questions.json").read_text())
    cases = all_cases[: args.limit] if args.limit else all_cases
    previous = {}
    if args.only:
        wanted = set(args.only.split(","))
        cases = [c for c in all_cases if c["id"] in wanted]
        results_file = HERE / "results.json"
        if results_file.exists():
            previous = {r["id"]: r for r in json.loads(results_file.read_text())}

    results = []
    for i, case in enumerate(cases, 1):
        status, data, secs = ask(args.url, case["question"])
        if status in (502, 503):
            time.sleep(20)
            status, data, secs = ask(args.url, case["question"])
        checks = score(case, status, data)
        results.append({**case, "status": status, "seconds": round(secs, 1), "checks": checks, "response": data})
        mark = "PASS" if checks["ok"] else "FAIL"
        print(f"[{i:2}/{len(cases)}] {mark} {secs:5.1f}s {case['id']:8} {checks.get('error_kind', '')}")
        time.sleep(args.delay)

    if previous:
        rerun = {r["id"]: r for r in results}
        results = [rerun.get(c["id"], previous.get(c["id"])) for c in all_cases if c["id"] in rerun or c["id"] in previous]
    (HERE / "results.json").write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n")

    ok = [r for r in results if r["checks"]["ok"]]
    limited = [r for r in results if r["status"] == 429]
    n = len(results)

    def count(key, value=True):
        return sum(1 for r in ok if r["checks"].get(key) == value)

    comparisons = [r for r in ok if r["type"] == "comparison"]
    live = [r for r in ok if "possible_made_up_price" in r["checks"]]
    others = [r for r in ok if r["type"] != "comparison"]
    secs = [r["seconds"] for r in ok]

    print()
    print(f"Questions:                          {n}")
    print(f"Valid answers (passed schema):      {len(ok)}/{n - len(limited)} answered")
    print(f"Not answered (free quota, 429):     {len(limited)}")
    print(f"Answers with links before cleaning: {sum(1 for r in ok if r['checks']['leftovers_before_clean'])}/{len(ok)}")
    print(f"Links left after cleaning:          {sum(r['checks']['leftovers_after_clean'] for r in ok)}")
    print(f"HTML tags in text:                  {sum(r['checks']['html_in_text'] for r in ok)}")
    print(f"Key points 3-5:                     {count('key_points_in_range')}/{len(ok)}")
    print(f"Follow-up questions 2-3:            {count('follow_ups_in_range')}/{len(ok)}")
    print(f"Table shape correct:                {count('table_shape_ok')}/{len(ok)}")
    print(f"Table on comparison questions:      {sum(1 for r in comparisons if r['checks']['has_table'])}/{len(comparisons)}")
    print(f"Table on other questions:           {sum(1 for r in others if r['checks']['has_table'])}/{len(others)}")
    if live:
        print(f"Live-data answers with a $ figure:  {sum(1 for r in live if r['checks']['possible_made_up_price'])}/{len(live)} (check by hand)")
    if secs:
        print(f"Time per answer:                    median {statistics.median(secs):.1f}s, max {max(secs):.1f}s")
    failed = [f"{r['id']} ({r['checks']['error_kind']})" for r in results if not r["checks"]["ok"] and r["status"] != 429]
    if failed:
        print("Failed:", ", ".join(failed))
    if limited:
        print("Re-run later with: --only " + ",".join(r["id"] for r in limited))


if __name__ == "__main__":
    main()
