using System;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace LealInfoPDV.Generation474;
internal sealed record CloseReceipt474(string TerminalId,string ClosureId,string BusinessDay,long TotalSoldCents,string Signature);
internal static class CloseReceiptSigner474
{
    // Called only with the verified 474 scope, its isolated database and the
    // already enrolled terminal's non-exportable key. Never generate a
    // replacement key here; never send user-entered totals.
    internal static CloseReceipt474 SignCommitted(SqliteConnection db,string company,string activation,string user,string terminalId,string closureId,ECDsa key)
    {
        foreach(var id in new[]{company,activation,user,terminalId,closureId})
            if(id==null||!Regex.IsMatch(id,"^[A-Za-z0-9_-]{16,128}$"))throw new InvalidOperationException("Identidade 474 inválida");
        if(key.KeySize!=256)throw new InvalidOperationException("Chave 474 incompatível");
        using var sql=db.CreateCommand();
        sql.CommandText="SELECT business_day,total_cents FROM close_outbox_474 WHERE company=$company AND activation=$activation AND closure_id=$id";
        sql.Parameters.AddWithValue("$company",company);sql.Parameters.AddWithValue("$activation",activation);sql.Parameters.AddWithValue("$id",closureId);
        using var row=sql.ExecuteReader();
        if(!row.Read())throw new InvalidOperationException("Fechamento não confirmado");
        var day=row.GetString(0);var cents=row.GetInt64(1);
        if(!DateOnly.TryParseExact(day,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out _)||cents<0||cents>9007199254740991L)throw new InvalidOperationException("Registro 474 inválido");
        var message=Encoding.ASCII.GetBytes(string.Join("\n","474:committed-close:v1",company,activation,user,terminalId,closureId,day,cents.ToString(CultureInfo.InvariantCulture)));
        var signature=key.SignData(message,HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        return new(terminalId,closureId,day,cents,Convert.ToBase64String(signature));
    }
}
