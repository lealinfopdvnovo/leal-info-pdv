using System.Text.Json;
using System.Text.RegularExpressions;

namespace LealInfo.PetQa;

// One pointer on the same volume. The validated version directory is immutable.
public sealed class AtomicPetSlot(string root)
{
    private sealed record Journal(string Active, string? Previous, string Phase);
    private string Pointer => Path.Combine(root, "active.json");
    private string Versions => Path.Combine(root, "versions");

    public void Stage(PetManifest manifest, string preparedDirectory)
    {
        if (!Regex.IsMatch(manifest.Sha256, "\\A[a-f0-9]{64}\\z"))
            throw new InvalidDataException("invalid_pet_hash");
        Directory.CreateDirectory(Versions);
        WithLock(() =>
        {
            var journal = Read();
            if (journal is { Phase: not "confirmed" })
                throw new InvalidOperationException("pet_recovery_pending");
            string destination = Path.Combine(Versions, manifest.Sha256);
            if (!Directory.Exists(destination)) Directory.Move(preparedDirectory, destination);
            if (journal?.Active != manifest.Sha256)
                Write(new Journal(manifest.Sha256, journal?.Active, "prepared"));
            return true;
        });
    }

    // Run before loading the extension. An interrupted first start is rolled back here.
    public string? BeginBoot() => WithLock(() =>
    {
        var journal = Read();
        if (journal is null) return null;
        if (journal.Phase == "booting")
        {
            if (journal.Previous is null)
            {
                File.Delete(Pointer);
                return null;
            }
            journal = new Journal(journal.Previous, null, "confirmed");
            Write(journal);
        }
        string directory = Path.Combine(Versions, journal.Active);
        if (!Directory.Exists(directory)) throw new InvalidDataException("pet_version_missing");
        if (journal.Phase == "prepared") Write(journal with { Phase = "booting" });
        return directory;
    });

    public void ConfirmBootIfPending(string hash) => WithLock(() =>
    {
        var journal = Read();
        if (journal is { Phase: "confirmed" } && journal.Active == hash) return true;
        if (journal is not { Phase: "booting" } || journal.Active != hash)
            throw new InvalidOperationException("unexpected_pet_boot_confirmation");
        Write(journal with { Phase = "confirmed" });
        return true;
    });

    private T WithLock<T>(Func<T> action)
    {
        Directory.CreateDirectory(root);
        using var gate = new FileStream(Path.Combine(root, "install.lock"),
            FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
        return action();
    }

    private Journal? Read()
    {
        if (!File.Exists(Pointer)) return null;
        var journal = JsonSerializer.Deserialize<Journal>(File.ReadAllBytes(Pointer));
        if (journal is null || !ValidHash(journal.Active) ||
            (journal.Previous is not null && !ValidHash(journal.Previous)) ||
            journal.Phase is not ("prepared" or "booting" or "confirmed"))
            throw new InvalidDataException("invalid_pet_journal");
        return journal;
    }

    private static bool ValidHash(string hash) => Regex.IsMatch(hash, "\\A[a-f0-9]{64}\\z");

    private void Write(Journal journal)
    {
        string temp = Pointer + ".staged";
        using (var stream = new FileStream(temp, FileMode.Create, FileAccess.Write,
            FileShare.None, 4096, FileOptions.WriteThrough))
        {
            JsonSerializer.Serialize(stream, journal);
            stream.Flush(flushToDisk: true);
        }
        if (File.Exists(Pointer)) File.Replace(temp, Pointer, null);
        else File.Move(temp, Pointer);
    }
}
