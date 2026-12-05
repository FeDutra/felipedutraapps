#!/usr/bin/env python3
"""Bounded PULSO RITMO adapter for the pinned AutoClip pilot.

One JSON request enters on stdin and one JSON receipt leaves on stdout. The
caller owns authorization and uploads; this worker accepts only files beneath
the explicit candidate state root and never enables AutoClip ASR or LLM calls.
"""
from pathlib import Path
import fcntl
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import tempfile

PILOT = Path(os.environ.get("PULSO_AUTOCLIP_PILOT", "/root/.openclaw/workspace/artifacts/pulso-oss-pilots-20261205/autoclip")).resolve(strict=True)
ROOT = Path(os.environ["PULSO_AUTOCLIP_STATE_ROOT"]).resolve(strict=True)
SOURCES = (ROOT / "objects").resolve(strict=True)
STATE = ROOT / "worker"
DATA = ROOT / "engine-data"
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$")
UPSTREAM = {"repository": "https://github.com/zhouxiaoka/autoclip", "tag": "v1.6.8", "sha": "5695814347d7281cb3b871e23fed05ff68c53e79"}

class Refusal(Exception):
    pass

def reject(code):
    raise Refusal(code)

def normalized(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()

def digest(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

def atomic(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False) as output:
        json.dump(value, output, ensure_ascii=False, indent=2)
        output.flush()
        os.fsync(output.fileno())
        temporary = output.name
    os.replace(temporary, path)

def safe_id(value, label):
    if not isinstance(value, str) or not ID.fullmatch(value):
        reject("invalid_" + label)
    return value

def checked_file(value, label, suffixes):
    if not isinstance(value, dict) or set(value) != {"path", "sha256"}:
        reject("invalid_" + label)
    try:
        target = Path(value["path"]).resolve(strict=True)
    except (OSError, TypeError):
        reject(label + "_not_found")
    if not target.is_relative_to(SOURCES) or not target.is_file():
        reject(label + "_outside_authorized_uploads")
    if target.stat().st_size > 1024 * 1024 * 1024:
        reject(label + "_too_large")
    if target.suffix.lower() not in suffixes:
        reject("unsupported_" + label + "_type")
    if digest(target) != value["sha256"]:
        reject(label + "_hash_mismatch")
    return target

def engine_env():
    values = {key: value for key, value in os.environ.items() if key in ["PATH", "LANG", "LC_ALL", "TZ"]}
    values.update(
        AUTOCLIP_DATA_DIR=str(DATA),
        AUTOCLIP_APP_DIR=str(DATA),
        AUTOCLIP_POSTHOG_KEY="",
        VITE_PUBLIC_POSTHOG_KEY="",
        SENTRY_DSN="",
        OMP_NUM_THREADS="1",
        OPENBLAS_NUM_THREADS="1",
        MKL_NUM_THREADS="1",
    )
    return values

def cli(arguments, timeout=900):
    command = [str(PILOT / "venv312/bin/python"), str(PILOT / "network_guard.py"), *arguments]
    process = subprocess.Popen(command, cwd=PILOT, env=engine_env(), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=True)
    try:
        stdout, stderr = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGTERM)
        try:
            process.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.communicate()
        raise RuntimeError("autoclip_timeout_owned_process_stopped")
    if process.returncode:
        raise RuntimeError("autoclip_cli_failed: " + (stderr or stdout)[-1600:])
    return json.loads(stdout)

def run_engine(source, transcript, plan, namespace):
    identity = {
        "source": digest(source),
        "srt": digest(transcript),
        "plan": digest(plan),
        "scope": namespace,
        "upstream": UPSTREAM["sha"],
    }
    key = hashlib.sha256(normalized(identity)).hexdigest()
    jobs = STATE / "upstream-jobs"
    job = jobs / key
    jobs.mkdir(parents=True, exist_ok=True)
    job.mkdir(exist_ok=True)
    manifest = job / "manifest.json"
    checkpoint = job / "checkpoint.json"
    with (jobs / "single-worker.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if manifest.exists():
            old = json.loads(manifest.read_text())
            if not all(Path(item["video_path"]).is_file() and digest(item["video_path"]) == item["sha256"] for item in old["outputs"]):
                raise RuntimeError("completed_artifact_changed")
            return {**old, "reused": True}
        state = json.loads(checkpoint.read_text()) if checkpoint.exists() else {
            "key": key,
            "identity": identity,
            "status": "pending",
            "source": str(source),
            "srt": str(transcript),
            "plan": str(plan),
        }
        if state["status"] in ["ingesting", "rendering"]:
            raise RuntimeError("incomplete_receipt_requires_reconciliation_no_redispatch")
        if not state.get("project_id"):
            state["status"] = "ingesting"
            atomic(checkpoint, state)
            ingested = cli(["ingest", str(source), "--srt", str(transcript), "--no-transcribe", "--name", "PULSO RITMO · AutoClip autorizado"])
            state.update(project_id=ingested["project_id"], status="ingested")
            atomic(checkpoint, state)
        state["status"] = "rendering"
        atomic(checkpoint, state)
        rendered = cli(["render", state["project_id"], "--plan", str(plan)])
        outputs = [{**item, "sha256": digest(item["video_path"]), "bytes": Path(item["video_path"]).stat().st_size} for item in rendered["outputs"]]
        final = {
            **state,
            "status": "completed",
            "outputs": outputs,
            "llm_calls": rendered["llm_calls"],
            "asr": "provided_srt",
            "editorialSelection": "provided_plan",
            "reused": False,
            "manifest_path": str(manifest),
        }
        atomic(manifest, final)
        state["status"] = "completed"
        atomic(checkpoint, state)
        return final

def execute(request):
    allowed = {"requestId", "contextId", "projectId", "objectId", "expectedRevision", "source", "transcript", "plan"}
    if not isinstance(request, dict) or set(request) != allowed:
        reject("invalid_request_fields")
    identifiers = {key: safe_id(request[key], key) for key in ["requestId", "contextId", "projectId", "objectId"]}
    revision = request["expectedRevision"]
    if type(revision) is not int or revision < 0:
        reject("invalid_revision")
    source = checked_file(request["source"], "source", {".mp4", ".mov", ".mkv", ".webm", ".avi"})
    transcript = checked_file(request["transcript"], "transcript", {".srt"})
    plan = request["plan"]
    if not isinstance(plan, dict) or len(normalized(plan)) > 65536:
        reject("invalid_plan")
    scope = hashlib.sha256(normalized([identifiers["contextId"], identifiers["projectId"], identifiers["objectId"]])).hexdigest()
    folder = STATE / "scoped-jobs" / scope
    folder.mkdir(parents=True, exist_ok=True)
    payload_hash = hashlib.sha256(normalized(request)).hexdigest()
    receipt = folder / (hashlib.sha256(identifiers["requestId"].encode()).hexdigest() + ".json")
    with (STATE / "admission.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if receipt.exists():
            old = json.loads(receipt.read_text())
            if old["payloadHash"] != payload_hash:
                reject("idempotency_payload_conflict")
            if old["status"] != "completed":
                reject("unfinished_request_requires_reconciliation")
            return {**old, "reused": True}
        current = folder / "current.json"
        current_revision = json.loads(current.read_text())["revision"] if current.exists() else 0
        if revision != current_revision:
            reject("revision_conflict")
        state = {
            **identifiers,
            "revision": current_revision + 1,
            "payloadHash": payload_hash,
            "status": "running",
            "upstream": UPSTREAM,
            "source": request["source"],
            "transcript": request["transcript"],
        }
        atomic(receipt, state)
        plan_file = folder / (payload_hash + ".plan.json")
        atomic(plan_file, plan)
        rendered = run_engine(source, transcript, plan_file, {**identifiers, "revision": current_revision + 1})
        if digest(source) != request["source"]["sha256"] or digest(transcript) != request["transcript"]["sha256"]:
            reject("source_changed_during_execution")
        state.update(
            status="completed",
            outputs=rendered["outputs"],
            upstreamProjectId=rendered["project_id"],
            llmCalls=0,
            asr="provided_srt",
            editorialSelection="provided_plan",
            reused=False,
            manifestPath=str(receipt),
        )
        atomic(receipt, state)
        atomic(current, {"revision": state["revision"], "requestId": identifiers["requestId"], "manifestPath": str(receipt)})
        return state

if __name__ == "__main__":
    try:
        raw = sys.stdin.buffer.read(128 * 1024 + 1)
        if len(raw) > 128 * 1024:
            reject("request_too_large")
        value = execute(json.loads(raw))
        print(json.dumps({"ok": True, **value}, ensure_ascii=False))
    except (Refusal, ValueError, KeyError, TypeError, RuntimeError, OSError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False))
        raise SystemExit(1)
