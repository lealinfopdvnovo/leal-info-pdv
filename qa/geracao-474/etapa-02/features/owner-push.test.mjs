import test from 'node:test';import assert from 'node:assert/strict';
import {makeOwnerPush} from './owner-push.mjs';
const base={generation:'474',active:true,company:'fictional-company-A',activation:'fictional-licence-A',user:'fictional-owner-AAAA',ownerUser:'fictional-owner-AAAA',plan:'plus',device:'apk',role:'owner'};
const token='T'.repeat(64),closure='fictional-closure-01';
function setup(status=200){let registered=false,claimed=false,calls=0;const push=makeOwnerPush({
 auth:async t=>t==='owner'?base:t==='desktop'?{...base,device:'desktop'}:t==='operator'?{...base,role:'operator'}:t==='standard'?{...base,plan:'standard'}:null,
 registry:{async register(s,c,t){assert.equal(t,token);registered=true;},async claim(s,id){assert.equal(id,closure);if(!registered||claimed)return null;claimed=true;return {token};}},
 binding:{async fetch(url,options){calls++;assert.equal(url,'https://fcm.googleapis.com/v1/projects/leal-info-pdv-474/messages:send');assert.equal(options.redirect,'error');const m=JSON.parse(options.body).message;assert.equal(m.token,token);assert.deepEqual(m.data,{generation:'474',event:'owner_close',closureId:closure});assert.equal(m.notification,undefined);return Response.json({name:'projects/leal-info-pdv-474/messages/123'},{status});}}
 });return {push,calls:()=>calls};}
test('owner registration only; committed closure dispatch exact project no balance in push',async()=>{const {push,calls}=setup();for(const c of ['operator','standard','desktop','other'])await assert.rejects(push.register(c,token));assert.deepEqual(await push.afterClose('desktop',closure),{push:'not_sent'});await push.register('owner',token);assert.deepEqual(await push.afterClose('desktop',closure),{push:'accepted_by_fcm'});assert.deepEqual(await push.afterClose('desktop',closure),{push:'not_sent'});assert.equal(calls(),1);});
test('provider rejects once: no resend, alert remains pending outside sender',async()=>{const {push,calls}=setup(403);await push.register('owner',token);assert.deepEqual(await push.afterClose('desktop',closure),{push:'rejected_by_fcm'});assert.deepEqual(await push.afterClose('desktop',closure),{push:'not_sent'});assert.equal(calls(),1);});
