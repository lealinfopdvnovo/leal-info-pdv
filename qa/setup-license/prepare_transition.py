from pathlib import Path
import shutil

root=Path('candidate')
here=Path(__file__).parent
p=root/'Database.cs'
s=p.read_text(encoding='utf-8-sig')
start=s.index('    public static string DeviceSerial()')
end=s.index('    public static void Backup()',start)
assert 'MachineGuid' in s[start:end] or 'StableDeviceIdentity.CurrentSerial()' in s[start:end]
s=s[:start]+'''    public static string DeviceSerial() => Licensing.LocalLicensedIdentity.CurrentSerial(Path.Combine(AppFolder, "network.license"));

'''+s[end:]
p.write_text(s,encoding='utf-8')
for name in ['StableDeviceIdentity','LocalLicensedIdentity']:
 shutil.copyfile(here/(name+'.cs.source'),root/'Licensing'/(name+'.cs'))
print('Compatibilidade aplicada somente ao candidato; licença preservada e assinatura obrigatória.')
