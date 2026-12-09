// Fictitious metadata for the existing PDV selection/notification code.
// QA builds disable applying the simulated packages.
export function qaFeed(path, { globalAvailable = false, petCode = null } = {}) {
  const client = /^\/feeds\/clients\/(\d{3,9})\/pet\/version\.json$/.exec(path)?.[1];
  const pet = client != null && client === petCode;
  if (!pet && !(globalAvailable && path === '/feeds/version.json')) return null;

  return {
    SchemaVersion: 2,
    Component: pet ? 'PET' : 'GLOBAL',
    Version: pet ? '1.1' : '10.490',
    PetApiVersion: 1,
    Sha256: 'ab'.repeat(32),
    PackageUrl: 'https://github.com/lealinfopdvnovo/leal-info-pdv-updates/releases/download/' +
      (pet ? 'client-' + client + '-pet-v1.1/fixture.zip' : 'v10.490/fixture.zip'),
    ...(pet ? { TargetClientCode: client, MinGlobalVersion: '10.469', MaxGlobalVersionExclusive: '10.491' } : {})
  };
}
