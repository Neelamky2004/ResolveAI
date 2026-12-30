import os

for k in ("LANGSMITH_TRACING", "LANGCHAIN_TRACING", "LANGCHAIN_TRACING_V2"):
    os.environ[k] = "false"
from pathlib import Path
from contextlib import asynccontextmanager
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, ConfigDict
from agents import graph

ROOT = Path(__file__).parent


def db():
    return psycopg.connect(
        host="127.0.0.1",
        port=5432,
        dbname="resolveai",
        user="resolveai_app",
        passfile=str(Path(os.environ["LOCALAPPDATA"]) / "ResolveAIDB/pgpass.conf"),
        row_factory=dict_row,
        connect_timeout=4,
    )


SAMPLES = [
    (
        "Checkout API timeouts",
        "CRITICAL: database connection pool exhausted; timeout waiting for connection",
        "Payments API",
    ),
    (
        "Customer portal TLS failure",
        "ERROR: x509 certificate expired during TLS handshake",
        "Customer portal",
    ),
    (
        "Reporting disk alert",
        "CRITICAL: no space left on device; write failed",
        "Reporting worker",
    ),
    (
        "Search dependency unavailable",
        "ERROR: connection refused; upstream dependency unavailable",
        "Search API",
    ),
]


@asynccontextmanager
async def lifespan(app):
    with db() as c:
        c.execute(
            "CREATE TABLE IF NOT EXISTS incidents(id serial primary key,title text not null,log text not null,service text not null,status text not null default 'Open',result jsonb,decision text,created timestamptz default now())"
        )
        if c.execute("SELECT count(*) AS n FROM incidents").fetchone()["n"] == 0:
            for title, log, service in SAMPLES:
                c.execute(
                    "INSERT INTO incidents(title,log,service) VALUES (%s,%s,%s)",
                    (title, log, service),
                )
    yield


app = FastAPI(title="ResolveAI", lifespan=lifespan)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"]
)


@app.middleware("http")
async def guard(request: Request, call_next):
    origin = request.headers.get("origin")
    if origin and origin != str(request.base_url).rstrip("/"):
        return Response(status_code=403)
    if request.method == "POST" and (
        not request.headers.get("content-length", "").isdigit()
        or int(request.headers["content-length"]) > 16384
    ):
        return Response(status_code=413)
    return await call_next(request)


class Incident(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str = Field(min_length=1, max_length=120)
    log: str = Field(min_length=1, max_length=4000)
    service: str = Field(min_length=1, max_length=100)


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    decision: str


@app.get("/api/incidents")
def incidents():
    with db() as c:
        return c.execute("SELECT * FROM incidents ORDER BY id DESC").fetchall()


@app.post("/api/incidents", status_code=201)
def create(data: Incident):
    with db() as c:
        return c.execute(
            "INSERT INTO incidents(title,log,service) VALUES (%s,%s,%s) RETURNING *",
            (data.title, data.log, data.service),
        ).fetchone()


@app.post("/api/incidents/{key}/analyze")
def analyze(key: int):
    with db() as c:
        row = c.execute("SELECT * FROM incidents WHERE id=%s", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Incident not found")
        result = graph.invoke({"title": row["title"], "log": row["log"]})
        return c.execute(
            "UPDATE incidents SET result=%s,status=%s,decision=NULL WHERE id=%s RETURNING *",
            (
                Jsonb(result),
                "Awaiting review"
                if result.get("recommendation")
                else "Needs investigation",
                key,
            ),
        ).fetchone()


@app.post("/api/incidents/{key}/decision")
def decide(key: int, data: Decision):
    if data.decision not in ("Approved", "Rejected"):
        raise HTTPException(422, "Choose Approved or Rejected.")
    with db() as c:
        row = c.execute(
            "UPDATE incidents SET decision=%s,status=%s WHERE id=%s AND status='Awaiting review' RETURNING *",
            (data.decision, "Reviewed", key),
        ).fetchone()
        if not row:
            raise HTTPException(409, "A recommendation must await review.")
        return row


app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="ui")
