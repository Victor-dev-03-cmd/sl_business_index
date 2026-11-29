"""DI-01: CPU smoke baseline, not a real Sri Lankan document model."""
import json, hashlib, platform, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from sklearn.preprocessing import StandardScaler

SEED=20261129
CLASSES=["nic_layout_proxy","br_layout_proxy","tin_layout_proxy","other"]
# Artificial abstract layouts only, no actual identity numbers, seals, logos,
# signatures, real photographs, issuer artwork or authentic document replicas.
def render(label, group, index):
    rng=np.random.default_rng(SEED+group*10007+index*97+label*997)
    family=np.random.default_rng(SEED+group*239+label*31)
    img=Image.new("L",(128,128),int(rng.integers(225,256)))
    d=ImageDraw.Draw(img)
    margin=int(family.integers(9,19)); y=int(family.integers(12,22))
    ink=int(rng.integers(30,100))
    if label==0:
        d.rectangle((margin,30,margin+31,87),outline=ink,width=3)
        for k in range(4):
            yy=37+k*13
            d.line((margin+40,yy,113,yy),fill=ink,width=2)
    elif label==1:
        d.rectangle((margin,y,128-margin,y+12),outline=ink,width=2)
        for k in range(7):
            yy=y+22+k*10
            d.line((margin,yy,int(rng.integers(86,117)),yy),fill=ink,width=2)
    elif label==2:
        d.rectangle((margin,y,128-margin,y+10),outline=ink,width=2)
        for k in range(5):
            yy=y+23+k*13
            d.rectangle((margin,yy,55,yy+7),outline=ink)
            d.line((65,yy+3,113,yy+3),fill=ink,width=2)
    else:
        for k in range(int(rng.integers(2,9))):
            x1,y1=rng.integers(8,85,size=2)
            d.ellipse((int(x1),int(y1),int(x1+20),int(y1+15)),outline=ink,width=2)
    # Generic photographic distortions; no fraud simulation or authenticity labels.
    img=img.rotate(float(rng.uniform(-10,10)),resample=Image.Resampling.BILINEAR,fillcolor=245)
    if index%4==0: img=img.filter(ImageFilter.GaussianBlur(float(rng.uniform(.4,1.3))))
    pixels=np.asarray(img,dtype=np.float32)
    pixels=np.clip(pixels+rng.normal(0,5,pixels.shape),0,255).astype(np.uint8)
    return pixels
def feature(pixels):
    # Fixed downsampled pixel features, not OCR and not a neural network.
    im=Image.fromarray(pixels).resize((24,24),Image.Resampling.BILINEAR)
    return (255-np.asarray(im,dtype=np.float32)).ravel()/255
def split(groups):
    rows=[]; labels=[]; hashes=[]
    for g in groups:
        for label in range(len(CLASSES)):
            for i in range(16):
                pix=render(label,g,i)
                rows.append(feature(pix)); labels.append(label)
                hashes.append(hashlib.sha256(pix.tobytes()).hexdigest())
    assert len(set(hashes))==len(hashes)
    return np.asarray(rows),np.asarray(labels),set(hashes)
train_groups=list(range(12)); val_groups=list(range(12,16)); test_groups=list(range(16,20))
assert not set(train_groups)&set(val_groups+test_groups)
assert not set(val_groups)&set(test_groups)
Xtr,ytr,htr=split(train_groups); Xv,yv,hv=split(val_groups); Xt,yt,ht=split(test_groups)
assert not(htr&hv or htr&ht or hv&ht)
start=time.perf_counter()
scaler=StandardScaler().fit(Xtr)
model=LogisticRegression(max_iter=500,random_state=SEED,C=0.1).fit(scaler.transform(Xtr),ytr)
# Choose abstention threshold on validation only, then freeze before test.
pv=model.predict_proba(scaler.transform(Xv)); yvhat=pv.argmax(1)
candidates=[]
for threshold in [.5,.6,.7,.8,.9,.95,.99]:
    accepted=pv.max(1)>=threshold
    if accepted.any():
        candidates.append((float(accepted.mean()),float((yvhat[accepted]==yv[accepted]).mean()),threshold))
eligible=[c for c in candidates if c[1]>=.95 and c[0]>=.50]
threshold=max(eligible,key=lambda c:(c[0],c[2]))[2] if eligible else 1.01
pt=model.predict_proba(scaler.transform(Xt)); pred=pt.argmax(1); accept=pt.max(1)>=threshold
# Independent OOD diagnostic: blank/noise; all route to human regardless of model output.
rng=np.random.default_rng(SEED+999999)
ood=np.stack([feature(np.full((128,128),245,dtype=np.uint8))]+[feature(rng.integers(0,256,(128,128),dtype=np.uint8)) for _ in range(31)])
op=model.predict_proba(scaler.transform(ood))
metrics={"stage":"DI-01","scope":"synthetic layout proxy only; no real document validity claims",
 "seed":SEED,"train":len(ytr),"validation":len(yv),"test":len(yt),
 "groups":{"train":train_groups,"validation":val_groups,"test":test_groups},
 "majority_baseline_accuracy":float(np.bincount(yt).max()/len(yt)),
 "test_accuracy":float((pred==yt).mean()),"test_macro_f1":float(f1_score(yt,pred,average="macro")),
 "threshold_from_validation":threshold,"test_coverage":float(accept.mean()),
 "test_selective_accuracy":float((pred[accept]==yt[accept]).mean()) if accept.any() else None,
 "unknown_other_recall":float((pred[yt==3]==3).mean()),
 "ood_confident_rate":float((op.max(1)>=threshold).mean()),
 "confusion_matrix":confusion_matrix(yt,pred,labels=range(4)).tolist(),
 "class_report":classification_report(yt,pred,target_names=CLASSES,output_dict=True,zero_division=0),
 "seconds":round(time.perf_counter()-start,3),"python":platform.python_version(),"numpy":np.__version__,"sklearn":sklearn.__version__,
 "real_document_count":0,"production_ready":False}
# Numeric-only weights, no pickle, with reproducibility manifest.
out=Path("di01_artifacts"); out.mkdir(exist_ok=True)
np.savez_compressed(out/"layout_proxy_weights.npz",coef=model.coef_,intercept=model.intercept_,mean=scaler.mean_,scale=scaler.scale_,classes=model.classes_,threshold=np.array([threshold]))
metrics["weights_sha256"]=hashlib.sha256((out/"layout_proxy_weights.npz").read_bytes()).hexdigest()
(out/"metrics.json").write_text(json.dumps(metrics,indent=2))
print(json.dumps(metrics,indent=2))
