import test from 'node:test';
import assert from 'node:assert/strict';
import {probe} from './iam-probe.mjs';
const token='fixture-token-not-real';
const allow='datastore.entities.get';
function setup(perms=[allow],status=404){
 const trace=[];
 const fetchImpl=async(url,opts)=>{trace.push([url,opts.method,opts.body]);assert.equal(opts.headers.authorization,'Bearer '+token);assert.equal(opts.redirect,'error');if(trace.length===1)return Response.json({permissions:perms});return new Response(null,{status});};
 return {trace,run:()=>probe({accessToken:token,fetchImpl})};
}
test('only IAM query and GET to exact isolated project, no data mutation',async()=>{const x=setup(),r=await x.run();assert.equal(r.readProbe,404);assert.equal(r.mutationPerformed,false);assert.equal(x.trace.length,2);assert.equal(x.trace[0][1],'POST');assert.match(x.trace[0][0],/^https:\/\/cloudresourcemanager.googleapis.com\/v1\/projects\/leal-info-pdv-474:testIamPermissions$/);assert.equal(x.trace[1][1],'GET');assert.match(x.trace[1][0],/projects\/leal-info-pdv-474\/databases\/\(default\)/);});
for(const p of ['datastore.entities.list','datastore.entities.create','datastore.entities.update','datastore.entities.delete','resourcemanager.projects.setIamPolicy'])test('refuse excess permission '+p,async()=>{const x=setup([allow,p]);await assert.rejects(x.run());assert.equal(x.trace.length,1)});
test('no get permission fails closed',async()=>{const x=setup([]);await assert.rejects(x.run());assert.equal(x.trace.length,1)});
test('unexpected existing document or access forbidden fails',async()=>{for(const status of [200,403,500])await assert.rejects(setup([allow],status).run())});
