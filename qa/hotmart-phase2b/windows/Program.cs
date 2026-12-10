using LealInfo.PetQa;

var directory = args.Single();
var envelope = File.ReadAllText(Path.Combine(directory,"manifest.json"));
var key = File.ReadAllText(Path.Combine(directory,"public.pem"));
var activation = new string('a',64);
var pet = PetVerifier.Verify(envelope,key,"007",activation);
if (!PetVerifier.Compatible(pet,"10.469.0.11",2) || PetVerifier.Compatible(pet,"10.471",2))
    throw new InvalidDataException("QA range verification failed");
await using var package = File.OpenRead(Path.Combine(directory,"pet-007.zip"));
await PetVerifier.VerifyPackageAsync(package,pet);
try
{
    await PetVerifier.VerifyPackageAsync(new MemoryStream(new byte[pet.Size]),pet);
    throw new Exception("Invalid QA bytes accepted");
}
catch (InvalidDataException) { }
try
{
    PetVerifier.Verify(envelope,key,"006",activation);
    throw new Exception("Wrong QA client accepted");
}
catch (InvalidDataException) { }
Console.WriteLine("QA Windows: assinatura Node → .NET, identidade, hash e compatibilidade aprovados.");

var root = Path.Combine(Path.GetTempPath(), "pet-007-probe-" + Guid.NewGuid().ToString("N"));
try
{
    Directory.CreateDirectory(root);
    var slot = new AtomicPetSlot(root);
    string StageDirectory(string name) => Directory.CreateDirectory(Path.Combine(root,name)).FullName;
    slot.Stage(pet,StageDirectory("initial"));
    if (Path.GetFileName(slot.BeginBoot()) != pet.Sha256) throw new Exception("first slot missing");
    slot.ConfirmBootIfPending(pet.Sha256);
    var replacement = pet with { Sha256 = new string('b',64) };
    slot.Stage(replacement,StageDirectory("next"));
    if (Path.GetFileName(slot.BeginBoot()) != replacement.Sha256) throw new Exception("next slot missing");
    // Simulate termination before the extension confirms the new start.
    var restarted = new AtomicPetSlot(root);
    if (Path.GetFileName(restarted.BeginBoot()) != pet.Sha256) throw new Exception("slot rollback missing");
    Console.WriteLine("QA Windows: reinício sem confirmação restaura o PET anterior.");
}
finally
{
    Directory.Delete(root,recursive:true);
}

// A signed archive cannot traverse the staging directory or replace the application.
var badRoot = Path.Combine(Path.GetTempPath(), "pet-007-zip-" + Guid.NewGuid().ToString("N"));
using var badZip = new MemoryStream();
using (var archive = new System.IO.Compression.ZipArchive(badZip,
    System.IO.Compression.ZipArchiveMode.Create, leaveOpen:true))
{
    using var writer = new StreamWriter(archive.CreateEntry("../LealInfoPDV.exe").Open());
    writer.Write("QA");
}
var badManifest = pet with { Size=badZip.Length, Sha256=Convert.ToHexString(
    System.Security.Cryptography.SHA256.HashData(badZip.ToArray())).ToLowerInvariant() };
try
{
    await PetZipStage.PrepareAsync(badZip,badManifest,badRoot);
    throw new Exception("Unsafe ZIP accepted");
}
catch (InvalidDataException) { }
if (Directory.Exists(badRoot)) throw new Exception("Untrusted ZIP created a directory");

static byte[] ButtonZip(string json)
{
    using var bytes = new MemoryStream();
    using (var archive = new System.IO.Compression.ZipArchive(bytes,System.IO.Compression.ZipArchiveMode.Create,true))
    {
        using var writer = new StreamWriter(archive.CreateEntry(PetZipStage.ButtonFile).Open());
        writer.Write(json);
    }
    return bytes.ToArray();
}
PetManifest WithZip(byte[] bytes) => pet with { Size=bytes.Length, Sha256=Convert.ToHexString(
    System.Security.Cryptography.SHA256.HashData(bytes)).ToLowerInvariant() };
var buttonZip = ButtonZip("""{"label":"TESTE PET","message":"Botão de teste do PET 007 — instalado pelo canal PET."}""");
var buttonManifest = WithZip(buttonZip);
var button = await PetZipStage.ReadVerifiedButtonAsync(new MemoryStream(buttonZip),buttonManifest);
if (button != new PetButtonDefinition("TESTE PET","Botão de teste do PET 007 — instalado pelo canal PET."))
    throw new Exception("QA button mismatch");
foreach (var payload in new[] {
    """{"label":"TESTE PET","message":"changed"}""",
    """{"label":"TESTE\\nPET","message":"QA"}""",
    """{"label":"1234567890123456789","message":"QA"}""",
    """{"label":"TESTE PET","message":"QA","command":"not allowed"}"""
})
{
    var candidate = ButtonZip(payload);
    // In the first case, the bytes are tampered with after signing. In all other cases,
    // the hash matches but the declaration itself must be rejected.
    var metadata = payload.Contains("changed",StringComparison.Ordinal) ? buttonManifest : WithZip(candidate);
    try
    {
        await PetZipStage.ReadVerifiedButtonAsync(new MemoryStream(candidate),metadata);
        throw new Exception("Unsafe QA button accepted");
    }
    catch (InvalidDataException) { }
}
Console.WriteLine("QA Windows: botão verificado; adulteração, rótulo inválido e comando recusados.");
