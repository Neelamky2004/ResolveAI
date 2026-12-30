"""One-time setup for a new local ResolveAI instance. Never print credentials."""
import os
import secrets
from pathlib import Path
import tkinter as tk
from tkinter import simpledialog
import psycopg
from psycopg import sql

folder = Path(os.environ["LOCALAPPDATA"]) / "ResolveAIDB"
passfile = folder / "pgpass.conf"
root = tk.Tk()
root.withdraw()
root.attributes("-topmost",True)
def provision():
    if passfile.exists():
        return "existing-passfile"
    password = simpledialog.askstring("ResolveAI | PostgreSQL 18", "Enter the postgres administrator password for 127.0.0.1:5432.\nIt will not be saved. A random application password will be generated.",show="*",parent=root)
    if not password:
        return "cancelled"
    with psycopg.connect(host="127.0.0.1",port=5432,user="postgres",dbname="postgres",password=password,connect_timeout=5,autocommit=True) as conn:
        del password
        if conn.execute("SHOW listen_addresses").fetchone()[0] != "127.0.0.1,::1":
            return "listener-check"
        if conn.execute("SELECT 1 FROM pg_roles WHERE rolname='resolveai_app' UNION ALL SELECT 1 FROM pg_database WHERE datname='resolveai'").fetchone():
            return "name-conflict"
        if conn.execute("SELECT 1 FROM pg_hba_file_rules WHERE error IS NOT NULL OR (type LIKE 'host%' AND auth_method NOT IN ('scram-sha-256','md5'))").fetchone():
            return "hba-check"
        secret = secrets.token_urlsafe(36)
        verifier = conn.pgconn.encrypt_password(secret.encode(),b"resolveai_app",b"scram-sha-256").decode()
        with passfile.open("x",encoding="ascii") as f:
            f.write(f"127.0.0.1:5432:resolveai:resolveai_app:{secret}\n")
        conn.execute(sql.SQL("CREATE ROLE resolveai_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD {}").format(sql.Literal(verifier)))
        conn.execute("CREATE DATABASE resolveai OWNER resolveai_app")
        conn.execute("REVOKE ALL ON DATABASE resolveai FROM PUBLIC")
    return "ready"

try:
    status = provision()
except Exception as exc:
    status = type(exc).__name__
print(status)
root.destroy()
