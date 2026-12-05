import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint,newSerial,normalizeEmail,normalizeSerial} from '../cloud/public/activation-model.mjs';
test('normalization and cross-language fingerprint', async()=>{
 assert.equal(normalizeEmail(' QA@EXAMPLE.COM '),'qa@example.com');
 assert.equal(normalizeSerial('leal-00112233-44556677-8899aabb-ccddeeff'),'LEAL-00112233-44556677-8899AABB-CCDDEEFF');
 assert.equal(await fingerprint('qa@example.com','LEAL-00112233-44556677-8899AABB-CCDDEEFF'),'ed2389380d22743deb6ad25a1e4d331851f5b7e719a50220c2946c089718ba73');
});
test('random serials contain 128 bits and do not repeat',()=>{
 const keys=new Set(Array.from({length:1000},()=>newSerial()));
 assert.equal(keys.size,1000);for(const key of keys)assert.equal(normalizeSerial(key),key);
});
test('reject malformed inputs',()=>{
 for(const email of ['','qa','a@b','a b@example.com'])assert.throws(()=>normalizeEmail(email));
 assert.throws(()=>normalizeSerial('HP123456'));assert.throws(()=>normalizeSerial('LI-1234-5678-ABCD-EF90'));
});
