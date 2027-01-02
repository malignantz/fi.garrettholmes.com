"""B7: base = the reader's essentials, bonus = the rest, with an optional minimum for fun.

    python3 -I research/partb/b7_essentials.py

Research only; the live rule is unchanged. A row reads (essentials, minimum fun, yearly mortgage in fixed
dollars, years left on it, mode, c, plan changes). Modes: hard (always pay both), soft (drop the minimum when essentials look
underfunded at a cautious return c), strict (then pay essentials only, no limit on cuts)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import b6_age_shape as b
from b6_age_shape import Hn,R,history
from multiprocessing import Pool
med=lambda v:R.percentile(list(v),.5)
def run(a):
    living,fun,mort,yrs,mode,c,kw=a
    kw=dict(kw); age=kw.pop("age",40); res=kw.pop("resh",False)
    p=Hn.make_plan(age=age,floor=0.0,**kw); ms=b.reshuffled(p) if res else history(p); dec=b._decide
    N=p["horizon"]; infl=R.ASSUMED_INFLATION; out={}
    for y,m in ms.items():
        st={"dropped":set()}
        def d(ctx):
            k=ctx["k"]; lv=ctx["level"]
            B=lambda j:living+(mort/lv/(1+infl)**(j-k) if j<yrs else 0)
            ctx={**ctx,"F":B(k)+fun}
            if mode!="hard":
                H=ctx["H"]; inc=ctx["income"]
                need=sum((B(k+j)-R.at(inc,k+j))/(1+c)**j for j in range(H))
                if ctx["P"]<need:
                    ctx["F"]=B(k); st["dropped"].add(k)
                    if mode=="strict":
                        ctx["collar"]={**ctx["collar"],"enabled":False}; 
                        r=dec(ctx); return {**r,"spend":B(k)}
            return dec(ctx)
        R.decide=d
        rows=R.simulate(p,m); lv=1.0; E=[]
        for k in range(len(rows)):
            E.append(living+(mort/lv if k<yrs else 0)); lv=R.next_level(p,m[k],lv)
        out[y]=(rows,E)
    R.decide=dec
    miss=sum(any(r["spendActual"]<e-.01 for r,e in zip(rs,E)) for rs,E in out.values())
    nofun=[sum(r["spendActual"]<e+fun-.01 for r,e in zip(rs,E)) for rs,E in out.values()]
    life=[sum(r["spendActual"] for r in rs)/len(rs) for rs,_ in out.values()]
    bon=[sum(rs[k]["spendActual"]-E[k] for k in range(10))/10 for rs,E in out.values()]
    return (a,len(out),miss,sum(n>0 for n in nofun),max(nofun),R.percentile(life,.1),med(life),R.percentile(bon,.1),med(bon))
if __name__=="__main__":
    J=[]; D={}
    for L,f in ((30000,0),(25000,5000),(28000,5000),(30000,5000),(25000,10000),(20000,10000)):
        J.append((L,f,0,0,"hard",0,D))
        if f:
            for c in (.02,.03,.04):
                J+= [(L,f,0,0,"soft",c,D),(L,f,0,0,"strict",c,D)]
    for L in (32000,35000,40000): J.append((L,0,0,0,"hard",0,D)); J.append((L,0,0,0,"strict",.03,D))
    for yrs in (10,15,20,25,30): 
        for L,mo in ((22000,18000),(20000,15000),(25000,15000)): J.append((L,0,mo,yrs,"hard",0,D))
    for kw in ({"haircut":.01},{"resh":True},{"ss":False},{"age":65}):
        for L,f in ((30000,0),(25000,5000)):
            J.append((L,f,0,0,"hard",0,kw)); 
            if f: J+=[(L,f,0,0,"soft",.03,kw),(L,f,0,0,"strict",.03,kw)]
    with Pool(4) as pool:
        for a,n,mi,nf,mx,p10,m,b1,b5 in pool.imap(run,J):
            print(f"{str(a):78} essentials missed {mi:3}/{n} min-fun missed {nf:3} (max yrs {mx:2}) life {p10:.0f}/{m:.0f} fun yrs1-10 {b1:.0f}/{b5:.0f}",flush=True)
