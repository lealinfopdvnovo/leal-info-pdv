from pathlib import Path
import sys
# Exact anchors in independently inspected production modules.
def replace(s,a,b):
 assert s.count(a)==1, 'Unexpected source anchor'
 return s.replace(a,b)
def patch_auth(s,scope):
 scope=scope.replace("import {Accounts,AuthError,emailOf} from './core.mjs';\n",'').replace('export async function licenseAccount','async function licenseAccount')
 assert 'async function licenseAccount' in scope
 s=replace(s,'// worker.mjs\n',scope+'\n// worker.mjs\n')
 s=replace(s,' const match=v2||',' const v3=/^\\/auth\\/v3\\/(start|verify|password|login|session|logout)$/.exec(path);\n const match=v3||v2||')
 s=replace(s,"(v2?'v2/':'')+match[1]","(v3?'v3/':v2?'v2/':'')+match[1]")
 s=replace(s,'this.auth=new Accounts(store,env.MAIL);','this.licenseStore=store;this.licenseMail=env.MAIL;this.auth=new Accounts(store,env.MAIL);')
 s=replace(s," if(action==='v2/pdv'){"," if(action.startsWith('v3/'))result=await licenseAccount(this.licenseStore,this.licenseMail,action.slice(3),body);\n else if(action==='v2/pdv'){")
 return s
def patch_gateway(s,scope):
 # Only append the tested two functions and exports. Keep existing code byte-for-byte.
 start=scope.index(' async function licenseFor(');end=scope.index(' async function mailbox(email){',start)
 s=replace(s,' async function mailbox(email){',scope[start:end]+' async function mailbox(email){')
 return replace(s,'return {license,hostSession','return {license,licenseFor,sendCodeFor,hostSession')
def patch_entry(s):
 a='  async license(email){return this.#gateway().license(email);}'
 b=a+'\n  async licenseFor(email,code,binding){return this.#gateway().licenseFor(email,code,binding);}\n  async sendCodeFor(email,code,id,clientCode,binding){return this.#gateway().sendCodeFor(email,code,id,clientCode,binding);}'
 return replace(s,a,b)
