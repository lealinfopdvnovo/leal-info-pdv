import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';

const projectId = 'demo-phase2a';
if (!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? ''))
  throw new Error('A local Firestore emulator is required.');
const env = await initializeTestEnvironment({
  projectId, firestore: { rules: await readFile(new URL('./firestore.rules', import.meta.url), 'utf8') }
});
try {
  const key = 'a'.repeat(64);
  const paths = ['clients/990', 'clients/991', 'clients/990/pet/channel',
    'petProvisioning/990', 'companySyncSessions/session'];
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await Promise.all(paths.map(path => setDoc(doc(db, path), { state: 'reserved' })));
    await setDoc(doc(db, 'activationKeys', key), { enabled: true });
    await setDoc(doc(db, 'activationKeys', 'b'.repeat(64)), { enabled: false });
  });
  const owner = env.authenticatedContext('owner', { phase2aOwner: true }).firestore();
  const customer = env.authenticatedContext('customer', { clientCode: '990' }).firestore();
  const publicClient = env.unauthenticatedContext().firestore();
  for (const path of paths) {
    await assertFails(getDoc(doc(customer, path)));
    await assertFails(setDoc(doc(customer, path), { state: 'installed' }));
    await assertFails(setDoc(doc(publicClient, path), { state: 'installed' }));
  }
  await assertSucceeds(getDocs(collection(owner, 'clients')));
  await assertSucceeds(getDoc(doc(owner, 'petProvisioning/990')));
  await assertFails(getDoc(doc(owner, 'companySyncSessions/session')));
  await assertFails(updateDoc(doc(owner, 'clients/990'), { plan: 'plus' }));
  await assertSucceeds(getDoc(doc(publicClient, 'activationKeys', key)));
  await assertFails(getDoc(doc(publicClient, 'activationKeys', 'b'.repeat(64))));
  await assertFails(getDocs(collection(publicClient, 'activationKeys')));
  console.log('PASS Firestore: private wallet, PET and sessions; no client writes; exact active activation lookup only.');
} finally {
  await env.cleanup();
}
