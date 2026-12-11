"""Release precisely three panel assets while preserving the current Hosting site."""
import gzip
import hashlib
import os
from pathlib import Path
import subprocess
import time

import google.auth
from google.auth.transport.requests import AuthorizedSession
import requests

PROJECT = "novo-91da7436"
BASELINE = "4136cb3106670b59f9b44224c4a25b6c3213c7d5"
API = "https://firebasehosting.googleapis.com/v1beta1/"
RULES = f"https://firebaserules.googleapis.com/v1/projects/{PROJECT}/releases/cloud.firestore"
SITE = f"https://{PROJECT}.web.app"
PUBLIC = Path("qa/email-license/cloud/public")
FILENAMES = ("index.html", "app.js", "email-serial-plan-change.mjs")
assert os.environ["PROJECT_ID"] == PROJECT
credentials, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
session = AuthorizedSession(credentials)


def api(method, url, *, params=None, body=None, data=None):
    response = session.request(method, url, params=params, json=body, data=data,
        headers={"Content-Type": "application/octet-stream"} if data is not None else None,
        timeout=60)
    if not response.ok:
        raise RuntimeError(f"{method} {url.split('?')[0]}: HTTP {response.status_code}")
    return response.json() if response.content else {}


def latest():
    return api("GET", API + f"sites/{PROJECT}/releases", params={"pageSize": 1})["releases"][0]["version"]["name"]


def files_for(version):
    files = {}
    token = ""
    while True:
        result = api("GET", API + version + "/files", params={"pageSize": 1000, "pageToken": token})
        files.update({item["path"]: item["hash"] for item in result.get("files", [])})
        token = result.get("nextPageToken", "")
        if not token:
            return files


def fetch_public(path, params=None):
    result = requests.get(SITE + path, params=params, timeout=20, headers={"Cache-Control": "no-cache"})
    result.raise_for_status()
    return result.content


def release(version, message):
    return api("POST", API + f"sites/{PROJECT}/releases", params={"versionName": version}, body={"message": message})


old = latest()
configuration = api("GET", API + old).get("config", {})
rules_before = api("GET", RULES)["rulesetName"]
mapping = files_for(old)
for name in ("index.html", "app.js"):
    expected = subprocess.check_output(["git", "show", f"{BASELINE}:{PUBLIC.as_posix()}/{name}"])
    live = fetch_public("/licencas/" + name, {"review": os.environ["GITHUB_SHA"]})
    if live != expected:
        raise RuntimeError("O painel publicado divergiu da base revisada: " + name)
assert "/licencas/email-serial-plan-change.mjs" not in mapping, "O módulo de destino já existe no Hosting."

changed = {"/licencas/" + name: (PUBLIC / name).read_bytes() for name in FILENAMES}
compressed = {}
for path, raw in changed.items():
    artifact = gzip.compress(raw, mtime=0)
    digest = hashlib.sha256(artifact).hexdigest()
    compressed[digest] = artifact
    mapping[path] = digest
assert b'app.js?v=email-serial-plan-v2' in changed["/licencas/index.html"]
assert b'Salve o cadastro e atualize a lista antes de gerar a licen' in changed["/licencas/app.js"]

candidate = api("POST", API + f"sites/{PROJECT}/versions", body={"config": configuration})["name"]
entries = list(mapping.items())
for offset in range(0, len(entries), 1000):
    populated = api("POST", API + candidate + ":populateFiles", body={"files":dict(entries[offset:offset + 1000])})
    for digest in populated.get("uploadRequiredHashes", []):
        if digest not in compressed:
            raise RuntimeError("Arquivo preservado indisponível. Publicação interrompida.")
        api("POST", populated["uploadUrl"] + "/" + digest, data=compressed[digest])

api("PATCH", API + candidate, params={"updateMask":"status"}, body={"status":"FINALIZED"})
assert files_for(candidate) == mapping, "Mapa final divergente."
assert latest() == old, "Hosting alterado durante a preparação."

published = False
try:
    release(candidate, "Painel de licenças: mudança manual de plano E-mail + serial")
    published = True
    for attempt in range(10):
        try:
            landing = fetch_public("/licencas", {"verify": os.environ["GITHUB_SHA"], "attempt": attempt})
            app = fetch_public("/licencas/app.js", {"v":"email-serial-plan-v2"})
            module = fetch_public("/licencas/email-serial-plan-change.mjs")
            if (b"app.js?v=email-serial-plan-v2" in landing and app == changed["/licencas/app.js"]
                    and module == changed["/licencas/email-serial-plan-change.mjs"]):
                break
        except requests.RequestException:
            pass
        time.sleep(3)
    else:
        raise RuntimeError("Os bytes no endereço público não conferem com a versão revisada.")
    assert latest() == candidate
    assert api("GET", RULES)["rulesetName"] == rules_before, "O ruleset mudou durante a verificação."
    print(f"Hosting ativo: {candidate}")
    print(f"Ruleset preservado: {rules_before}")
    print("PASS https://novo-91da7436.web.app/licencas/app.js?v=email-serial-plan-v2 confere byte a byte.")
except Exception:
    if published and latest() == candidate:
        release(old, "Rollback da publicação exclusiva do painel de licenças")
        print(f"Hosting restaurado: {old}")
    raise
