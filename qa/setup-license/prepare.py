from pathlib import Path
import shutil

root = Path('candidate')
here = Path(__file__).parent
p = root / 'Database.cs'
s = p.read_text(encoding='utf-8-sig')
start = s.index('    public static string DeviceSerial()')
end = s.index('    public static void Backup()', start)
assert 'MachineGuid' in s[start:end]
s = s[:start] + '''    public static string DeviceSerial() => Licensing.StableDeviceIdentity.CurrentSerial();

''' + s[end:]
p.write_text(s, encoding='utf-8')
shutil.copyfile(here/'StableDeviceIdentity.cs.source',root/'Licensing/StableDeviceIdentity.cs')
p = root/'Licensing/ActivationForm.cs'
s=p.read_text(encoding='utf-8-sig')
s=s.replace('Envie o serial deste computador ao vendedor.\\nCole a chave recebida ou importe o arquivo de licença.',
    'Serial do hardware: mantenha sua licença vitalícia para reinstalar neste PC.\\nCole a chave recebida ou importe manualmente o arquivo de licença.')
p.write_text(s,encoding='utf-8')
p=root/'Network/NetworkLicense.cs'
s=p.read_text(encoding='utf-8-sig')
marker='        if (terms.ServerSerial != serial || terms.Plan'
assert marker in s
s=s.replace(marker,'''        if (terms.ServerSerial != serial)
            throw new InvalidDataException("Esta licença não é válida para este servidor: foi emitida para outro serial. Licenças antigas vinculadas ao Windows precisam ser reemitidas uma vez para o serial de hardware mostrado acima, preservando o plano, cliente e modalidade vitalícia. Não edite o arquivo assinado.");
        if (terms.Plan''',1)
p.write_text(s,encoding='utf-8')
print('Setup isolado: serial de hardware e ativação manual; assinaturas e validade preservadas.')
