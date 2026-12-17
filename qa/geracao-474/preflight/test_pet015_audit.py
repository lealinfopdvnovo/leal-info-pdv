import io
import json
import stat
import unittest
import zipfile
from unittest.mock import patch
import pet015_audit as a

DLL=b'synthetic fixture, not an executable'
M=dict(Identity='015',TargetClientCode='015',Version='1.1',ApiVersion=1,Assembly='Pet.dll',Sha256=a.sha(DLL),MinGlobalVersion='10.474',MaxGlobalVersionExclusive='10.475')

def archive(manifest=None, dll=DLL, extra=None, raw=None, link=False):
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w') as z:
        z.writestr(a.PET+'manifest.json',json.dumps(M if manifest is None else manifest) if raw is None else raw)
        f=zipfile.ZipInfo(a.PET+'Pet.dll')
        if link:
            f.create_system=3
            f.external_attr=(stat.S_IFLNK|0o777)<<16
        z.writestr(f,dll)
        if extra is not None:
            z.writestr(extra,b'not allowed')
    return out.getvalue()

class AuditTests(unittest.TestCase):
    def fixture(self, data):
        # These hashes are ONLY for a synthetic unit test, never for production.
        with patch.object(a,'ZIP_SHA',a.sha(data)),patch.object(a,'DLL_SHA',a.sha(DLL)):
            return a.inspect(data)
    def test_valid_synthetic_still_not_migrated(self):
        self.assertFalse(self.fixture(archive())['migration_ready'])
    def test_wrong_client(self):
        for field in ('Identity','TargetClientCode'):
            for code in ('014','016','017'):
                with self.subTest(field=field,code=code),self.assertRaises(ValueError):
                    self.fixture(archive({**M,field:code}))
    def test_wrong_version(self):
        for field,val in [('Version','1.0'),('Version','1.2'),('MinGlobalVersion','10.470'),('MaxGlobalVersionExclusive','10.476'),('ApiVersion',True),('Assembly','../LealInfoPDV.dll')]:
            with self.subTest(field=field,val=val),self.assertRaises(ValueError):
                self.fixture(archive({**M,field:val}))
    def test_extras(self):
        for name in ('LealInfoPDV.dll','../LealInfoPDV.dll','Extensions/PET/../core.dll','Assets/abertura.mp4','network.license','LealInfoSync.exe','agent.ini','Extensions/PET/pet.dll'):
            with self.subTest(name=name),self.assertRaises(ValueError):
                self.fixture(archive(extra=name))
    def test_symlink(self):
        with self.assertRaises(ValueError):self.fixture(archive(link=True))
    def test_duplicate_field(self):
        with self.assertRaises(ValueError):self.fixture(archive(raw=json.dumps(M)[:-1]+',"Identity":"016"}'))
    def test_tampered_dll(self):
        with self.assertRaises(ValueError):self.fixture(archive(dll=b'changed'))
    def test_forged_manifest_hash(self):
        with self.assertRaises(ValueError):self.fixture(archive({**M,'Sha256':a.sha(b'changed')},dll=b'changed'))
    def test_unrecognized_archive(self):
        with self.assertRaises(ValueError):a.inspect(archive())
    def test_large(self):
        with self.assertRaises(ValueError):a.inspect(b'x'*2_000_001)

if __name__=='__main__':unittest.main()
