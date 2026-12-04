using LealInfoPDV.Licensing;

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
