using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Json;

namespace LealInfo.PetQa;

public sealed record PetButtonDefinition(string Label, string Message);

public static class PetZipStage
{
    private const int MaxEntryBytes = 4096;
    public const string LabelFile = "identidade.txt";
    public const string ButtonFile = "botao.json";
    public const string VerifiedPackageFile = "verified-package.zip";

    public static async Task PrepareAsync(Stream zip, PetManifest manifest, string destination,
        CancellationToken cancellationToken = default)
    {
        var (name,bytes) = await ReadEntryAsync(zip,manifest,cancellationToken);
        if (name == ButtonFile) _ = ParseButton(bytes);
        Directory.CreateDirectory(destination);
        await using var output = new FileStream(Path.Combine(destination,name),FileMode.CreateNew,
            FileAccess.Write,FileShare.None,4096,FileOptions.Asynchronous | FileOptions.WriteThrough);
        await output.WriteAsync(bytes,cancellationToken);
        output.Flush(flushToDisk:true);
    }

    public static async Task<PetButtonDefinition?> ReadVerifiedButtonAsync(Stream zip, PetManifest manifest,
        CancellationToken cancellationToken = default)
    {
        var (name,bytes) = await ReadEntryAsync(zip,manifest,cancellationToken);
        return name == ButtonFile ? ParseButton(bytes) : null;
    }

    private static async Task<(string Name, byte[] Bytes)> ReadEntryAsync(Stream zip, PetManifest manifest,
        CancellationToken cancellationToken)
    {
        await PetVerifier.VerifyPackageAsync(zip,manifest,cancellationToken);
        using var archive = new ZipArchive(zip,ZipArchiveMode.Read,leaveOpen:true);
        if (archive.Entries.Count != 1 || archive.Entries[0].FullName is not (LabelFile or ButtonFile) ||
            archive.Entries[0].Length is < 1 or > MaxEntryBytes)
            throw new InvalidDataException("invalid_qa_zip_contents");
        var file = archive.Entries[0];
        await using var entry = file.Open();
        var bytes = new byte[MaxEntryBytes + 1];
        int count = 0;
        while (count < bytes.Length)
        {
            int read = await entry.ReadAsync(bytes.AsMemory(count),cancellationToken);
            if (read == 0) break;
            count += read;
        }
        if (count == 0 || count > MaxEntryBytes) throw new InvalidDataException("invalid_qa_entry_size");
        Array.Resize(ref bytes,count);
        _ = new UTF8Encoding(false,true).GetString(bytes);
        return (file.FullName,bytes);
    }

    private static PetButtonDefinition ParseButton(byte[] bytes)
    {
        using var json = JsonDocument.Parse(bytes);
        var root = json.RootElement;
        if (root.ValueKind != JsonValueKind.Object || root.EnumerateObject().Count() != 2 ||
            !root.TryGetProperty("label",out var label) || !root.TryGetProperty("message",out var message))
            throw new InvalidDataException("invalid_qa_button");
        return new(SafeText(label,18),SafeText(message,240));
    }

    private static string SafeText(JsonElement value,int limit)
    {
        string? raw = value.ValueKind == JsonValueKind.String ? value.GetString() : null;
        if (raw is null || raw.Length > limit ||
            raw.Any(c => char.IsControl(c) || char.GetUnicodeCategory(c) == UnicodeCategory.Format) ||
            string.IsNullOrWhiteSpace(raw))
            throw new InvalidDataException("invalid_qa_button_text");
        return raw.Trim();
    }
}
