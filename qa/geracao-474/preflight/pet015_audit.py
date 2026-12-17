"""Read-only forensic check of the exact 015 PET 1.1 artifact. Not an installer.
No network, extraction, license access, or production credentials.
"""
import hashlib
import io
import json
import stat
import zipfile
from pathlib import Path

ZIP_SHA = '666c14a9de04e332169a1b02f72fe8cab04fe3616f7fee80ed59e5dc33c00d4c'
DLL_SHA = '1f17190e271009afee6935d8df41e1ebdd03f816336291f56b09005b2ecf3ca8'
PET = 'Extensions/PET/'
EXPECTED = {PET+'manifest.json', PET+'Pet.dll'}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def reject_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('duplicate manifest field')
        result[key] = value
    return result

def inspect(data):
    if not isinstance(data, bytes) or len(data) > 2_000_000:
        raise ValueError('archive size')
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        infos = z.infolist()
        if len(infos) != 2 or {i.filename for i in infos} != EXPECTED:
            raise ValueError('unexpected archive contents')
        for i in infos:
            mode = stat.S_IFMT(i.external_attr >> 16)
            if i.flag_bits & 1 or mode not in (0, stat.S_IFREG) or i.file_size > 2_000_000:
                raise ValueError('unsupported entry')
        raw = z.read(PET+'manifest.json')
        if len(raw) > 4096:
            raise ValueError('manifest size')
        m = json.loads(raw.decode('utf-8'), object_pairs_hook=reject_duplicates)
        dll = z.read(PET+'Pet.dll')
    if not isinstance(m, dict) or set(m) != {'Identity','TargetClientCode','Version','ApiVersion','Assembly','Sha256','MinGlobalVersion','MaxGlobalVersionExclusive'}:
        raise ValueError('manifest schema')
    if (m['Identity'],m['TargetClientCode'],m['Version'],m['ApiVersion'],m['Assembly'],m['MinGlobalVersion'],m['MaxGlobalVersionExclusive']) != ('015','015','1.1',1,'Pet.dll','10.474','10.475') or type(m['ApiVersion']) is not int:
        raise ValueError('manifest identity/version/contract')
    if sha(dll) != m['Sha256'] or sha(dll) != DLL_SHA or sha(data) != ZIP_SHA:
        raise ValueError('artifact integrity')
    return {'client':'015','pet':'1.1','core_range':'[10.474,10.475)','archive_sha256':sha(data),'dll_sha256':sha(dll),'entries':sorted(EXPECTED),'migration_ready':False,'reason':'legacy notifier/desktop sync and APK routing not transitioned; no live migration proof'}

if __name__ == '__main__':
    import sys
    path = Path(sys.argv[1])
    if path.stat().st_size > 2_000_000:
        raise ValueError('archive size')
    print(json.dumps(inspect(path.read_bytes()), indent=2))
