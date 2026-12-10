import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Miniflare, Response as MockResponse } from 'miniflare';

test('workerd downloads a private asset with API headers and follows only allowed redirects without credentials', async () => {
  const bundle=await build({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
    import {githubAssets} from './github-assets.mjs';
    import {safeDiagnostic} from './qa-diagnostics.mjs';
    const assets=githubAssets({repository:'lealinfopdvnovo/leal-info-pdv-pets',token:'fixture-token',
      expiresAt:'2027-01-01T00:00:00Z',clock:()=>Date.UTC(2026,11,1)});
    export default {async fetch(request) {
      try {return await assets.open(new URL(request.url).pathname.slice(1),{size:3});}
      catch(error) {return Response.json(safeDiagnostic(error),{status:503});}
    }};`},write:false,bundle:true,format:'esm'});
  const hits=[];
  let assertion;
  const mf=new Miniflare({modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-12-07',
    compatibilityFlags:['nodejs_compat'],outboundService:async request=>{
      try {
        const url=new URL(request.url);
        if(url.hostname==='api.github.com'){
          const id=url.pathname.split('/').at(-1);
          assert.equal(url.pathname,'/repos/lealinfopdvnovo/leal-info-pdv-pets/releases/assets/'+id);
          assert.equal(request.headers.get('user-agent'),'leal-pdv-pet-qa-007');
          assert.equal(request.headers.get('authorization'),'Bearer fixture-token');
          assert.equal(request.headers.get('accept'),'application/octet-stream');
          assert.equal(request.headers.get('x-github-api-version'),'2022-11-28');
          hits.push('asset:'+id);
          if(id==='101') return new MockResponse('zip');
          if(id==='403') return new MockResponse('unavailable',{status:403});
          const location=id==='302'?'https://objects.githubusercontent.com/blob?proof=fixture':
            id==='404'?'https://release-assets.githubusercontent.com/missing?proof=fixture':
            'https://elsewhere.invalid/';
          return new MockResponse(null,{status:302,headers:{location}});
        }
        assert.ok(['objects.githubusercontent.com','release-assets.githubusercontent.com'].includes(url.hostname));
        assert.equal(request.headers.get('authorization'),null);
        assert.equal(request.headers.get('x-github-api-version'),null);
        hits.push('redirect:'+url.pathname);
        if(url.pathname==='/missing') return new MockResponse(null,{status:404});
        return new MockResponse('zip');
      } catch(err) {
        assertion=err;
        return new MockResponse(null,{status:500});
      }
    }});
  try {
    const call = id=>mf.dispatchFetch('https://qa.invalid/'+id);
    assert.equal(await (await call('101')).text(),'zip');
    assert.equal(await (await call('302')).text(),'zip');
    assert.deepEqual(await (await call('403')).json(),
      {stage:'github_asset',code:'github_asset_failed',upstreamStatus:403});
    assert.deepEqual(await (await call('404')).json(),
      {stage:'github_redirect',code:'github_redirect_failed',upstreamStatus:404});
    assert.deepEqual(await (await call('405')).json(),
      {stage:'github_redirect',code:'github_redirect_invalid',upstreamStatus:302});
    assert.deepEqual(hits,['asset:101','asset:302','redirect:/blob','asset:403','asset:404','redirect:/missing','asset:405']);
    if(assertion) throw assertion;
  } finally {await mf.dispose();}
});
