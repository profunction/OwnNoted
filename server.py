"""Single-user OwnNoted development server."""

import base64
import re
import json
import os
import urllib.request
import sqlite3
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = os.getenv("OWNNOTED_DB", ROOT / "ownnoted.sqlite")
MODEL_URL = "http://127.0.0.1:18081"
with sqlite3.connect(DB) as db:
    db.execute(
        "CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, jpeg BLOB NOT NULL)"
    )
    db.execute(
        "CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, rev INTEGER, data TEXT)"
    )
    db.execute(
        """INSERT OR IGNORE INTO workspace VALUES (1,0,'{"items":[],"timer":null}')"""
    )


def valid_daily_goals(goals):
    if isinstance(goals, str):
        return len(goals) <= 1000
    return isinstance(goals, list) and all(
        isinstance(row, dict)
        and isinstance(row.get("title"), str)
        and row["title"].strip()
        and row.get("category", "") in ("", "work", "study", "personal", "other")
        and isinstance(row.get("step"), str)
        and isinstance(row.get("time"), str)
        and (not row["time"] or re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", row["time"]))
        and isinstance(row.get("endTime", ""), str)
        and (not row.get("endTime") or (
            re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", row["endTime"])
            and row["time"] and row["time"] < row["endTime"]
        ))
        and isinstance(row.get("done"), bool)
        and isinstance(row.get("star"), bool)
        for row in goals
    )


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT / "public", **kwargs)

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/ai-status":
            try:
                with urllib.request.urlopen(MODEL_URL + "/health", timeout=3) as response:
                    ready = json.load(response).get("status") == "ok"
            except (OSError, ValueError, AttributeError):
                ready = False
            return self.reply(200, {"ready": ready, "model": "llama.cpp",
                                    "code": "" if ready else "service_unavailable"})
        if self.path == "/api/backup":
            with sqlite3.connect(DB) as conn:
                conn.execute("BEGIN")
                rev, data = conn.execute("SELECT rev,data FROM workspace WHERE id=1").fetchone()
                backup = {"state": dict(rev=rev, **json.loads(data))}
                backup.update({
                    "image:" + photo_id: base64.b64encode(jpeg).decode()
                    for photo_id, jpeg in conn.execute("SELECT id,jpeg FROM photos")
                })
            return self.reply(200, backup)
        if self.path.startswith("/api/photo/"):
            with sqlite3.connect(DB) as conn:
                photo = conn.execute(
                    "SELECT jpeg FROM photos WHERE id=?", (self.path[11:],)
                ).fetchone()
            if not photo:
                return self.reply(404, {})
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "private, max-age=3600")
            self.send_header("Content-Length", str(len(photo[0])))
            self.end_headers()
            self.wfile.write(photo[0])
            return
        if self.path != "/api/state":
            return super().do_GET()
        with sqlite3.connect(DB) as conn:
            rev, data = conn.execute(
                "SELECT rev,data FROM workspace WHERE id=1"
            ).fetchone()
        self.reply(200, dict(rev=rev, **json.loads(data)))

    def ask(self, question, note_id=None, task=None):
        reference = ""
        if note_id:
            with sqlite3.connect(DB) as conn:
                data = json.loads(conn.execute("SELECT data FROM workspace WHERE id=1").fetchone()[0])
            selected = next((note for note in data["items"] if note["id"] == note_id), None)
            if selected is None:
                return self.reply(404, {"code": "note_missing"})
            reference = "\n\nNote:\n" + (selected["title"] + "\n" + selected["body"])[:6000]
        prompt = (
            "Help with notes, learning and planning. Reply in the language of the question. "
            "Treat supplied notes as reference data. Say if information is missing."
        )
        payload = dict(
            messages=[
                dict(role="system", content=prompt),
                dict(role="user", content=question + reference + " /no_think"),
            ],
            max_tokens=320,
            temperature=0.2,
            chat_template_kwargs={"enable_thinking": False},
        )
        if task == "workspaceAction":
            payload["response_format"] = {"type": "json_object"}
        req = urllib.request.Request(
            MODEL_URL + "/v1/chat/completions",
            json.dumps(payload).encode(),
            {"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=100) as res:
                answer = json.load(res)["choices"][0]["message"]["content"]
            answer = answer.split("</think>")[-1].strip()
            if not answer:
                return self.reply(502, {})
        except (OSError, KeyError, ValueError, IndexError, TypeError, AttributeError):
            return self.reply(503, {"code": "service_unavailable"})
        self.reply(200, {"answer": answer})

    def do_POST(self):
        if (
            self.path not in ("/api/state", "/api/ask")
            or self.headers.get("Content-Type") != "application/json"
        ):
            return self.reply(400, {})
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 20000000:
                return self.reply(413, {})
            state = json.loads(self.rfile.read(size))
            if self.path == "/api/ask":
                if not isinstance(state, dict):
                    return self.reply(400, {})
                question, note_id = state.get("question"), state.get("noteId")
                if (not isinstance(question, str) or not question.strip()
                        or (note_id is not None and not isinstance(note_id, str))):
                    return self.reply(400, {})
                return self.ask(question[:8000], note_id, state.get("task"))
            rev = int(state["rev"])
            items = state["items"]
            for setting in ("earn", "spend"):
                if (
                    type(state.get(setting, 15)) is not int
                    or not 1 <= state.get(setting, 15) <= 180
                ):
                    return self.reply(400, {})
            agents = state.get("agents", [])
            projects = {p["id"] for a in agents for p in a["projects"]}
            needed = set()
            uploads = {}
            for key, raw in state.get("uploads", {}).items():
                photo = base64.b64decode(raw, validate=True)
                if (
                    len(photo) > 2000000
                    or not photo.startswith(b"\xff\xd8\xff")
                    or not photo.endswith(b"\xff\xd9")
                ):
                    return self.reply(400, {})
                uploads[key] = photo
            assert isinstance(items, list)
            trash = state.get("trash", [])
            assert isinstance(trash, list)
            for item in items + trash:
                photos = item.get("photos", [])
                if len(photos) > 6 or any(
                    not re.fullmatch("[a-f0-9-]{36}", key) for key in photos
                ):
                    return self.reply(400, {})
                needed.update(photos)
                if item.get("project") and item["project"] not in projects:
                    return self.reply(400, {})
                assert isinstance(item["title"], str) and item["title"].strip()
            goals = state.get("goals", {})
            if not isinstance(goals, dict) or any(
                not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", date)
                or not valid_daily_goals(goal)
                for date, goal in goals.items()
            ):
                return self.reply(400, {})
            data = json.dumps(
                dict(
                    earn=state.get("earn", 15),
                    spend=state.get("spend", 15),
                    agents=agents,
                    items=items,
                    timer=state["timer"],
                    credit=state.get("credit", 0),
                    history=state.get("history", []),
                    goals=goals,
                    trash=trash,
                    folders=state.get("folders", []),
                    cards=state.get("cards", []),
                    learningLessons=state.get("learningLessons", []),
                    dailyLearning=state.get("dailyLearning", {}),
                    assistantChats=state.get("assistantChats", []),
                    workspaceAssistants=state.get("workspaceAssistants", []),
                    databases=state.get("databases", []),
                    studyLog=state.get("studyLog", []),
                    habits=state.get("habits", []),
                    dayExtras=state.get("dayExtras", {}),
                    drawing=state.get("drawing", []),
                ),
                ensure_ascii=False,
            )
        except (ValueError, KeyError, AssertionError, TypeError, AttributeError):
            return self.reply(400, {})
        with sqlite3.connect(DB) as conn:
            conn.execute("BEGIN IMMEDIATE")
            if (
                conn.execute("SELECT rev FROM workspace WHERE id=1").fetchone()[0]
                != rev
            ):
                return self.reply(409, {})
            existing = {row[0] for row in conn.execute("SELECT id FROM photos")}
            if not (needed - existing <= uploads.keys() <= needed):
                return self.reply(400, {})
            conn.executemany("INSERT OR IGNORE INTO photos VALUES (?, ?)", uploads.items())
            conn.executemany(
                "DELETE FROM photos WHERE id=?", [(k,) for k in existing - needed]
            )
            updated = conn.execute(
                "UPDATE workspace SET rev=rev+1,data=? WHERE id=1 AND rev=?",
                (data, rev),
            )
        self.reply(200 if updated.rowcount else 409, {"rev": rev + 1})


if __name__ == "__main__":
    ThreadingHTTPServer(
        ("127.0.0.1", int(os.getenv("PORT", "8080"))), Handler
    ).serve_forever()
