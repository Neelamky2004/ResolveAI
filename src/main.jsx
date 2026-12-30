import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
async function api(path, options) {
  const r = await fetch("/api/" + path, options);
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw Error(e.detail || "Request failed");
  }
  return r.json();
}
function Stats({ items, pending, high, reviewed }) {
  return (
    <section className="stats">
      {[
        ["Total incidents", items.length, "In this workspace"],
        ["Awaiting review", pending, "Human decision required"],
        ["High priority", high, "Analyzed incidents"],
        ["Reviewed", reviewed, "Approval or rejection recorded"],
      ].map(([a, b, c]) => (
        <article key={a}>
          <span>{a}</span>
          <strong>{b}</strong>
          <small>{c}</small>
        </article>
      ))}
    </section>
  );
}

function Analytics({ items }) {
  return (
    <section className="card">
      <div className="sectionhead">
        <div>
          <p className="eyebrow">WORKSPACE ACTIVITY</p>
          <h2>Incident history</h2>
        </div>
        <span className="tag">Live counts</span>
      </div>
      <p>
        Counts reflect the current local database. Priority is assigned after
        analysis.
      </p>
      <div className="analytics">
        {["Open", "Awaiting review", "Needs investigation", "Reviewed"].map(
          (s) => (
            <div key={s}>
              <span>{s}</span>
              <strong>{items.filter((i) => i.status === s).length}</strong>
              <div className="bar">
                <i
                  style={{
                    width:
                      (100 * items.filter((i) => i.status === s).length) /
                        (items.length || 1) +
                      "%",
                  }}
                />
              </div>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

function IncidentQueue({ items, selected, select }) {
  return (
    <section className="card queue">
      <div className="sectionhead">
        <div>
          <p className="eyebrow">INCIDENT QUEUE</p>
          <h2>Recent incidents</h2>
        </div>
        <span className="tag">{items.length} total</span>
      </div>
      <p>Select an incident to inspect the agent workflow.</p>
      <div className="list">
        {items.length === 0 && <p>No incidents yet. Create an incident to begin.</p>}
        {items.map((i) => (
          <button
            className="item"
            aria-pressed={i.id === selected?.id}
            key={i.id}
            onClick={() => select(i)}
          >
            <div className="itemtop">
              <span>INC-{String(i.id).padStart(4, "0")}</span>
              <span className={"status " + i.status.replaceAll(" ", "")}>
                {i.status}
              </span>
            </div>
            <strong>{i.title}</strong>
            <small>{i.service}</small>
            <span className={"priority " + (i.result?.priority || "Unknown")}>
              {i.result?.priority || "Not triaged"}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function IncidentDetail({ selected, busy, analyze, stages, decision, loading }) {
  return (
    <section className="card detail">
      {selected ? (
        <>
          <div className="sectionhead">
            <div>
              <p className="eyebrow">
                INC-{String(selected.id).padStart(4, "0")} / {selected.service}
              </p>
              <h2>{selected.title}</h2>
            </div>
            <button className="primary" disabled={busy} onClick={analyze}>
              {busy
                ? "Analyzing…"
                : selected.result
                  ? "Run analysis again"
                  : "Run agent analysis"}{" "}
              →
            </button>
          </div>
          <p className="workflow-note">Triage and log review use rules. Guide search uses semantic similarity. Suggested Fix uses the local AI model. Human Review records your decision.</p>
          <div className="log">
            <div>
              <span>ERROR LOG</span>
              <span>SYNTHETIC / USER PROVIDED</span>
            </div>
            <pre>{selected.log}</pre>
          </div>
          <div className="sectionhead flowhead">
            <div>
              <p className="eyebrow">LANGGRAPH WORKFLOW</p>
              <h3>Agent activity</h3>
            </div>
            <span className="tag">
              {stages.length ? stages.length + " steps" : "Not run"}
            </span>
          </div>
          <div className="flow">
            {[
              "Triage",
              "Diagnostic",
              "Research",
              "Recommendation",
              "Verification",
            ].map((name, i) => {
              const step = stages.find((s) => s.agent === name);
              return (
                <div className="step" key={name}>
                  <span
                    className={
                      step?.status === "error"
                        ? "dot err"
                        : step
                          ? "dot done"
                          : "dot"
                    }
                  >
                    {step ? "✓" : i + 1}
                  </span>
                  <div>
                    <strong>{({Triage: "Triage", Diagnostic: "Log Review", Research: "Guide Search", Recommendation: "Suggested Fix", Verification: "Human Review"})[name]}</strong>
                    <small>{step?.status || "Waiting"} / {name === "Recommendation" ? "Local AI model" : name === "Research" ? "Semantic guide search" : name === "Verification" ? "Human review" : "Rule-based"}</small>
                    <p>{step?.detail || "Awaiting analysis"}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {selected.result?.error && (
            <p className="error">{selected.result.error}</p>
          )}
          {selected.result?.match?.id && (
            <div className="runbook">
              <p className="eyebrow">
                KNOWLEDGE BASE · {selected.result.match.id}
              </p>
              <h3>{selected.result.match.title}</h3>
              <p>{selected.result.match.steps}</p>
              <small>
                Semantic match is advisory. Verify source and suitability.
              </small>
            </div>
          )}
          {selected.result?.recommendation && (
            <div className="proposal">
              <p className="eyebrow">LOCAL AI DRAFT</p>
              <p>{selected.result.recommendation}</p>
              <div className="review">
                <div>
                  <strong>Human review required</strong>
                  <small>
                    Proposed action: {selected.result.match.action}. Approval
                    only records your decision. No action is executed.
                  </small>
                </div>
                {selected.status === "Awaiting review" && (
                  <div className="buttons">
                    <button
                      disabled={busy}
                      onClick={() => decision("Rejected")}
                    >
                      Reject
                    </button>
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => decision("Approved")}
                    >
                      Approve review
                    </button>
                  </div>
                )}
                {selected.decision && (
                  <span className="tag">{selected.decision}</span>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <p>Loading incidents…</p>
      )}
    </section>
  );
}

function App() {
  const [items, setItems] = useState([]),
    [selected, select] = useState(null),
    [busy, working] = useState(false),
    [loading, setLoading] = useState(true),
    [error, warn] = useState(""),
    [tab, setTab] = useState("Overview"),
    [form, setForm] = useState(false);
  async function refresh(id) {
    const rows = await api("incidents");
    setItems(rows);
    select(rows.find((r) => r.id === (id || selected?.id)) || rows[0]);
  }
  useEffect(() => {
    refresh().catch((e) => warn(e.message)).finally(() => setLoading(false));
  }, []);
  async function run(fn) {
    working(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(e.message);
    } finally {
      working(false);
    }
  }
  function analyze() {
    run(async () => {
      const r = await api("incidents/" + selected.id + "/analyze", {
        method: "POST",
      });
      await refresh(r.id);
    });
  }
  function decision(v) {
    run(async () => {
      const r = await api("incidents/" + selected.id + "/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: v }),
      });
      await refresh(r.id);
    });
  }
  const reviewed = items.filter((x) => x.status === "Reviewed").length,
    pending = items.filter((x) => x.status === "Awaiting review").length,
    high = items.filter((x) => x.result?.priority === "High").length;
  const stages = selected?.result?.stages || [];
  return (
    <>
      <aside>
        <div className="brand">
          <b>⌁</b> Resolve<span>AI</span>
        </div>
        <small>OPERATIONS WORKSPACE</small>
        <nav>
          {["Overview", "Incidents", "Analytics"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t === "Overview" ? "◫" : t === "Incidents" ? "▤" : "◴"} &nbsp;{" "}
              {t}
            </button>
          ))}
        </nav>
        <div className="foot">
          <i /> Local workspace <p>Synthetic data · No actions executed</p>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <p className="eyebrow">WORKSPACE / INCIDENT RESPONSE</p>
            <h1>
              {tab === "Analytics" ? "Incident analytics" : "Incident command"}
            </h1>
            <p>Investigate incidents with evidence and human oversight.</p>
          </div>
          <button className="primary" onClick={() => setForm(true)}>
            ＋ New incident
          </button>
        </header>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <Stats
          items={items}
          pending={pending}
          high={high}
          reviewed={reviewed}
        />

        {tab === "Analytics" ? (
          <Analytics items={items} />
        ) : (
          <div className="layout">
            <IncidentQueue items={items} selected={selected} select={select} />

            <IncidentDetail
              selected={selected}
              busy={busy}
              analyze={analyze}
              stages={stages}
              decision={decision}
              loading={loading}
            />
          </div>
        )}
      </main>
      {form && (
        <dialog open>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              run(async () => {
                const r = await api("incidents", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(Object.fromEntries(d)),
                });
                setForm(false);
                await refresh(r.id);
                setTab("Overview");
              });
            }}
          >
            <div className="sectionhead">
              <h2>New incident</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setForm(false)}
              >
                ✕
              </button>
            </div>
            <label>
              Title
              <input name="title" required maxLength="120" />
            </label>
            <label>
              Service
              <input name="service" required maxLength="100" />
            </label>
            <label>
              Error log
              <textarea name="log" required maxLength="4000" rows="6" />
            </label>
            <small>
              Use synthetic logs only. Avoid credentials and personal data.
            </small>
            <button className="primary" disabled={busy}>
              Create incident
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
