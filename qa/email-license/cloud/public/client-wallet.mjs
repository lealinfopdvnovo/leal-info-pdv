// Removing a row from the wallet never revokes or deletes a licence.
export function walletClients(clients, excluded = false) {
  return clients.filter(client => (client.walletArchived === true) === excluded);
}
export async function setWalletArchived(db, code, archived, api) {
  if (!/^[0-9]{3,9}$/.test(code) || typeof archived !== 'boolean') throw new Error('Cadastro de cliente inválido.');
  const ref = api.doc(db, 'clients', code);
  await api.runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Cliente não encontrado. Atualize a carteira.');
    if ((snap.data().walletArchived === true) === archived) return;
    tx.update(ref, {
      walletArchived: archived,
      [archived ? 'walletArchivedAt' : 'walletRestoredAt']: api.serverTimestamp()
    });
  });
}
