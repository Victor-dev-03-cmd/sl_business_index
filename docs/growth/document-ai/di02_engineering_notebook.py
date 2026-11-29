# CELL 1 — reproducible abstract image dataset (no government templates)
import os
os.environ["OMP_NUM_THREADS"]="1"
os.environ["OPENBLAS_NUM_THREADS"]="1"
import json, hashlib, platform
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import NearestNeighbors
from sklearn.metrics import confusion_matrix, f1_score
from sklearn.pipeline import make_pipeline
SEED = 20261130
SIZE = 96
CLASSES = ["card_proxy", "sheet_proxy", "grid_proxy", "other_proxy"]
def image_for(label, group, index):
    rng = np.random.default_rng(np.random.SeedSequence([SEED, group, label, index]))
    img = Image.new("L",(SIZE,SIZE),int(rng.integers(220,256)))
    d = ImageDraw.Draw(img)
    x,y = map(int,rng.integers(8,18,2))
    ink = int(rng.integers(20,110))
    if label == 0:
        d.rectangle((x,y,x+20,y+35),outline=ink,width=3)
        for k in range(4):
            d.line((x+28,y+k*9,82,y+k*9),fill=ink,width=2)
    elif label == 1:
        for k in range(6):
            d.line((x,y+k*11,int(rng.integers(65,85)),y+k*11),fill=ink,width=2)
    elif label == 2:
        for k in range(4):
            for j in range(3):
                xx=x+j*23; yy=y+k*17
                d.rectangle((xx,yy,xx+13,yy+9),outline=ink,width=2)
    else:
        for k in range(5):
            xx,yy=map(int,rng.integers(8,75,2))
            d.ellipse((xx,yy,xx+12,yy+12),outline=ink,width=2)
    img=img.rotate(float(rng.uniform(-12,12)),resample=Image.Resampling.BILINEAR,fillcolor=245)
    if index%4==0:
        img=img.filter(ImageFilter.GaussianBlur(float(rng.uniform(.3,1.1))))
    pix=np.asarray(img,dtype=np.float32)
    pix=np.clip(pix+rng.normal(0,3,pix.shape),0,255).astype(np.uint8)
    if index%5==0:
        pix=np.rot90(pix,k=int(rng.integers(1,4))).copy()
    return pix
def dataset(groups):
    images=[]; labels=[]; hashes=set()
    for group in groups:
        for label in range(len(CLASSES)):
            for idx in range(12):
                pix=image_for(label,group,idx)
                digest=hashlib.sha256(pix.tobytes()).hexdigest()
                assert digest not in hashes
                hashes.add(digest); images.append(pix); labels.append(label)
    return np.stack(images),np.array(labels),hashes
train_groups=range(12)
val_groups=range(12,16)
test_groups=range(16,20)
assert not set(train_groups)&set(val_groups) and not set(train_groups)&set(test_groups) and not set(val_groups)&set(test_groups)
A,ytrain,htrain=dataset(train_groups)
B,yval,hval=dataset(val_groups)
C,ytest,htest=dataset(test_groups)
assert not(htrain&hval or htrain&htest or hval&htest)
print("Synthetic split:",len(A),len(B),len(C),"classes:",CLASSES)


# CELL 2 — image features and actual classifier training
# Rotation-invariant pooled spatial features, not a document authenticity model.
def feature(pix):
    if pix.ndim!=2 or pix.shape!=(SIZE,SIZE):
        raise ValueError("expected 96x96 grayscale image")
    views=[]
    for k in range(4):
        a=np.asarray(Image.fromarray(np.rot90(pix,k).copy()).resize((16,16),Image.Resampling.BILINEAR),dtype=np.float32)
        a=(255-a)/255
        views.append(a.ravel())
    z=np.stack(views)
    return np.concatenate([z.mean(axis=0),z.max(axis=0)])
def features(images):
    return np.stack([feature(p) for p in images])
Xtrain=features(A)
Xval=features(B)
Xtest=features(C)
scaler=StandardScaler().fit(Xtrain)
Ztrain=scaler.transform(Xtrain)
classifier=LogisticRegression(C=.1,max_iter=500,random_state=SEED)
classifier.fit(Ztrain,ytrain)
neighbors=NearestNeighbors(n_neighbors=1,algorithm="brute").fit(Ztrain)
def score(images):
    z=scaler.transform(features(images))
    prob=classifier.predict_proba(z)
    dist=neighbors.kneighbors(z,return_distance=True)[0][:,0]
    return prob.argmax(axis=1),prob.max(axis=1),dist
print("FIT completed; coefficient shape:",classifier.coef_.shape)


