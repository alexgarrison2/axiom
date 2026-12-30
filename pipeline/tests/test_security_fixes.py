"""Security fixes that install themselves: scripts/security_fixes.py and the workflow around it."""
import importlib.util
import json
import os
import re
import subprocess
from datetime import datetime, timedelta, timezone

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORKFLOWS = os.path.join(ROOT, ".github", "workflows")
REPO = "owner/site"
NOW = datetime(2027, 1, 10, 9, tzinfo=timezone.utc)
CI_JOBS = ["Lint, types, unit tests", "Pipeline tests and data contract", "Build, e2e quality gate, perf budgets"]


@pytest.fixture
def sf(monkeypatch):
    monkeypatch.setenv("GITHUB_REPOSITORY", REPO)
    monkeypatch.setenv("GITHUB_RUN_ID", "7")
    monkeypatch.setenv("GITHUB_SHA", "tested")
    spec = importlib.util.spec_from_file_location("security_fixes", os.path.join(ROOT, "scripts", "security_fixes.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class GitHub:
    """Answers `api` from a dict of paths and remembers every call that changes something."""

    def __init__(self, monkeypatch, sf, answers):
        self.answers, self.changes = answers, []
        monkeypatch.setattr(sf, "api", self)

    def __call__(self, path, method="GET", **fields):
        if method != "GET":
            self.changes.append((method, path, fields))
        answer = self.answers.get(path if method == "GET" else (method, path))
        if isinstance(answer, Exception):
            raise answer
        return answer


def alert(name, severity="high", days=0, fixed="1.0.1", now=NOW, scope="runtime"):
    return {"dependency": {"package": {"ecosystem": "npm", "name": name}, "scope": scope},
            "created_at": (now - timedelta(days=days)).isoformat().replace("+00:00", "Z"),
            "security_advisory": {"severity": severity},
            "security_vulnerability": {"first_patched_version": {"identifier": fixed} if fixed else None}}


# ── which fixes can be tested ────────────────────────────────────────────────

def pull(number, login="dependabot[bot]", repo=REPO):
    return {"number": number, "user": {"login": login}, "base": {"ref": "main"},
            "head": {"sha": f"sha{number}", "repo": {"full_name": repo} if repo else None}}


def change(kind, name, version, hole=False):
    return {"change_type": kind, "ecosystem": "npm", "name": name, "version": version,
            "vulnerabilities": [{"severity": "high"}] if hole else []}


def open_fixes(sf, monkeypatch, pulls, changes, detail=None, released=None, alerts=(alert("next"),)):
    answers = {"pulls?state=open&per_page=100": pulls, "dependabot/alerts?state=open&per_page=100": list(alerts)}
    for pr in pulls:
        answers[f"dependency-graph/compare/main...{pr['head']['sha']}"] = changes
        answers[f"pulls/{pr['number']}"] = {"mergeable": True, "commits": 1, **(detail or {})}
    GitHub(monkeypatch, sf, answers)

    def when(ecosystem, name, version):
        if released is None:
            raise KeyError(version)
        return NOW - timedelta(days=released)

    monkeypatch.setattr(sf, "released", when)
    return sf.open_fixes(NOW)


def test_only_dependabots_own_fixes_for_an_open_alert_count(sf, monkeypatch):
    fix = [change("removed", "Next", "1.0.0", hole=True), change("added", "Next", "1.0.1")]
    pulls = [pull(1, login="somebody"), pull(2, repo="somebody/fork"), pull(3, repo=None), pull(4)]
    assert open_fixes(sf, monkeypatch, pulls, fix, released=30) == [
        {"pr": 4, "head": "sha4", "packages": ["next"], "severity": "high", "wait": ""}]
    bump = [change("removed", "next", "1.0.0"), change("added", "next", "1.0.1")]
    assert open_fixes(sf, monkeypatch, [pull(5)], bump, released=30) == []
    # the December 2026 version bumps: they also replaced a hole, but main had closed it by then
    closed = [change("removed", "certifi", "1.0.0", hole=True), change("added", "certifi", "1.0.1")]
    assert open_fixes(sf, monkeypatch, [pull(6)], closed, released=30) == []


@pytest.mark.parametrize("severity,scope,released,detail,wait", [
    ("high", "runtime", 4, {}, ""),
    ("high", "runtime", 1, {}, "less than 3 days ago"),
    ("critical", "runtime", 1, {}, ""),                                   # in use here: does not wait
    ("critical", "development", 1, {}, "less than 3 days ago"),
    ("high", "runtime", None, {}, "could not be checked"),
    ("critical", "runtime", 30, {"mergeable": False}, "conflicts"),
    ("critical", "runtime", 30, {"commits": 2}, "by hand"),
    ("high", "runtime", 30, {"mergeable": None}, ""),                     # GitHub is still working it out
])
def test_what_has_to_wait(sf, monkeypatch, severity, scope, released, detail, wait):
    changes = [change("removed", "next", "1.0.0", hole=True), change("added", "next", "1.0.1")]
    (fix,) = open_fixes(sf, monkeypatch, [pull(4)], changes, detail, released, [alert("next", severity, scope=scope)])
    assert wait in fix["wait"] and bool(wait) == bool(fix["wait"])


def test_the_worst_hole_goes_first(sf, monkeypatch):
    alerts = [alert("a", "low"), alert("b", "medium"), alert("b", "critical", scope="development"), alert("c", "medium")]
    names = {9: "c", 8: "a", 7: "b", 6: "c"}
    GitHub(monkeypatch, sf, {
        "pulls?state=open&per_page=100": [pull(n) for n in names], "dependabot/alerts?state=open&per_page=100": alerts,
        **{f"dependency-graph/compare/main...sha{n}": [change("removed", name, "1", hole=True)] for n, name in names.items()},
        **{f"pulls/{n}": {"mergeable": True, "commits": 1} for n in names}})
    assert [(fix["pr"], fix["severity"]) for fix in sf.open_fixes(NOW)] == [
        (7, "critical"), (6, "medium"), (9, "medium"), (8, "low")]


def test_pick_hands_over_all_fixes_and_the_ones_to_test(sf, monkeypatch, capsys):
    fixes = [{"pr": 4, "head": "a", "wait": "", "packages": ["next"]},
             {"pr": 5, "head": "b", "wait": "too new", "packages": ["vite"]}]
    monkeypatch.setattr(sf, "open_fixes", lambda now: fixes)
    sf.pick()
    out = dict(line.split("=", 1) for line in capsys.readouterr().out.splitlines())
    assert json.loads(out["fixes"]) == fixes and json.loads(out["ready"]) == [4]


# ── what goes in ─────────────────────────────────────────────────────────────

FIX = {"pr": 4, "head": "sha4", "wait": "", "packages": ["next"]}


def commit(sha, login):
    return {"sha": sha, "author": {"login": login} if login else None}


DATA = commit("data", "github-actions[bot]")
TESTED = commit("tested", "owner")


def install(sf, monkeypatch, jobs, vercel="success", merge=None, main=(DATA, TESTED)):
    statuses = [{"context": "Other", "state": "failure"}]
    statuses += [{"context": "Vercel", "state": vercel}] if vercel else []
    github = GitHub(monkeypatch, sf, {
        "actions/runs/7/jobs?per_page=100": {"jobs": [{"name": "Pick", "conclusion": "success"},
                                                      {"name": "PR 44 / Lint, types, unit tests", "conclusion": "failure"}]
                                             + [{"name": f"PR 4 / {name}", "conclusion": c} for name, c in jobs.items()]},
        "commits/sha4/status": {"statuses": statuses},
        "commits?sha=main&per_page=100": list(main),
        ("PUT", "pulls/4/merge"): merge,
    })
    return sf.install(FIX), github.changes


def test_a_fix_goes_in_when_everything_passed_and_only_as_it_was_tested(sf, monkeypatch):
    why, changes = install(sf, monkeypatch, dict.fromkeys(CI_JOBS, "success"))
    assert why == ""
    assert changes == [("PUT", "pulls/4/merge", {"merge_method": "rebase", "sha": "sha4"})]


@pytest.mark.parametrize("jobs,vercel,why", [
    ({**dict.fromkeys(CI_JOBS, "success"), CI_JOBS[1]: "failure"}, "success", CI_JOBS[1]),
    ({**dict.fromkeys(CI_JOBS, "success"), CI_JOBS[0]: "skipped"}, "success", CI_JOBS[0]),
    ({**dict.fromkeys(CI_JOBS, "success"), CI_JOBS[2]: None}, "success", CI_JOBS[2]),
    (dict.fromkeys(CI_JOBS, "success"), "failure", "Vercel"),
    (dict.fromkeys(CI_JOBS, "success"), None, "Vercel"),
    ({}, "success", "did not run"),
])
def test_anything_short_of_that_keeps_it_out(sf, monkeypatch, jobs, vercel, why):
    said, changes = install(sf, monkeypatch, jobs, vercel)
    assert why in said and changes == []


@pytest.mark.parametrize("main,goes_in", [
    ([TESTED], True),
    ([DATA, DATA, TESTED, commit("older", "owner")], True),
    ([DATA, commit("code", "owner"), TESTED], False),
    ([commit("another fix", "dependabot[bot]"), TESTED], False),      # so there is one fix per run
    ([commit("no account", None), TESTED], False),
    ([DATA] * 100, False),                                            # a run started again days later
])
def test_what_goes_in_is_what_was_tested(sf, monkeypatch, main, goes_in):
    why, changes = install(sf, monkeypatch, dict.fromkeys(CI_JOBS, "success"), main=main)
    assert (why == "", bool(changes)) == (goes_in, goes_in)


def test_a_refused_merge_is_a_reason_not_a_crash(sf, monkeypatch):
    refused = subprocess.CalledProcessError(1, ["gh"], stderr="Head branch was modified (HTTP 409)\n")
    why, _ = install(sf, monkeypatch, dict.fromkeys(CI_JOBS, "success"), merge=refused)
    assert "HTTP 409" in why


# ── what the owner hears about ───────────────────────────────────────────────

def test_only_what_has_been_open_too_long_is_reported_with_the_reason(sf, monkeypatch):
    fixes = [{"pr": 4, "head": "a", "wait": "", "packages": ["merged"]},
             {"pr": 5, "head": "b", "wait": "it does not pass: Vercel", "packages": ["failing"]}]
    GitHub(monkeypatch, sf, {"dependabot/alerts?state=open&per_page=100": [
        alert("Merged", "critical", 9), alert("fresh", "high", 6), alert("fresh-critical", "critical", 1),
        alert("failing", "low", 3), alert("Failing", "critical", 2),      # one line: the worst, and the oldest
        alert("stubborn", "medium", 8), alert("unfixable", "high", 8, fixed=None)]})
    assert sf.still_open(sf.open_alerts(), fixes, NOW) == [
        "- **failing** (critical, open since January 7): the fix in #5 is not in, because it does not pass: Vercel",
        "- **stubborn** (medium, open since January 2): GitHub could not prepare a fix by itself",
        "- **unfixable** (high, open since January 2): there is no fixed version yet"]


LINES = ["- **next** (high, open since January 2): no fix", "- **vite** (low, open since January 1): no fix"]


@pytest.mark.parametrize("lines,open_text,calls", [
    (LINES, None, [("POST", "issues")]),
    (LINES, "\n".join(LINES), [("PATCH", "issues/9")]),
    (LINES[:1], "\n".join(LINES), [("PATCH", "issues/9")]),
    (LINES, LINES[0], [("PATCH", "issues/9"), ("POST", "issues/9/comments")]),
    (LINES, LINES[0] + LINES[1].replace("low", "critical"), [("PATCH", "issues/9"), ("POST", "issues/9/comments")]),
    ([], LINES[0], [("POST", "issues/9/comments"), ("PATCH", "issues/9")]),
    ([], None, []),
])
def test_one_issue_that_mails_the_owner_about_anything_new_and_closes_itself(sf, monkeypatch, lines, open_text, calls):
    issues = [{"number": 3, "title": "Data pipeline failing", "body": ""}]
    issues += [{"number": 9, "title": sf.ISSUE, "body": open_text}] if open_text else []
    # only the bot's own issues: anybody can open one with the same title here
    github = GitHub(monkeypatch, sf, {"issues?state=open&creator=github-actions%5Bbot%5D&per_page=100": issues,
                                      "issues?state=open&per_page=100": AssertionError("a stranger's issue")})
    sf.tell(lines)
    assert [call[:2] for call in github.changes] == calls
    if not open_text and lines:
        assert github.changes[0][2]["assignees[]"] == "owner"
    if len(calls) == 2 and lines:
        assert "vite" in github.changes[1][2]["body"] and "next" not in github.changes[1][2]["body"]


def test_the_owner_hears_when_the_job_itself_breaks(sf, monkeypatch):
    told = []
    monkeypatch.setattr(sf, "tell", told.append)
    monkeypatch.setenv("FIXES", "")            # what a broken `pick` leaves behind
    with pytest.raises(ValueError):
        sf.finish()
    assert "broke" in told[0][0]


def test_finish_merges_then_reports(sf, monkeypatch):
    told = []
    monkeypatch.setattr(sf, "tell", told.append)
    monkeypatch.setattr(sf, "install", lambda fix: "" if fix["pr"] == 4 else "it does not pass: Vercel")
    today = datetime.now(timezone.utc)
    alerts = [alert("next", days=30, now=today), alert("vite", days=30, now=today)]
    GitHub(monkeypatch, sf, {"dependabot/alerts?state=open&per_page=100": alerts})
    monkeypatch.setenv("FIXES", json.dumps([FIX, {**FIX, "pr": 5, "packages": ["vite"]}]))
    sf.finish()
    assert len(told[0]) == 1 and "vite" in told[0][0]
    monkeypatch.setenv("FIXES", json.dumps([{**FIX, "packages": ["next", "vite"]}]))
    sf.finish()
    assert told[1] == []


# ── the hourly job on the new packages ───────────────────────────────────────

@pytest.mark.parametrize("before,after,ok", [([], [], True), (["odds"], ["odds"], True), (["odds"], ["props"], False)])
def test_the_rehearsal_fails_on_a_stage_that_used_to_work(sf, monkeypatch, tmp_path, before, after, ok):
    def manifest(failed):
        stages = [{"stage": s, "status": "fail" if s in failed else "ok"} for s in ("odds", "props")]
        (tmp_path / "manifest.json").write_text(json.dumps({"stages": stages}))

    def run(command, check, env):
        assert check and env["PONYXG_SIM_INPUTS"] == "st"
        commands.append(command[1:])
        manifest(after)

    commands = []
    manifest(before)
    monkeypatch.setattr(sf, "MANIFEST", str(tmp_path / "manifest.json"))
    monkeypatch.setattr(sf.subprocess, "run", run)
    monkeypatch.setenv("VARS", '{"PONYXG_SIM_INPUTS": "st"}')
    if ok:
        sf.rehearse()
    else:
        with pytest.raises(SystemExit, match="props"):
            sf.rehearse()
    assert commands == [["pipeline/refresh_pipeline.py", "--mode", "lite"], ["pipeline/validate_outputs.py"]]


# ── the workflow ─────────────────────────────────────────────────────────────

def load(*path):
    yaml = pytest.importorskip("yaml")
    with open(os.path.join(ROOT, ".github", *path), encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def test_only_the_last_job_can_change_anything(sf):
    wf = load("workflows", "security_fixes.yml")
    jobs = wf["jobs"]
    assert wf["permissions"] == jobs["test"]["permissions"] == {"contents": "read"}
    assert "write" not in jobs["pick"]["permissions"].values()
    # the data jobs restore these caches with write rights: a package under test must not fill them
    assert jobs["test"]["cache-mode"] == "read"
    assert jobs["finish"]["needs"] == ["pick", "test"] and jobs["finish"]["permissions"]["contents"] == "write"
    # `finish` runs the script of main, never the one of the fix it is about to merge
    assert "ref" not in jobs["finish"]["steps"][0]["with"]
    with open(os.path.join(WORKFLOWS, "security_fixes.yml"), encoding="utf-8") as fh:
        for uses in re.findall(r"\buses:\s*(\S+)", fh.read()):
            assert re.search(r"@[0-9a-f]{40}$", uses) or uses == "./.github/workflows/ci.yml", uses


def test_the_results_are_found_by_the_name_the_workflow_gives_them():
    assert load("workflows", "security_fixes.yml")["jobs"]["test"]["name"] == "PR ${{ matrix.pr }}"
    assert [job["name"] for job in load("workflows", "ci.yml")["jobs"].values()] == [
        CI_JOBS[0], CI_JOBS[1], CI_JOBS[2]]


def test_every_ci_job_tests_the_fix_on_top_and_two_fixes_at_once_do_not_collide():
    ci = load("workflows", "ci.yml")
    for job in ci["jobs"].values():
        checkout, on_top = job["steps"][:2]
        assert checkout["uses"].startswith("actions/checkout@") and "ref" not in checkout["with"]
        assert on_top["if"] == "inputs.pr" and "refs/pull/${{ inputs.pr }}/head" in on_top["run"]
    assert "inputs.pr" in ci["concurrency"]["group"]
    steps = [step for job in ci["jobs"].values() for step in job["steps"]]
    (upload,) = [s for s in steps if s.get("uses", "").startswith("actions/upload-artifact@")]
    assert "inputs.pr" in upload["with"]["name"]
    # what must not hold a fix up: another hole that is still open, or a page a few KB too heavy
    for command in ("npm audit", "perf:traces", "perf:budget"):
        (step,) = [s for s in steps if command in s.get("run", "")]
        assert "!inputs.pr" in step["if"], command
    (rehearsal,) = [s for s in steps if "security_fixes.py rehearse" in s.get("run", "")]
    (contract,) = [s for s in steps if "validate_outputs.py" in s.get("run", "")]
    assert rehearsal["if"] == "inputs.pr"
    hourly = [s for s in load("workflows", "update_data.yml")["jobs"]["update-data"]["steps"] if s.get("id") == "validate"]
    for step in (rehearsal, contract):         # a fault the data job is told to live with does not stop fixes
        assert step["env"]["PONYXG_VALIDATE_ALLOW"] == hourly[0]["env"]["PONYXG_VALIDATE_ALLOW"]


def test_no_version_bumps_that_would_pause_the_fixes():
    assert not os.path.exists(os.path.join(ROOT, ".github", "dependabot.yml")), "why not: CLAUDE.md, Security fixes"
