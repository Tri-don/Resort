#!/usr/bin/env python3
"""Check a room page made by make_room.py, and take pictures of it.

  python check.py room-3d                          checks all six styles
  python check.py room-3d --shots pics             also saves overview, plan and inside pictures
  python check.py room-3d --shots pics --styles 1 4

Needs Chrome, Edge or Chromium. Exits with 1 when something is wrong.
"""
import argparse, html, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def browser():
    for n in ("google-chrome", "chromium", "chromium-browser", "chrome", "msedge", "microsoft-edge"):
        if shutil.which(n):
            return shutil.which(n)
    places = [Path(os.environ[v]) / s for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA") if v in os.environ
              for s in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe")]
    places += [Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"), Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge")]
    return next((str(q) for q in places if q.exists()), None)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("page", help="folder with the page")
    p.add_argument("--shots", help="folder for pictures")
    p.add_argument("--styles", nargs="*", default=["1", "4"], help="styles to picture (default 1 4)")
    p.add_argument("--verbose", action="store_true", help="also list pieces that moved")
    a = p.parse_args()
    page, exe = Path(a.page).resolve(), browser()
    if not (page / "fit.js").exists():
        sys.exit(f"Error: {page} is not a page made by make_room.py")
    if not exe:
        sys.exit("Error: no Chrome, Edge or Chromium found, so the page was not checked")
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        copy = Path(tmp) / "page"
        shutil.copytree(page, copy)
        shutil.copy(HERE / "check.js", copy)
        t = (copy / "index.html").read_text(encoding="utf-8")
        (copy / "check.html").write_text(t.replace("</body>", '<script src="check.js"></script></body>'), encoding="utf-8")
        base = [exe, "--headless=new", f"--user-data-dir={tmp}/profile", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-first-run"]
        dom = subprocess.run(base + ["--window-size=700,500", "--virtual-time-budget=90000", "--dump-dom", (copy / "check.html").as_uri() + "?check=1"],
                             capture_output=True, timeout=400).stdout.decode("utf-8", "replace")
        m = re.search(r'<pre id="report">@@(.*?)@@</pre>', dom, re.S)
        if not m:
            sys.exit("Error: the page did not finish loading, so it was not checked")
        bad = 0
        for r in json.loads(html.unescape(m[1])):
            if "error" in r:
                bad += 1
                print("ERROR", r["error"])
                continue
            bad += len(r["problems"])
            left = ", ".join(n + (f" x{k}" if k > 1 else "") for n, k in r["leftOut"].items())
            print(f"{'FAIL' if r['problems'] else 'ok  '} {r['label']}: {r['beds']} bed(s)" + (f"; left out: {left}" if left else "; everything fits"))
            for q in r["problems"]:
                print("     " + q)
            if a.verbose and r["moved"]:
                print("     moved: " + "; ".join(r["moved"]))
        if a.shots:
            shots = Path(a.shots).resolve()
            shots.mkdir(parents=True, exist_ok=True)
            js = (page / "styles.js").read_text(encoding="utf-8")
            for s in a.styles:
                line = re.search(rf"^\s*{re.escape(s)}: \{{(.*?)\}},?$", js, re.M)
                if not line:
                    sys.exit(f"Error: no style {s} in styles.js")
                mix = "&".join(f"{k}={v}" for k, v in re.findall(r'(\w+): "(\w+)"', line[1]))
                for view, show in (("overview", ""), ("plan", "sizes"), ("inside", "")):
                    f = shots / f"style{s}-{view}.png"
                    subprocess.run(base + ["--window-size=1280,860", "--virtual-time-budget=9000", f"--screenshot={f}",
                                           (copy / "index.html").as_uri() + f"?view={view}&show={show}#{mix}"], capture_output=True, timeout=200)
                    print("Saved" if f.exists() else "Missing", f)
    print("All checks passed" if not bad else f"{bad} problem(s)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
    main()
