"""Downloads a year of hourly prices, production, consumption and neighbouring wind into ./mkt,
then writes mkt/rows.json with one row per hour. Run in an empty work folder; change YEAR to move the period."""
import os,subprocess,json,glob,time,datetime as D
from collections import defaultdict
os.makedirs("mkt",exist_ok=True); os.chdir("mkt")
YEAR=2025 # period: 1 December YEAR to 30 November YEAR+1
Z={'SE1':'10Y1001A1001A44P','SE2':'10Y1001A1001A45N','SE3':'10Y1001A1001A46L','SE4':'10Y1001A1001A47J'}
def get(f,*args):
    for k in range(8):
        if subprocess.run(['curl','-sS','-f','-m','150',*args,'-o',f]).returncode==0:
            try: json.load(open(f)); return
            except ValueError: pass
        time.sleep(20)
    raise SystemExit('could not download '+f)
for y,m in [(YEAR,12)]+[(YEAR+1,m) for m in range(1,12)]:
    n=(y+(m==12),m%12+1); a=f'{y}-{m:02d}-01'; b=f'{n[0]}-{n[1]:02d}-01'
    for z,e in Z.items():
        for k,u in (('prod','EXP16/Volumes'),('cons','EXP15/Aggregate')):
            get(f'{k}_{z}_{a}.json',f'https://api.opendata.esett.com/{u}?start={a}T00:00:00.000Z&end={b}T00:00:00.000Z&mba={e}&resolution=hour')
Q=[(f'{YEAR}-12-01',f'{YEAR+1}-03-31'),(f'{YEAR+1}-04-01',f'{YEAR+1}-07-31'),(f'{YEAR+1}-08-01',f'{YEAR+1}-11-30')]
for a,b in Q:
    for z in [*Z,'DE-LU']: get(f'price_{z}_{a}.json',f'https://api.energy-charts.info/price?bzn={z}&start={a}&end={b}'); time.sleep(4)
    for c in ('de','fi'): get(f'{c}_{a}.json',f'https://api.energy-charts.info/public_power?country={c}&start={a}&end={b}'); time.sleep(4)
get('dk.json','-G','https://api.energidataservice.dk/dataset/ProductionConsumptionSettlement','--data-urlencode',f'start={YEAR}-12-01T00:00','--data-urlencode',f'end={YEAR+1}-12-01T00:00','--data-urlencode','filter={"PriceArea":["DK1","DK2"]}','--data-urlencode','limit=0')

# ---- one row per hour
ts=lambda s:int(D.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp())//3600
avg=lambda d:{h:sum(v)/len(v) for h,v in d.items()}
wind={z:defaultdict(float) for z in Z}; nuc=defaultdict(float); load={z:{} for z in Z}
for z in Z:
    for f in glob.glob(f'prod_{z}_*.json'):
        for r in json.load(open(f)): # MWh per quarter hour, so the sum is MWh per hour
            h=ts(r['timestampUTC']); wind[z][h]+=(r['wind'] or 0)+(r['windOffshore'] or 0)
            if z=='SE3': nuc[h]+=r['nuclear'] or 0
    for f in glob.glob(f'cons_{z}_*.json'):
        for r in json.load(open(f)): load[z][ts(r['timestampUTC'])]=-(r['total'] or 0)
P={}
for z in [*Z,'DE-LU']:
    a=defaultdict(list)
    for f in glob.glob(f'price_{z}_*.json'):
        d=json.load(open(f))
        for t,p in zip(d['unix_seconds'],d['price']):
            if p is not None: a[t//3600].append(p)
    P[z]=avg(a)
def power(c,names):
    a=defaultdict(list)
    for f in glob.glob(f'{c}_*.json'):
        d=json.load(open(f)); s=[p['data'] for p in d['production_types'] if p['name'] in names]
        for i,t in enumerate(d['unix_seconds']): a[t//3600].append(sum(x[i] or 0 for x in s)/1000)
    return avg(a)
W=('Wind offshore','Wind onshore'); de,sol,fi=power('de',W),power('de',('Solar',)),power('fi',W); dk=defaultdict(float)
for r in json.load(open('dk.json'))['records']: dk[ts(r['HourUTC']+'Z')]+=sum(v or 0 for k,v in r.items() if 'Wind' in k)/1000
rows=[]
for h in sorted(set.intersection(*map(set,[*wind.values(),*load.values(),*P.values(),de,fi,dk]))):
    g=lambda *a:sum(wind[z][h] for z in a)/1000
    rows.append(dict(h=h,wN=g('SE1','SE2'),wS=g('SE3','SE4'),L=sum(load[z][h] for z in Z)/1000,nuc=nuc[h]/1000,DK=dk[h],FI=fi[h],DE=de[h]/10,sol=sol[h]/10,P={z:P[z][h] for z in P}))
json.dump(rows,open('rows.json','w')); print(len(rows),'hours')
