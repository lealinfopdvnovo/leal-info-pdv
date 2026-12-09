import { upgradeHotmartPlan } from '../email-license/cloud/public/hotmart-plan-upgrade.mjs';
import { generateKeyPairSync } from 'node:crypto';
import { receive, signLicense, signLicensePayload } from '../hotmart-automation/fulfillment.mjs';
import { firestoreStoreClass } from '../hotmart-automation/firestore-store-core.mjs';

// Disposable Firestore-shaped adapter. No production host, project or credentials.
export function memoryDb() {
  let records = new Map([['system/clientCounter', { lastIssued: 989 }]]);
  let tail = Promise.resolve();
  const snapshot = (path, source) => ({
    id: path.split('/').at(-1), exists: source.has(path), data: () => structuredClone(source.get(path))
  });
  const doc = path => ({ path, id: path.split('/').at(-1),
    collection: name => ({ doc: id => doc(path + '/' + name + '/' + id) }) });
  return {
    doc,
    collection: path => ({ orderBy: () => ({ limit: () => ({ collection: path }) }) }),
    read: path => snapshot(path, records).data(),
    runTransaction(action) {
      const operation = tail.then(async () => {
        const next = new Map(records);
        const raw = {
          async get(ref) {
            if (ref.path) return snapshot(ref.path, records);
            const matches = [...records.keys()].filter(p =>
              p.startsWith(ref.collection + '/') && p.split('/').length === 2);
            matches.sort((a, b) => records.get(b).sequence - records.get(a).sequence);
            return { docs: matches.slice(0, 1).map(p => snapshot(p, records)) };
          },
          set(ref, value, options) {
            next.set(ref.path, structuredClone(options?.merge ? { ...next.get(ref.path), ...value } : value));
          },
          create(ref, value) {
            if (next.has(ref.path)) throw new Error('already_exists');
            this.set(ref, value);
          },
          delete(ref) { next.delete(ref.path); },
          update(ref, value) {
            if (!next.has(ref.path)) throw new Error('not_found');
            this.set(ref, value, { merge: true });
          }
        };
        const result = await action(raw);
        records = next;
        return result;
      });
      tail = operation.catch(() => {});
      return operation;
    }
  };
}

export const syncStore = db => ({
  transaction: action => db.runTransaction(raw => action({
    get: async path => (await raw.get(db.doc(path))).data(),
    set: (path, fields, merge) => raw.set(db.doc(path), fields, { merge }),
    delete: path => raw.delete(db.doc(path))
  }))
});

export function fixture() {
  const db = memoryDb();
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicPem = keys.publicKey.export({ type: 'spki', format: 'pem' });
  const Store = firestoreStoreClass({ serverTimestamp: Date.now });
  const fulfillment = new Store(db);
  const config = {
    hottok: 'synthetic-phase2a-only', productId: '9876', offerCode: 'fixture',
    priceCents: 19990, plan: 'standard', computerLimit: 2, sellerContact: 'QA'
  };
  async function purchase(transaction, email) {
    const input = { version: '2.0.0', event: 'PURCHASE_APPROVED', data: {
      product: { id: config.productId }, buyer: { email }, purchase: {
        transaction, status: 'APPROVED', offer: { code: config.offerCode },
        price: { value: 199.90, currency_value: 'BRL' }, payment: { type: 'PIX' }
      }
    }};
    const result = await receive(input, config.hottok, config, fulfillment,
      (order, identity, allocation) => signLicense(order, identity, allocation, keys.privateKey, publicPem, config));
    return { ...result, order: db.read('hotmartOrders/' + result.id) };
  }
  const store = syncStore(db);
  const upgrade = code => upgradeHotmartPlan({
    code, plan: 'plus', transaction: store.transaction, timestamp: Date.now,
    sign: payload => signLicensePayload(payload, keys.privateKey, publicPem)
  });
  return { db, store, publicKey: publicPem, purchase, upgrade };
}