# CELL 3 — validation-only confidence/distance gate and independent unknown sets
def unknowns(seed,n=64):
    rng=np.random.default_rng(seed)
    rows=[]
    for i in range(n):
        mode=i%4
        if mode==0:
            p=np.full((SIZE,SIZE),int(rng.integers(220,256)),dtype=np.uint8)
        elif mode==1:
            p=rng.integers(0,256,(SIZE,SIZE),dtype=np.uint8)
        elif mode==2:
            p=np.tile(np.linspace(0,255,SIZE,dtype=np.uint8),(SIZE,1))
            p=np.roll(p,int(rng.integers(1,SIZE)),axis=1)
        else:
            im=Image.new("L",(SIZE,SIZE),245); d=ImageDraw.Draw(im)
            for j in range(12):
                x,y=map(int,rng.integers(0,SIZE,2))
                d.line((x,y,95-x,95-y),fill=int(rng.integers(10,180)),width=2)
            p=np.asarray(im)
        rows.append(p)
    return np.stack(rows)
Uval=unknowns(SEED+1,64)
Utest=unknowns(SEED+2,128)
vp,vc,vd=score(B)
_,uc,ud=score(Uval)
def quality(images):
    return np.array([5 <= float(p.std()) <= 70 for p in images])
vq=quality(B); uq=quality(Uval)
candidates=[]
for c in [.5,.6,.7,.8,.9,.95,.99]:
    for q in [.8,.9,.95,.99,1.0]:
        d=float(np.quantile(vd,q))
        good=vq&(vc>=c)&(vd<=d)
        bad=uq&(uc>=c)&(ud<=d)
        if good.any():
            accuracy=float((vp[good]==yval[good]).mean())
            coverage=float(good.mean())
            far=float(bad.mean())
            if far<=.05 and accuracy>=.95 and coverage>=.50:
                candidates.append((coverage,accuracy,-far,c,d))
if candidates:
    coverage,accuracy,negfar,CONFIDENCE,DISTANCE=max(candidates)
else:
    CONFIDENCE,DISTANCE=1.01,-1.
print("Frozen validation thresholds:",CONFIDENCE,DISTANCE,"eligible candidates:",len(candidates))
def predict_research(images):
    pred,conf,dist=score(images)
    accept=quality(images)&(conf>=CONFIDENCE)&(dist<=DISTANCE)
    return pred,conf,accept


# CELL 4 — held-out evaluation; no tuning against this test set
pred,conf,accept=predict_research(C)
up,uo,ua=predict_research(Utest)
# Proxy 'other' never maps to an evidence candidate, even when classified correctly.
eligible=accept&(pred!=3)
metrics={
    "stage":"DI02-engineering-synthetic",
    "train_images":len(A),"validation_images":len(B),"test_images":len(C),
    "unknown_validation":len(Uval),"unknown_test":len(Utest),
    "closed_set_accuracy":float((pred==ytest).mean()),
    "macro_f1":float(f1_score(ytest,pred,average="macro")),
    "selective_coverage":float(accept.mean()),
    "selective_accuracy":float((pred[accept]==ytest[accept]).mean()) if accept.any() else None,
    "raw_unknown_confidence_rate":float((uo>=CONFIDENCE).mean()),
    "unknown_gate_acceptance_rate":float(ua.mean()),
    "unknown_evidence_candidate_rate":float((ua&(up!=3)).mean()),
    "other_evidence_candidate_rate":float(eligible[ytest==3].mean()),
    "confusion_matrix":confusion_matrix(ytest,pred,labels=range(4)).tolist(),
    "thresholds":{"confidence":CONFIDENCE,"distance":DISTANCE},
    "real_documents":0,"production_ready":False,"admin_decision_only":True
}
print(json.dumps(metrics,indent=2))
# No production decision or registry lookup exists in this notebook.


# CELL 5 — offline OCR/QR capability discovery and safe result boundary
import importlib.util, shutil, subprocess
from urllib.parse import urlsplit
availability={name:importlib.util.find_spec(name) is not None for name in ["cv2","pytesseract","qrcode"]}
languages=[]
if shutil.which("tesseract"):
    result=subprocess.run(["tesseract","--list-langs"],capture_output=True,text=True,timeout=10,check=False)
    languages=[x.strip() for x in result.stdout.splitlines() if x.strip() and not x.startswith("List of")]
def report_only(document_type,confidence,unknown):
    return {"candidate_type":None if unknown else document_type,
            "confidence":None if unknown else float(confidence),
            "official_status":"not_checked","decision":"manual_review"}
assert report_only("card_proxy",.99,True)["candidate_type"] is None
assert report_only("card_proxy",.99,False)["decision"]=="manual_review"
# Optional local QR smoke test uses a harmless synthetic string; no URL follow.
qr_test="not_available"
if availability["cv2"] and availability["qrcode"]:
    import cv2, qrcode
    qr=np.asarray(qrcode.make("SLBI-SYNTHETIC-QR-TEST").convert("L"))
    decoded,_,_=cv2.QRCodeDetector().detectAndDecode(qr)
    qr_test="pass" if decoded=="SLBI-SYNTHETIC-QR-TEST" else "fail"
print(json.dumps({"packages":availability,"tesseract_languages":languages,
 "multilingual_ocr_ready":all(x in languages for x in ["eng","tam","sin"]),
 "synthetic_qr_decode":qr_test,"external_lookup":False,"human_final_decision":True},indent=2))
