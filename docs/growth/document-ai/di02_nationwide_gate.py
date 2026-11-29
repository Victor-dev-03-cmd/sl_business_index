"""DI02 nationwide completion gate. Read-only research validation, not ML training."""
import json
from pathlib import Path
from copy import deepcopy
from urllib.parse import urlsplit
r=json.loads(Path("di02_nationwide_coverage_v2.json").read_text())
PROVINCES={"Western","Central","Northern","Southern","Eastern","North Western","North Central","Uva","Sabaragamuwa"}
DISTRICTS={"Colombo","Gampaha","Kalutara","Kandy","Matale","Nuwara Eliya","Jaffna","Kilinochchi","Mannar","Mullaitivu","Vavuniya","Galle","Matara","Hambantota","Ampara","Batticaloa","Trincomalee","Kurunegala","Puttalam","Anuradhapura","Polonnaruwa","Badulla","Moneragala","Ratnapura","Kegalle"}
GATES=("issuer_current_confirmed","version_inventory_complete","language_inventory_complete","visual_specimen_review_complete","training_rights_documented","review_signoff")
def completed(p):
    return all(p.get(k) is True for k in GATES) and type(p.get("authorized_specimen_count")) is int and p["authorized_specimen_count"]>0 and not p.get("issues",[])
def assess(x):
    p=x["provinces"]
    districts=[d for row in p for d in row["districts"]]
    assert len(p)==9 and {row["province"] for row in p}==PROVINCES
    assert len(districts)==25 and set(districts)==DISTRICTS
    assert all(row["refs"] and all(urlsplit(q["url"]).scheme=="https" for q in row["refs"]) for row in p)
    missing=[row["province"] for row in p if not completed(row)]
    nat=x["national_families"]
    assert len(nat)==3 and {z["family"] for z in nat}=={"NIC","BR_CORPORATE","TIN"}
    national_ready=all(z.get("version_inventory_complete") is True and z.get("training_rights_documented") is True for z in nat)
    return {"province_research_rows":len(p),"districts_tracked":len(districts),"province_completion_count":9-len(missing),"incomplete_provinces":missing,"national_families_ready":national_ready,"di03_allowed":not missing and national_ready and x["real_specimens"]>0,"real_specimens":x["real_specimens"],"automatic_lookup_authorizations":x["automatic_lookup_authorizations"],"production_ready":False}
out=assess(r)
assert out["di03_allowed"] is False and out["province_completion_count"]==0
assert all(not completed(p) for p in r["provinces"])
# Gate regression: all evidence flags except each individual missing condition must still deny.
fixture={**r["provinces"][0],**{k:True for k in GATES},"authorized_specimen_count":1,"issues":[]}
assert completed(fixture)
assert all(not completed({**fixture,k:False}) for k in GATES)
assert not completed({**fixture,"authorized_specimen_count":0})
assert not completed({**fixture,"issues":["unresolved version"]})
for bad in [r["provinces"][:-1],r["provinces"][:-1]+[r["provinces"][0]]]:
    try: assess({**r,"provinces":bad})
    except AssertionError: pass
    else: raise AssertionError("missing/duplicate province accepted")
print(json.dumps({"stage":"DI02-nationwide","checks":{"all_nine_rows":True,"all_25_districts_tracked":True,"no_unapproved_specimen_admission":True,"every_missing_gate_denies":True,"zero_specimen_denies":True,"unresolved_issue_denies":True,"missing_or_duplicate_province_denies":True,"next_stage_blocked":True},**out},indent=2))
