using System.IO.Compression;
using System.Text;

namespace LealInfo.PetQa;

public static class PetZipStage
{
    private const int MaxLabelBytes = 4096;
    public const string LabelFile = "identidade.txt";

    // The initial QA package is a harmless identity label. The executable and database
    // stay outside of the staging directory, even when a package has a valid signature.
    public static async Task PrepareAsync(Stream zip, PetManifest manifest, string destination,
        CancellationToken cancellationToken = default)
    {
        await PetVerifier.VerifyPackageAsync(zip, manifest, cancellationToken);
        using var archive = new ZipArchive(zip, ZipArchiveMode.Read, leaveOpen:true);
        if (archive.Entries.Count != 1 || archive.Entries[0].FullName != LabelFile ||
            archive.Entries[0].Length is < 1 or > MaxLabelBytes)
            throw new InvalidDataException("invalid_qa_zip_contents");

        await using var entry = archive.Entries[0].Open();
        var bytes = new byte[MaxLabelBytes + 1];
        int count = 0;
        while (count < bytes.Length)
        {
            int read = await entry.ReadAsync(bytes.AsMemory(count), cancellationToken);
            if (read == 0) break;
            count += read;
        }
        if (count == 0 || count > MaxLabelBytes)
            throw new InvalidDataException("invalid_qa_label_size");
        _ = new UTF8Encoding(false, true).GetString(bytes,0,count);
        Directory.CreateDirectory(destination);
        await using var output = new FileStream(Path.Combine(destination, LabelFile), FileMode.CreateNew,
            FileAccess.Write, FileShare.None, 4096, FileOptions.Asynchronous | FileOptions.WriteThrough);
        await output.WriteAsync(bytes.AsMemory(0,count), cancellationToken);
        output.Flush(flushToDisk:true);
    }
}
