# ResolveAI

When a service reports an error, the first challenge is often finding the right information. A log can be unfamiliar, and a possible fix may need approval before anyone acts.

ResolveAI is a local incident review app built to explore that workflow. It uses fictional incidents and runbooks to show how a team member could review a log, find a relevant guide and record a decision.

![ResolveAI dashboard showing a synthetic incident and agent workflow](docs/demo.png)

## What you can do

- Create and view incidents with a service name and error log.
- Run an analysis and follow each step on the dashboard.
- Find a related synthetic runbook and read a local AI recommendation.
- Approve or reject a recommendation and view incident counts.

Approval records the decision. The application does not run remediation commands.

## How it works

The backend runs five steps using LangGraph. Triage assigns a priority using keywords. Diagnostic displays a log excerpt. Research uses a LangChain tool and MiniLM embeddings to find one of four local runbooks. A small local Qwen model drafts a recommendation from that runbook. The final step asks a person to review it.

```mermaid
flowchart LR
  Incident[Incident log] --> Triage
  Triage --> Diagnostic
  Diagnostic --> Research[Runbook search]
  Research --> Draft[Local Qwen draft]
  Draft --> Review[Human review]
  Review --> Decision[Decision recorded]
```

React displays the workflow. FastAPI handles requests, and PostgreSQL stores incidents and decisions.

## Run it locally

The project was tested on Windows with Python 3.13 and PostgreSQL 18. The pinned llama-cpp-python wheel is for Windows, Python 3.13 and CPU use.

1. Start a local PostgreSQL server. Restrict its listener and authentication to localhost.
2. Create a virtual environment and install the Python packages.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Create `%LOCALAPPDATA%\ResolveAIDB` and restrict its Windows permissions to your user and SYSTEM. For a fresh database, review and run `.\.venv\Scripts\python.exe setup_db.py`. Enter the PostgreSQL administrator password only in the masked dialog. The script creates a separate database, non-admin role and password file. It expects PostgreSQL to listen on `127.0.0.1,::1`. If the role, database or password file exists, resolve that conflict before retrying.
4. Run `npm ci` and `npm run build`.
5. Place the existing MiniLM and Qwen files in `%USERPROFILE%\Development\AuditLens-AI\models`. ResolveAI reads those files directly, so they are not duplicated. For a fresh machine, follow the model setup in the AuditLens AI project. Review the [MiniLM model card](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and [Qwen model repository](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) for attribution and license details.
6. Start the app.

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8766
   ```

Open http://127.0.0.1:8766. The API documentation is at http://127.0.0.1:8766/docs.

## Testing and results

Run `.\.venv\Scripts\python.exe -m pytest -q` for backend tests and `.\.venv\Scripts\python.exe evaluate.py` for runbook retrieval evaluation.

The recorded evaluation matched **8 of 8 synthetic queries** to their expected runbooks. The cases are included in `evaluation.json`. This is a small development test. It does not measure performance on unfamiliar incidents, recommendation accuracy or remediation success.

The browser test needs a running app, an existing Playwright installation and Microsoft Edge. It checks retrieval, review decisions, analytics and responsive widths. Tests create synthetic incident records in the local database.

## Limits

Matching a log to a runbook is not the same as diagnosing a live system. An unrelated incident can still receive a match. The model can also produce an incorrect recommendation or be influenced by untrusted log text. Review the source and the draft before acting.

There are only four synthetic runbooks. The app does not inspect live services or verify that a fix worked. It is a single-user localhost prototype without authentication. Do not expose it to a network or enter real credentials or personal data into the logs.
