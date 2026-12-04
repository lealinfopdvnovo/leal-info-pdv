using LealInfoPDV.Licensing;
using LealInfoPDV.Network;
using System.Security.Cryptography;
using System.Text.Json;

byte[] Firmware(byte fill)
{
    var b = new byte[8 + 27];
    BitConverter.GetBytes(27u).CopyTo(b,4);
    b[8]=1; b[9]=25;
    for(var i=16;i<32;i++) b[i]=fill;
    return b;
}
void Assert(bool ok,string label) { if(!ok)throw new Exception(label); Console.WriteLine("PASS: "+label); }
var before = StableDeviceIdentity.SerialFromFirmware(Firmware(42));
var after = StableDeviceIdentity.SerialFromFirmware(Firmware(42));
Assert(before==after,"Mesmo hardware produz o mesmo serial sem MachineGuid, disco ou nome do Windows");
Assert(before!=StableDeviceIdentity.SerialFromFirmware(Firmware(43)),"Hardware diferente não recebe a mesma identidade");
foreach(var bad in new[]{Firmware(0),Firmware(255),new byte[2]})
{
    var refused=false;
    try { StableDeviceIdentity.SerialFromFirmware(bad); } catch(InvalidDataException){refused=true;}
    Assert(refused,"Identificação ausente/inválida recusada sem gerar serial volátil");
}
Assert(StableDeviceIdentity.CurrentSerial()==StableDeviceIdentity.CurrentSerial(),"Leitura SMBIOS real em Windows estável entre chamadas");
Console.WriteLine("Sem simular formatação física: testada independência dos dados do Windows e leitura real do firmware.");
var folder=Path.Combine(Path.GetTempPath(),"leal-lifetime-"+Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(folder);
try
{
    using var seller=RSA.Create(2048);
    var terms=new LicenseTerms(before,2,"unico",null,"",1,"qa-lifetime","pro","001",true,0);
    var payload=JsonSerializer.SerializeToUtf8Bytes(terms);
    var signed=JsonSerializer.Serialize(new SignedLicense(Convert.ToBase64String(payload),Convert.ToBase64String(seller.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pss))));
    var first=new NetworkLicense(Path.Combine(folder,"first"),before,seller.ExportSubjectPublicKeyInfoPem());
    first.Activate(signed); first.CheckAccess();
    var reinstall=new NetworkLicense(Path.Combine(folder,"reinstalled"),after,seller.ExportSubjectPublicKeyInfoPem());
    reinstall.Activate(signed); reinstall.CheckAccess();
    Assert(reinstall.Terms.BillingMode=="unico" && reinstall.Terms.ExpiresUtc==null,"Mesmo arquivo vitalício importado manualmente em estado novo sem renovação");
    var cloned=new NetworkLicense(Path.Combine(folder,"other"),StableDeviceIdentity.SerialFromFirmware(Firmware(43)),seller.ExportSubjectPublicKeyInfoPem());
    var refused=false;
    try{cloned.Activate(signed);}catch(InvalidDataException){refused=true;}
    Assert(refused,"Licença continua vinculada ao computador autorizado");
    var envelope=JsonSerializer.Deserialize<SignedLicense>(signed)!;
    refused=false;
    try{reinstall.Activate(JsonSerializer.Serialize(envelope with {Signature=Convert.ToBase64String(new byte[256])}));}catch(InvalidDataException){refused=true;}
    Assert(refused,"Assinatura adulterada continua recusada");
}
finally { Directory.Delete(folder,true); }
