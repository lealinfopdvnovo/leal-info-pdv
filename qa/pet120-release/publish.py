import hashlib,json,re,sys,zipfile
from pathlib import Path
import google.auth
from google.auth.transport.requests import AuthorizedSession
credentials,_=google.auth.default(scopes=['https://www.googleapis.com/auth/datastore'])
session=AuthorizedSession(credentials)
base='https://firestore.googleapis.com/v1/projects/novo-91da7436/databases/(default)/documents/'
code='009'
catalog=base+'petProdHomologation/'+code
digest='3fa79bd0dc5405e7327122b204a542c412ce87bf80da7dac6a90cd53319932b2'
def client():
    r=session.get(base+'clients/'+code,timeout=30);r.raise_for_status()
    f=r.json()['fields']
    assert f['active']['booleanValue'] and f['plan']['stringValue'] in ('plus','pro')
    assert f.get('retirementStatus',{}).get('stringValue') not in ('aposentado','retired')
    activation=f['publishedActivationId']['stringValue']
    assert re.fullmatch('[a-f0-9]{64}',activation)
    r=session.get(base+'activationKeys/'+activation,timeout=30);r.raise_for_status()
    assert r.json()['fields']['enabled']['booleanValue']
    return activation
def val(v):
    if isinstance(v,bool):return {'booleanValue':v}
    if isinstance(v,int):return {'integerValue':str(v)}
    if isinstance(v,str):return {'stringValue':v}
    if isinstance(v,dict):return {'mapValue':{'fields':{k:val(x) for k,x in v.items()}}}
    raise TypeError()
if sys.argv[1]=='prepare':
    activation=client()
    r=session.get(catalog,timeout=30);r.raise_for_status()
    old=r.json()
    oldmanifest=old['fields']['envelope']['mapValue']['fields']['manifest']['mapValue']['fields']
    assert oldmanifest['petVersion']['stringValue']=='2.1','Unexpected catalog version'
    assert oldmanifest['sha256']['stringValue']=='da69fe5422932edcd7cda48beb138bddef22927c23dd6e0e42340076fb1b0a35'
    Path('rollback').mkdir(exist_ok=True)
    Path('rollback/catalog-009-before.json').write_text(json.dumps(old))
    package=Path('private/pet-009.zip').read_bytes()
    assert hashlib.sha256(package).hexdigest()==digest
    with zipfile.ZipFile('private/pet-009.zip') as z:
        assert sorted(z.namelist())==['Extensions/PET/Pet.dll','Extensions/PET/manifest.json']
        m=json.loads(z.read('Extensions/PET/manifest.json'))
        assert (m['Identity'],m['TargetClientCode'],m['Version'],m['MinGlobalVersion'],m['ApiVersion'])==(code,code,'1.20','10.470',1)
        assert hashlib.sha256(z.read('Extensions/PET/Pet.dll')).hexdigest()==m['Sha256']
    Path('private/meta.json').write_text(json.dumps(dict(clientCode=code,activationId=activation,version='1.20',coreVersion='10.470',sha256=digest)))
    print('PASS active licence; package 1.20; previous 009 catalog archived.')
else:
    activation=client()
    env=json.loads(Path('private/signed.json').read_text())
    assert env['manifest']['activationId']==activation and env['manifest']['clientCode']==code
    assert env['manifest']['petVersion']=='1.20' and env['manifest']['sha256']==digest
    assets=json.loads(Path('private/assets.json').read_text())['assets']
    asset=next(a for a in assets if a['name']=='pet-009.zip')
    asset_id=asset['apiUrl'].split('/')[-1]
    assert asset_id.isdigit()
    old=json.loads(Path('rollback/catalog-009-before.json').read_text())
    doc=dict(suspended=False,envelope=env,assetId=asset_id)
    params=[('currentDocument.updateTime',old['updateTime'])]+[('updateMask.fieldPaths',key) for key in doc]
    r=session.patch(catalog,params=params,json={'fields':{k:val(v) for k,v in doc.items()}},timeout=30)
    r.raise_for_status()
    current=r.json()
    assert all(current['fields'][k]==val(v) for k,v in doc.items())
    Path('rollback/catalog-009-after.json').write_text(json.dumps(current))
    print('PASS catalog 009 -> PET 1.20 using compare-and-swap; other clients unchanged.')
