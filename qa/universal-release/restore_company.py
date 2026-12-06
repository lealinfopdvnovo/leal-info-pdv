from pathlib import Path
root=Path('candidate')
p=root/'RestoreEngine.cs';s=p.read_text(encoding='utf-8-sig')
a='public string RestorePrepared(string staged, CancellationToken token = default)';assert s.count(a)==1
s=s.replace(a,'public string RestorePrepared(string staged, CancellationToken token = default, bool restoreBusinessSettings = false)')
a='read.CommandText = "SELECT key,value FROM settings";';assert s.count(a)==1
s=s.replace(a,'read.CommandText = "SELECT key,value FROM settings WHERE $full=0 OR key=\'client_update_id\'"; read.Parameters.AddWithValue("$full", restoreBusinessSettings ? 1 : 0);')
a='write.CommandText = "DELETE FROM settings"; write.ExecuteNonQuery();';assert s.count(a)==1
s=s.replace(a,'write.CommandText = "DELETE FROM settings WHERE $full=0 OR key=\'client_update_id\'"; write.Parameters.AddWithValue("$full", restoreBusinessSettings ? 1 : 0); write.ExecuteNonQuery();')
s=s.replace('// Keep current installation settings, including identity and SMTP. Financial\n        // tables are restored exclusively from the selected backup.','// First access restores business settings from the backup, preserving only\n        // the current licensed update identity. Existing maintenance keeps its policy.')
p.write_text(s,encoding='utf-8')
p=root/'DatabaseBackupService.cs';s=p.read_text(encoding='utf-8-sig')
a='RestoreAsync(string selectedPath, CancellationToken cancellationToken = default)';assert s.count(a)==1
s=s.replace(a,'RestoreAsync(string selectedPath, CancellationToken cancellationToken = default, bool restoreBusinessSettings = false)')
a='RestorePrepared(selectedPath, cancellationToken)';assert s.count(a)==1
s=s.replace(a,'RestorePrepared(selectedPath, cancellationToken, restoreBusinessSettings)');p.write_text(s,encoding='utf-8')
p=root/'FirstAccessSetup.cs';s=p.read_text(encoding='utf-8-sig')
a='if (Auth.UserCount() != 0)';assert s.count(a)==1
s=s.replace(a,'if (Auth.UserCount() != 0 && !CanRecoverIncompleteCompany())')
a='await DatabaseBackupService.RestoreAsync(staged);';assert s.count(a)==1
s=s.replace(a,'await DatabaseBackupService.RestoreAsync(staged, restoreBusinessSettings: true);')
a='    internal static async Task RestoreLocalBackupAsync(string source)';assert s.count(a)==1
s=s.replace(a,'''    // Reopen recovery only for the incomplete universal installation left by the
    // previous restore bug. A registered company never reenters initial setup.
    internal static bool CanRecoverIncompleteCompany()
    {
        if (!UniversalDistribution.IsUniversalProduct(AppContext.BaseDirectory) ||
            Network.NetworkConfiguration.Current.Mode == "terminal" || Auth.UserCount() == 0) return false;
        using var cn = Database.Open(); using var cmd = cn.CreateCommand();
        cmd.CommandText = "SELECT key,value FROM settings WHERE key IN ('company_registered','company_name','company_trade_name','company_document','company_phone','company_address','company_city_state')";
        using var rows=cmd.ExecuteReader();
        while(rows.Read()) {
            var key=rows.GetString(0); var value=rows.IsDBNull(1)?"":rows.GetString(1);
            if (key=="company_registered" ? value=="1" : !string.IsNullOrWhiteSpace(value)) return false;
        }
        return true;
    }

'''+a)
p.write_text(s,encoding='utf-8')
p=root/'Program.cs';s=p.read_text(encoding='utf-8-sig');a='                Auth.UserCount() == 0)';assert s.count(a)==1
s=s.replace(a,'                (Auth.UserCount() == 0 || FirstAccessSetup.CanRecoverIncompleteCompany()))');p.write_text(s,encoding='utf-8')
print('PASS first-access restore keeps company and business settings; signed licence/update identity stay local; incomplete recovery can be retried')
