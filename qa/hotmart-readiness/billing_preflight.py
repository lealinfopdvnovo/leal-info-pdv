"""Enable only the billing-inspection API, then read billing state.
Never links billing accounts, creates compute, reads secrets or changes IAM.
Owner authorized Hotmart deployment; paid resources remain gated.
"""
import json, os, pathlib, time
import google.auth
from google.auth.transport.requests import AuthorizedSession
p = os.environ["PROJECT_ID"]
assert p == "novo-91da7436"
creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
s = AuthorizedSession(creds)
report = {"project": p, "billingAccountModified": False, "runtimeCreated": False, "checks": {}}
def safe(r):
    v = {"http": r.status_code}
    if not r.ok:
        e = r.json().get("error", {})
        v["status"] = e.get("status")
        v["reasons"] = [d.get("reason") for d in e.get("details", []) if isinstance(d, dict) and d.get("reason")]
    return v
u = "https://cloudbilling.googleapis.com/v1/projects/" + p + "/billingInfo"
r = s.get(u, timeout=30)
if r.status_code == 403 and "SERVICE_DISABLED" in safe(r).get("reasons", []):
    enable = s.post("https://serviceusage.googleapis.com/v1/projects/" + p + "/services/cloudbilling.googleapis.com:enable", json={}, timeout=30)
    report["checks"]["enableBillingInspectionApi"] = safe(enable)
    if enable.ok:
        operation = enable.json()
        for _ in range(12):
            if operation.get("done"): break
            time.sleep(5)
            op = s.get("https://serviceusage.googleapis.com/v1/" + operation["name"], timeout=30)
            if not op.ok:
                report["checks"]["enableOperation"] = safe(op)
                break
            operation = op.json()
        report["checks"]["enableDone"] = bool(operation.get("done") and not operation.get("error"))
        r = s.get(u, timeout=30)
report["checks"]["billing"] = safe(r)
if r.ok:
    report["checks"]["billing"]["billingEnabled"] = bool(r.json().get("billingEnabled"))
pathlib.Path("hotmart-preflight").mkdir(exist_ok=True)
pathlib.Path("hotmart-preflight/result.json").write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
