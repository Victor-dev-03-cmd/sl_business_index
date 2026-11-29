"""DI-02 governance gate: no downloads, network, real specimens or model training."""
import json
from pathlib import Path
from urllib.parse import urlsplit
from collections import Counter
from copy import deepcopy
r=json.loads(Path("di02_source_registry.json").read_text())
OFFICIAL={"drp.gov.lk","drc.gov.lk","www.ird.gov.lk","bnr.wp.gov.lk","tourism.cp.gov.lk","np.gov.lk","documents.gov.lk"}
def official_ref(url):
    try:
        u=urlsplit(url)
        return u.scheme=="https" and u.hostname in OFFICIAL and u.username is None and u.password is None and u.port in (None,443) and not u.fragment
    except (ValueError,TypeError):
        return False
def eligible_for_ingestion(source, specimen):
    # Future specimen admission gate, not an authorization service. All proof
    # fields require trusted human-reviewed records, not applicant assertions.
    return bool(source and specimen and official_ref(source.get("url",""))
      and source.get("training_permission")=="documented_approved"
      and specimen.get("source_id")==source.get("id")
      and specimen.get("permission_record") and specimen.get("reviewer_record")
      and specimen.get("data_classification")=="non_personal_or_approved_redacted"
      and specimen.get("redaction_reviewed") is True
      and specimen.get("group_id") and specimen.get("content_sha256")
      and specimen.get("purpose")=="document_ai_training"
      and specimen.get("retention_approved") is True
      and specimen.get("independent_review") is True)
def validate_registry(reg):
    rows=reg["sources"]
    assert len({s["id"] for s in rows})==len(rows)
    assert all(official_ref(s["url"]) for s in rows)
    assert {s["family"] for s in rows}==set(reg["required_document_families"])
    assert all(s["reviewed_on"]==reg["reviewed_on"] for s in rows)
    assert all(s["automatic_lookup_authorized"] is False for s in rows)
    assert all(s["training_permission"]=="not_established" and s["specimen_count"]==0 for s in rows)
    assert reg["actual_document_count"]==0 and reg["policy"]["ai_final_approval"] is False
    return True
checks={}
checks["registry_invariants"]=validate_registry(r)
checks["unapproved_specimens_denied"]=all(not eligible_for_ingestion(s,{"source_id":s["id"]}) for s in r["sources"])
checks["host_spoofing_denied"]=all(not official_ref(u) for u in ["http://drp.gov.lk/","https://drp.gov.lk.example.invalid/","https://drp.gov.lk@example.invalid/","https://example.invalid/?drp.gov.lk","https://drp.gov.lk:444/"])
candidate={"source_id":r["sources"][0]["id"],"permission_record":"SYNTHETIC-PROOF","reviewer_record":"SYNTHETIC-REVIEW","data_classification":"non_personal_or_approved_redacted","redaction_reviewed":True,"group_id":"fixture-group","content_sha256":"0"*64,"purpose":"document_ai_training","retention_approved":True,"independent_review":True}
checks["public_reference_is_not_permission"]=not eligible_for_ingestion(r["sources"][0],candidate)
approved={**r["sources"][0],"training_permission":"documented_approved"}
checks["synthetic_positive_contract_only"]=eligible_for_ingestion(approved,candidate)
checks["missing_proof_denied"]=all(not eligible_for_ingestion(approved,{**candidate,k:None}) for k in candidate)
checks["cross_source_denied"]=not eligible_for_ingestion(approved,{**candidate,"source_id":"different"})
assert all(checks.values())
print(json.dumps({"stage":"DI-02","checks":checks,"reference_records":len(r["sources"]),"family_counts":dict(Counter(s["family"] for s in r["sources"])),"evidence_status":dict(Counter(s["evidence"] for s in r["sources"])),"province_reference_count":len({s["region"] for s in r["sources"] if s["family"]=="BR_PROVINCIAL"}),"unresolved_provinces":r["unresolved_provinces"],"training_eligible_real_specimens":0,"automatic_registry_authorizations":0,"real_document_model_trained":False,"production_ready":False},indent=2))
