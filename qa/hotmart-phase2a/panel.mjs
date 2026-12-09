const labels = Object.freeze({
  reserved: 'Canal PET reservado',
  pending: 'Aguardando provisionamento',
  available: 'PET disponível',
  installed: 'PET instalado'
});

export function appendPetState(row, client) {
  const cell = row.insertCell();
  cell.textContent = Object.hasOwn(labels, client.petProvisioning)
    ? labels[client.petProvisioning] : '—';
}
