#!/usr/bin/env python3
"""Installs security fixes without anybody having to look (.github/workflows/security_fixes.yml).

    python3 scripts/security_fixes.py pick       # which of GitHub's fixes can be tested now
    python3 scripts/security_fixes.py rehearse   # the hourly data job on the packages installed here
    python3 scripts/security_fixes.py finish     # merge what passed, report what stays open

GitHub (Dependabot) opens a pull request for every security alert that has a fixed version.  The
workflow runs `pick`, then all of CI plus `rehearse` on the current main with each picked fix on top,
then `finish`.  A fix is merged when every check passed; anything else is tried again on the next run.

Three rules that are not about tests:
  * One fix per run, the worst hole first, and none when somebody changed the code meanwhile: what
    goes in is what was tested.
  * A release younger than MIN_AGE waits, because tampered releases are usually found within days.
    A critical hole in something the site or the data job uses does not wait.
  * An alert still open after LIMIT goes into one issue for the owner, which closes itself once
    nothing is left.
"""
import json
import os
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

REPO = os.environ.get("GITHUB_REPOSITORY", "")
RUN_ID = os.environ.get("GITHUB_RUN_ID", "")
RUN_URL = f"https://github.com/{REPO}/actions/runs/{RUN_ID}"

MIN_AGE = timedelta(days=3)
LIMIT = timedelta(days=7)
LIMIT_CRITICAL = timedelta(days=2)
ISSUE = "Security fix needs a hand"
BOT = "github-actions[bot]"
MANIFEST = "public/data/manifest.json"
SEVERITIES = ["low", "medium", "high", "critical"]


def log(text):
    print(text, file=sys.stderr)


def api(path, method="GET", **fields):
    args = ["gh", "api", "--method", method, f"repos/{REPO}/{path}"]
    for key, value in fields.items():
        args += ["-f", f"{key}={value}"]
    out = subprocess.run(args, check=True, capture_output=True, text=True).stdout
    return json.loads(out) if out.strip() else None


def when(stamp):
    return datetime.fromisoformat(stamp.replace("Z", "+00:00"))


def severity(alerts):
    return max((alert["security_advisory"]["severity"] for alert in alerts), key=SEVERITIES.index)


def open_alerts():
    """GitHub's open security alerts by package name."""
    packages = {}
    for alert in api("dependabot/alerts?state=open&per_page=100"):
        packages.setdefault(alert["dependency"]["package"]["name"].lower(), []).append(alert)
    return packages


# ── pick ─────────────────────────────────────────────────────────────────────

def released(ecosystem, name, version):
    """When a version was published, from the registry it is installed from."""
    urls = {"npm": f"https://registry.npmjs.org/{urllib.parse.quote(name, safe='@')}",
            "pip": f"https://pypi.org/pypi/{name}/{version}/json"}
    time.sleep(0.5)   # at most two requests a second
    with urllib.request.urlopen(urls[ecosystem], timeout=60) as reply:
        found = json.load(reply)
    if ecosystem == "npm":
        return when(found["time"][version])
    return max(when(file["upload_time_iso_8601"]) for file in found["urls"])


def too_new(changes, now):
    """Why a fix has to wait for the age of what it brings in; '' when all of it is old enough."""
    for change in changes:
        if change["change_type"] != "added":
            continue
        release = f"{change['name']} {change['version']}"
        try:
            if now - released(change["ecosystem"], change["name"], change["version"]) < MIN_AGE:
                return f"{release} came out less than {MIN_AGE.days} days ago"
        except (OSError, KeyError, ValueError) as error:
            return f"the release date of {release} could not be checked ({error!r})"
    return ""


def open_fixes(now):
    """Dependabot's fixes for alerts that are open now, the worst first: {pr, head, packages, severity,
    wait}, wait = why it can't be tested yet.  A version bump, or a fix main already has, is not one."""
    alerts, fixes = open_alerts(), []
    for pr in api("pulls?state=open&per_page=100"):
        if pr["user"]["login"] != "dependabot[bot]" or (pr["head"]["repo"] or {}).get("full_name") != REPO:
            continue
        head = pr["head"]["sha"]
        changes = api(f"dependency-graph/compare/{pr['base']['ref']}...{head}")
        packages = alerts.keys() & {c["name"].lower() for c in changes
                                    if c["change_type"] == "removed" and c["vulnerabilities"]}
        if not packages:
            continue
        closes = [alert for name in packages for alert in alerts[name]]
        in_use = [alert for alert in closes if alert["dependency"]["scope"] != "development"]
        detail = api(f"pulls/{pr['number']}")
        if detail["mergeable"] is False:
            wait = "it conflicts with a newer change (GitHub redoes it by itself)"
        elif detail["commits"] != 1:
            wait = "somebody changed it by hand"
        else:
            wait = "" if in_use and severity(in_use) == "critical" else too_new(changes, now)
        fixes.append({"pr": pr["number"], "head": head, "packages": sorted(packages),
                      "severity": severity(closes), "wait": wait})
    return sorted(fixes, key=lambda fix: (-SEVERITIES.index(fix["severity"]), fix["pr"]))


