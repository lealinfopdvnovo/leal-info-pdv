// Manual QA server: loopback only, synthetic orders and an in-memory datastore.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { companySync } from './sync.mjs';
import { fixture } from './fixture.mjs';
import { qaFeed } from './feeds.mjs';

const qa = fixture();
const sync = companySync(qa);
const cases = await Promise.all([
  qa.purchase('LOCAL-QA-001', 'primeira@example.invalid'),
  qa.purchase('LOCAL-QA-002', 'segunda@example.invalid')
]);
const codes = cases.map(({ order }) => order.clientCode);
if (process.env.PHASE2A_QA_FIXTURE_PATH) {
  await writeFile(process.env.PHASE2A_QA_FIXTURE_PATH, JSON.stringify({
    publicKey: qa.publicKey,
    clients: cases.map(({ order }) => ({ code: order.clientCode, email: order.email, serial: order.serial }))
  }), { mode: 0o600, flag: 'wx' });
}
const scenario = {
  globalAvailable: process.env.PHASE2A_QA_GLOBAL === '1',
  petCode: process.env.PHASE2A_QA_PET === '1' ? codes[0] : null
};

let revisionAdvance;
async function route(request) {
  if (process.env.PHASE2A_QA_UPGRADE_MARKER && existsSync(process.env.PHASE2A_QA_UPGRADE_MARKER)) {
    revisionAdvance ??= qa.upgrade(codes[0]).then(() => unlink(process.env.PHASE2A_QA_UPGRADE_MARKER));
    await revisionAdvance;
  }
  const { pathname } = new URL(request.url);
  if (pathname === '/qa/phase2a/fixture-wallet' && request.method === 'GET') {
    return Response.json(codes.map(code => {
      const { name, companyName, plan, petProvisioning } = qa.db.read('clients/' + code);
      return { code, name, companyName, plan, petProvisioning };
    }), { headers: { 'Cache-Control': 'no-store' } });
  }
  if (pathname === '/' || pathname === '/phase2a-panel.mjs') {
    const panel = pathname === '/';
    return new Response(await readFile(new URL(panel ? 'panel.html' : 'panel.mjs', import.meta.url)), {
      headers: { 'Content-Type': panel ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' }
    });
  }
  const activation = /^\/qa\/phase2a\/activationKeys\/([a-f0-9]{64})$/.exec(pathname)?.[1];
  if (activation && request.method === 'GET') {
    const record = qa.db.read('activationKeys/' + activation);
    return record?.enabled ? Response.json({ fields: {
      enabled: { booleanValue: true }, signedLicense: { stringValue: record.signedLicense }
    } }, { headers: { 'Cache-Control': 'no-store' } }) : new Response(null, { status: 404 });
  }
  if (pathname.startsWith('/feeds/') && request.method === 'GET') {
    const feed = qaFeed(pathname, scenario);
    return feed ? Response.json(feed) : new Response(null, { status: 404 });
  }
  if (pathname === '/qa/phase2a/company' && process.env.PHASE2A_QA_OFFLINE_MARKER &&
      existsSync(process.env.PHASE2A_QA_OFFLINE_MARKER)) return new Response(null, { status: 503 });
  return sync(request);
}

const server = createServer(async (incoming, outgoing) => {
  try {
    // Exact host validation plus loopback bind prevent exposing the fixture publicly.
    if (incoming.headers.host !== '127.0.0.1:' + server.address().port) {
      outgoing.writeHead(400).end();
      return;
    }
    const post = incoming.method === 'POST';
    const request = new Request('http://' + incoming.headers.host + incoming.url, {
      method: incoming.method, headers: incoming.headers,
      ...(post ? { body: Readable.toWeb(incoming), duplex: 'half' } : {})
    });
    const response = await route(request);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(503).end();
  }
});
server.listen(Number(process.env.PHASE2A_QA_PORT || 7312), '127.0.0.1', () => {
  console.log('QA loopback porta', server.address().port, 'clientes fictícios', codes.join(', '));
});
