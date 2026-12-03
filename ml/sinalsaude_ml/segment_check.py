"""Mede a regra de fim do sinal do app (src/features/signs/segmenter.ts) nos pontos dos vídeos.

ATENÇÃO: segment() imita o segmenter.ts. Mudou lá, mude aqui.

    ml/.venv/Scripts/python -m sinalsaude_ml.segment_check            # espera e cortes (rápido)
    ml/.venv/Scripts/python -m sinalsaude_ml.segment_check --acerto   # treina 2 rodadas e mede o acerto
"""

from __future__ import annotations

import sys
from collections import Counter

import numpy as np
import torch

from .dataset import LABELS, build
from .ines import OUT as INES
from .landmarks import to_frames
from .minds import OUT
from .preprocess import preprocess_sequence, shoulder_frame
from .train import SEED, person_folds, predict, train_model

def arm_up(f, ref, asp, low):
    """algum punho (da mão ou do corpo) levantado"""
    (cx,cy),s=ref
    for h in (f["leftHand"],f["rightHand"]):
        if h and (h[0][1]-cy)/s < low: return True
    p=f["pose"]
    if p:
        for i in (15,16):
            if p[i][3]>=0.5 and 0<=p[i][0]<=1 and 0<=p[i][1]<=1 and (p[i][1]-cy)/s < low: return True
    return False
def segment(frames, fps, asp, low=None, quick=250, lost=250):
    """low=None: regra antiga (só a mão sumir). Senão: braço abaixado termina em quick ms;
    mão sumida com braço levantado, em lost ms."""
    step=1000/fps; run=0; rec=None; ref=None; s_empty=None; s_down=None; n_empty=n_down=0
    for i,f in enumerate(frames):
        ref=shoulder_frame(f["pose"],asp) or ref
        seen=bool(f["leftHand"] or f["rightHand"])
        up=seen if (low is None or ref is None) else arm_up(f,ref,asp,low)
        act=seen and up
        run=run+1 if act else 0
        if seen: n_empty=0; s_empty=None
        else:
            n_empty+=1; s_empty=i if s_empty is None else s_empty
        if up and low is not None or (low is None and seen): n_down=0; s_down=None
        else:
            n_down+=1; s_down=i if s_down is None else s_down
        if rec is None:
            if run>=3: rec=i; s=max(0,i-8)
            continue
        if n_down>=3 and (i-s_down)*step>=quick: return s,i,"ok"
        if n_empty>=3 and (i-s_empty)*step>=lost: return s,i,"ok"
        if (i-rec)*step>=5000: return s,i,"5s"
    return (s,len(frames)-1,"fim") if rec is not None else None
RULES={"original 8 quadros (530ms)":dict(quick=530,lost=530),"ontem 250ms":dict(),
 "braco 1.2 250/600":dict(low=1.2,lost=600),"braco 1.0 250/600":dict(low=1.0,lost=600),"braco 1.2 250/800":dict(low=1.2,lost=800),
 "braco 1.2 200/800":dict(low=1.2,quick=200,lost=800),"braco 1.0 200/800":dict(low=1.0,quick=200,lost=800)}


def waits_and_cuts() -> None:
    for name,files in (("MINDS",sorted(OUT.glob("Sinalizador*/*.npz"))[::2]),("INES",sorted(INES.glob("*.npz")))):
        data=[(p.stem,np.load(p)) for p in files]
        data=[(n,to_frames(d),float(d["fps"]),float(d["width"])/float(d["height"])) for n,d in data]
        for r,kw in RULES.items():
            c=Counter(); cut=[]; wait=[]
            for n,fr,fps,asp in data:
                s=segment(fr,fps,asp,**kw); c[s[2] if s else "nada"]+=1
                if not s: continue
                if s[2]!="fim":
                    rest=segment(fr[s[1]+1:],fps,asp,**kw)
                    # cortado no meio: depois do "fim" a mão ainda fica levantada por >= 4 quadros
                    ref=None; up=0
                    for f in fr[s[1]+1:]:
                        ref=shoulder_frame(f["pose"],asp) or ref
                        if ref and (f["leftHand"] or f["rightHand"]) and arm_up(f,ref,asp,1.0): up+=1
                    if up>=4 and s[2]=="ok": cut.append(n)
                # espera: do último quadro com braço levantado até o resultado
                ref=None; last=s[0]
                for i,f in enumerate(fr[:s[1]+1]):
                    ref=shoulder_frame(f["pose"],asp) or ref
                    if ref and arm_up(f,ref,asp,1.0): last=i
                if s[2]!="fim": wait.append((s[1]-last)/fps)
            print(f"{name} {r:28} {dict(c)} cortados {len(cut)}/{len(data)}  espera media {np.mean(wait):.2f}s p90 {np.percentile(wait,90):.2f}s", cut[:3])


def accuracy() -> None:
    torch.set_num_threads(10)
    data=build(version=2); X,y,sg=data["X"],data["y"],data["signer"].astype(str)
    NOVA=dict(low=1.2,quick=250,lost=800)
    modes={"video inteiro":(1,None),"original 15/s":(1,dict(quick=530,lost=530)),"ontem 15/s":(1,dict()),"nova 15 quadros/s":(1,NOVA),"nova 10 quadros/s":(1.5,NOVA),"nova 7,5 quadros/s":(2,NOVA),"nova 5 quadros/s":(3,NOVA),"nova 3,8 quadros/s":(4,NOVA)}
    hit={m:[] for m in modes}; conf={m:[] for m in modes}; none={m:0 for m in modes}
    for fold in (0,2):
        people=person_folds(sg)[fold]; test=np.isin(sg,people)
        model=train_model("transformer",X[~test],y[~test],seed=SEED+fold)
        for p in sorted(OUT.glob("Sinalizador*/*.npz")):
            d=np.load(p)
            if str(d["signer"]) not in people: continue
            fr=to_frames(d); asp=float(d["width"])/float(d["height"]); t=LABELS.index(str(d["sign"]))
            for m,(k,kw) in modes.items():
                full=fr if k==1 else [fr[int(i*k)] for i in range(int(len(fr)/k))]
                part=full
                if kw is not None:
                    s=segment(full,float(d["fps"])/k,asp,**kw)
                    if not s: none[m]+=1; hit[m].append(0); conf[m].append(0); continue
                    part=full[s[0]:s[1]+1]
                x=preprocess_sequence(part,asp,version=2)
                pr=predict(model,np.asarray([x],dtype=np.float32))[0]
                hit[m].append(int(pr.argmax()==t)); conf[m].append(float(pr.max()>=0.55 and pr.argmax()==t))
    for m in modes: print(f"{m:20} certo {np.mean(hit[m]):.1%}  certo com certeza {np.mean(conf[m]):.1%}  sem trecho {none[m]}  (n={len(hit[m])})",flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    accuracy() if "--acerto" in sys.argv else waits_and_cuts()
