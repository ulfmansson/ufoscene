"""How much does one more GW of Swedish wind lower the price in SE1-SE4?
Poisson (log-linear) regression on hourly data: price ~ exp(wind north + wind south + load + nuclear
+ wind in Denmark, Finland and Germany + German solar + German price + month + hour of day + weekend). Pure standard library.
usage: fit-price.py <rows.json> <out.json>"""
import json,sys,math,random,datetime as D
rows=json.load(open(sys.argv[1])); Z=['SE1','SE2','SE3','SE4']
def feats(r,de=True):
    t=D.datetime.fromtimestamp(r['h']*3600,D.timezone.utc); m=[0.]*12; m[t.month-1]=1.; h=[0.]*8; h[t.hour//3]=1.
    x=[r['wN'],r['wS'],(r['L']-15)/5,(r['nuc']-4.5)/2,r['DK'],r['FI'],r['DE'],r['sol']]
    if de: x.append(r['P']['DE-LU']/100)
    return x+m+h[1:]+[1. if t.weekday()>=5 else 0.]
def solve(A,b):
    n=len(b); M=[A[i][:]+[b[i]] for i in range(n)]
    for i in range(n):
        p=max(range(i,n),key=lambda k:abs(M[k][i])); M[i],M[p]=M[p],M[i]
        for k in range(i+1,n):
            f=M[k][i]/M[i][i]
            if f: M[k]=[a-f*c for a,c in zip(M[k],M[i])]
    x=[0.]*n
    for i in reversed(range(n)): x[i]=(M[i][n]-sum(M[i][j]*x[j] for j in range(i+1,n)))/M[i][i]
    return x
def ppml(X,y,it=12):
    n=len(X[0]); mean=sum(y)/len(y); k=n-20
    b=[0.]*n
    for j in range(k,k+12): b[j]=math.log(mean)
    for _ in range(it):
        A=[[0.]*n for _ in range(n)]; g=[0.]*n
        for x,yy in zip(X,y):
            nz=[(j,v) for j,v in enumerate(x) if v]; mu=math.exp(min(12,sum(b[j]*v for j,v in nz)))
            for j,v in nz:
                g[j]+=(yy-mu)*v; w=mu*v; Aj=A[j]
                for l,u in nz: Aj[l]+=w*u
        for j in range(n): A[j][j]+=1e-6
        s=solve(A,g); b=[p+q for p,q in zip(b,s)]
        if max(map(abs,s))<1e-7: break
    return b
res={}
for de in (True,False):
    X=[feats(r,de) for r in rows]
    for z in Z:
        y=[max(0.,r['P'][z]) for r in rows]; b=ppml(X,y)
        mu=[math.exp(sum(p*q for p,q in zip(b,x))) for x in X]; m=sum(y)/len(y)
        r2=1-sum((a-c)**2 for a,c in zip(y,mu))/sum((a-m)**2 for a in y)
        print('DE' if de else 'noDE',z,'north %.4f south %.4f per GW'%(b[0],b[1]),'load %.3f nuc %.3f'%(b[2],b[3]),'R2 %.2f'%r2,flush=True)
        if de: res[z]={'north':b[0],'south':b[1],'r2':r2}
# uncertainty: refit on resampled weeks
random.seed(1); wk={}
for r in rows: wk.setdefault(r['h']//168,[]).append(r)
B={z:[] for z in Z}
for k in range(24):
    s=[r for w in random.choices(list(wk),k=len(wk)) for r in wk[w]]; X=[feats(r) for r in s]
    for z in Z:
        b=ppml(X,[max(0.,r['P'][z]) for r in s],7); B[z].append(b[:2])
for z in Z:
    for j,n in enumerate(('north','south')):
        v=sorted(q[j] for q in B[z]); res[z][n+'_range']=[round(v[1],4),round(v[-2],4)]
    res[z]={k:(round(v,4) if isinstance(v,float) else v) for k,v in res[z].items()}; print(z,res[z])
json.dump(res,open(sys.argv[2],'w'))
