import dnfile,json,hashlib,difflib
from pathlib import Path
from dncil.cil.body.reader import read_method_body_from_bytes
from dncil.clr.token import Token
sha=lambda b:hashlib.sha256(b).hexdigest()
def inspect(path):
 p=dnfile.dnPE(path);owners={}
 nested={id(n.NestedClass.row):n.EnclosingClass.row for n in p.net.mdtables.NestedClass.rows}
 def typename(t):
  if id(t) in nested:return typename(nested[id(t)])+'+'+str(t.TypeName)
  return str(t.TypeNamespace)+'.'+str(t.TypeName)
 def signature(data,onlytype=False):
  pos=0
  def num():
   nonlocal pos
   a=data[pos];pos+=1
   if a<128:return a
   if a<192:r=((a&63)<<8)|data[pos];pos+=1;return r
   r=((a&31)<<24)|(data[pos]<<16)|(data[pos+1]<<8)|data[pos+2];pos+=3;return r
  def token():
   n=num();table=[2,1,27][n&3];return rowname(p.net.mdtables.tables[table].rows[(n>>2)-1])
  def typ():
   nonlocal pos
   e=data[pos];pos+=1
   if e in (0x11,0x12):return [e,token()]
   if e in (0x0f,0x10,0x1d,0x45):return [e,typ()]
   if e in (0x13,0x1e):return [e,num()]
   if e in (0x1f,0x20):return [e,token(),typ()]
   if e==0x15:
    kind=data[pos];pos+=1;t=token();return [e,kind,t,[typ() for _ in range(num())]]
   if e==0x14:
    t=typ();rank=num();sizes=[num() for _ in range(num())];lo=[num() for _ in range(num())];return [e,t,rank,sizes,lo]
   if e==0x1b:return [e,method()]
   return e
  def method():
   nonlocal pos
   cc=data[pos];pos+=1;g=num() if cc&0x10 else 0;n=num();ret=typ();return [cc,g,ret,[typ() for _ in range(n)]]
  if onlytype:result=typ()
  elif data[0]==6:pos=1;result=['field',typ()]
  elif data[0] in (7,10):pos=1;result=[data[0],[typ() for _ in range(num())]]
  else:result=method()
  if pos!=len(data):result=[result,'remainder',data[pos:].hex()]
  return json.dumps(result,separators=(',',':'))
 for t in p.net.mdtables.TypeDef.rows:
  name=typename(t)
  for m in t.MethodList:owners[id(m.row)]=name
  for f in t.FieldList:owners[id(f.row)]=name
 def rowname(r):
  if r is None:return 'null'
  cls=type(r).__name__
  if cls=='MethodSpecRow':return rowname(r.Method.row)+':'+signature(r.Instantiation.value)
  if cls=='TypeSpecRow':return 'type:'+signature(r.Signature.value,True)
  name=str(getattr(r,'Name',getattr(r,'TypeName','')))
  if hasattr(r,'TypeNamespace'):name=typename(r)
  if hasattr(r,'Class'):name=rowname(r.Class.row)+'::'+name
  if id(r) in owners:name=owners[id(r)]+'::'+name
  if hasattr(r,'Signature'):name+=':'+signature(r.Signature.value)
  return name
 def operand(v):
  if isinstance(v,Token):
   if v.table==0x70:return {'string':str(p.net.user_strings.get(v.rid))}
   table=p.net.mdtables.tables.get(v.table)
   return rowname(table.rows[v.rid-1]) if table else str(v)
  if isinstance(v,list):return [operand(a) for a in v]
  if isinstance(v,(str,int,float)) or v is None:return v
  return str(v)
 methods={}
 for t in p.net.mdtables.TypeDef.rows:
  for entry in t.MethodList:
   m=entry.row
   if not m.Rva:continue
   b=read_method_body_from_bytes(p.get_data(m.Rva,1000000))
   methods[rowname(m)]={'instructions':[(i.opcode.name,operand(i.operand)) for i in b.instructions], 'flags':str(m.Flags),'implflags':str(m.ImplFlags),'exceptions':[(str(e.exception_type),e.try_start,e.try_end,e.handler_start,e.handler_end,operand(e.catch_type)) for e in b.exception_handlers]}
 resources={str(r.name):{'size':r.size,'sha256':sha(r.data)} for r in p.net.resources if isinstance(r.data,bytes)}
 return methods,resources
x,xr=inspect('loja001-reference/referencia/LealInfoPDV.dll');y,yr=inspect('loja001-reference/enviado/LealInfoPDV.dll')
changes=[]
for k in sorted(x.keys()&y.keys()):
 if x[k]!=y[k]:
  a=json.dumps(x[k],ensure_ascii=False,indent=2).splitlines();b=json.dumps(y[k],ensure_ascii=False,indent=2).splitlines()
  changes.append({'method':k,'diff':list(difflib.unified_diff(a,b,fromfile='d18',tofile='844',n=2))})
r={'reference_methods':len(x),'uploaded_methods':len(y),'only_reference':sorted(x.keys()-y.keys()),'only_uploaded':sorted(y.keys()-x.keys()),'changed_methods':changes,'resources_changed':[{'name':k,'reference':xr.get(k),'uploaded':yr.get(k)} for k in sorted(xr.keys()|yr.keys()) if xr.get(k)!=yr.get(k)]}
Path('global10471/managed-comparison.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
print(json.dumps({'reference_methods':len(x),'uploaded_methods':len(y),'added_removed':len(r['only_reference'])+len(r['only_uploaded']),'changed_methods':[c['method'] for c in changes],'resources_changed':r['resources_changed']},indent=2))