def pick():
    fixes = open_fixes(datetime.now(timezone.utc))
    for fix in fixes:
        log(f"PR {fix['pr']} ({', '.join(fix['packages'])}): {fix['wait'] or 'ready to test'}")
    print("fixes=" + json.dumps(fixes))
    print("ready=" + json.dumps([fix["pr"] for fix in fixes if not fix["wait"]]))


# ── rehearse ─────────────────────────────────────────────────────────────────

def failed_stages():
    with open(MANIFEST, encoding="utf-8") as fh:
        return {stage["stage"] for stage in json.load(fh)["stages"] if stage["status"] == "fail"}


def rehearse():
    """The hourly data job on live sources, publishing nothing: it has to finish, pass the data
    contract, and keep every stage going that worked in the last real run."""
    env = {**os.environ, **json.loads(os.environ.get("VARS") or "{}")}   # the job's own switches
    before = failed_stages()
    for command in (["pipeline/refresh_pipeline.py", "--mode", "lite"], ["pipeline/validate_outputs.py"]):
        subprocess.run([sys.executable, *command], check=True, env=env)
    lost = failed_stages() - before
    if lost:
        sys.exit(f"stages that worked in the last real run failed: {', '.join(sorted(lost))}")


# ── finish ───────────────────────────────────────────────────────────────────

def failed_checks(fix):
    """The checks a tested fix did not pass: this run's CI jobs for it, and Vercel's build of the site."""
    prefix = f"PR {fix['pr']} / "
    results = {job["name"][len(prefix):]: job["conclusion"]
               for job in api(f"actions/runs/{RUN_ID}/jobs?per_page=100")["jobs"]
               if job["name"].startswith(prefix)}
    if not results:
        return ["the tests did not run"]
    results["Vercel"] = next((status["state"] for status in api(f"commits/{fix['head']}/status")["statuses"]
                              if status["context"] == "Vercel"), "missing")
    return [name for name, result in results.items() if result != "success"]


def code_changed():
    """Whether main got anything but the data jobs' commits since the one these tests ran on."""
    for commit in api("commits?sha=main&per_page=100"):
        if commit["sha"] == os.environ["GITHUB_SHA"]:
            return False
        if (commit["author"] or {}).get("login") != BOT:
            return True
    return True


def install(fix):
    """Merge a fix that passed everything.  Returns why it did not go in, '' when it did."""
    failed = failed_checks(fix)
    if failed:
        return f"it does not pass: {', '.join(failed)}"
    if code_changed():
        return "another change went in while it was being tested"
    try:
        api(f"pulls/{fix['pr']}/merge", "PUT", merge_method="rebase", sha=fix["head"])
    except subprocess.CalledProcessError as error:
        return f"GitHub refused the merge: {error.stderr.strip()}"
    return ""


def still_open(alerts, fixes, now):
    """One line per package whose alert has been open for too long; [] when there is none."""
    lines = []
    for name, found in sorted(alerts.items()):
        since = min(when(a["created_at"]) for a in found)
        fix = next((f for f in fixes if name in f["packages"]), None)
        limit = LIMIT_CRITICAL if severity(found) == "critical" else LIMIT
        if now - since < limit or (fix and not fix["wait"]):
            continue
        if fix:
            why = f"the fix in #{fix['pr']} is not in, because {fix['wait']}"
        elif any(a["security_vulnerability"]["first_patched_version"] for a in found):
            why = "GitHub could not prepare a fix by itself"
        else:
            why = "there is no fixed version yet"
        lines.append(f"- **{name}** ({severity(found)}, open since {since:%B} {since.day}): {why}")
    return lines


def tell(lines):
    """Keep the one issue for the owner in step with what is stuck; with nothing stuck, close it."""
    found = next((issue for issue in api(f"issues?state=open&creator={urllib.parse.quote(BOT)}&per_page=100")
                  if issue["title"] == ISSUE), None)
    body = "\n".join(["Security holes that are still open, because the automatic fix has not worked:", "", *lines, "",
                      f"It is tried again twice a day, and this issue closes itself once nothing is left. Last try: {RUN_URL}"])
    if lines and not found:
        api("issues", "POST", title=ISSUE, body=body, **{"assignees[]": REPO.split("/")[0]})
    elif lines:
        api(f"issues/{found['number']}", "PATCH", body=body)
        # GitHub sends no mail for an edited text, so what was not in it before gets a comment too
        new = [line for line in lines if line.split(",")[0] not in found["body"]]
        if new:
            api(f"issues/{found['number']}/comments", "POST", body="\n".join(["New:", "", *new]))
    elif found:
        api(f"issues/{found['number']}/comments", "POST", body=f"Nothing is left: {RUN_URL}")
        api(f"issues/{found['number']}", "PATCH", state="closed")


def finish():
    try:
        fixes = json.loads(os.environ["FIXES"])   # empty when `pick` broke
        for fix in fixes:
            if not fix["wait"]:
                fix["wait"] = install(fix)
                log(f"PR {fix['pr']} ({', '.join(fix['packages'])}): {fix['wait'] or 'merged'}")
        lines = still_open(open_alerts(), fixes, datetime.now(timezone.utc))
    except Exception as error:
        tell([f"- **the job itself** broke, so no new fix goes in: {error!r}"])
        raise
    log("\n".join(lines) or "nothing has been open for too long")
    tell(lines)


if __name__ == "__main__":
    {"pick": pick, "rehearse": rehearse, "finish": finish}[sys.argv[1]]()
