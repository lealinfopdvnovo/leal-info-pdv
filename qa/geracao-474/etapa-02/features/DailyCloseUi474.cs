using System;
using System.Globalization;
using System.Runtime.CompilerServices;
using System.Windows.Forms;
using Microsoft.Data.Sqlite;
namespace LealInfoPDV.Generation474;
internal static class DailyCloseUi474
{
    internal sealed record VerifiedScope(string Company,string Activation,string Plan);
    sealed record Session(Func<VerifiedScope?> Current,Func<SqliteConnection> OpenCandidateDatabase,Func<VerifiedScope,DailyCloseRecord474,System.Threading.Tasks.Task<string>>? SendCommitted);
    static readonly ConditionalWeakTable<Form,Session> Sessions=new();
    // Native 474 only; factory must open the already isolated company's own local database.
    internal static void Attach(Form host,Func<VerifiedScope?> current,Func<SqliteConnection> openCandidateDatabase,Func<VerifiedScope,DailyCloseRecord474,System.Threading.Tasks.Task<string>>? sendCommitted=null){
        Detach(host);if(current() is not {Plan:"plus" or "pro"})throw new InvalidOperationException("Plano 474 não habilitado.");
        Sessions.Add(host,new(current,openCandidateDatabase,sendCommitted));host.FormClosed+=(_,_)=>Detach(host);
    }
    internal static void Detach(Form host)=>Sessions.Remove(host);
    internal static async void Confirm(Form host,Form dialog){
        if(!Sessions.TryGetValue(host,out var session)||session.Current() is not {Plan:"plus" or "pro"} before){MessageBox.Show(dialog,"Encerramento assistido exige sessão 474 Plus ou Pro.");return;}
        if(MessageBox.Show(dialog,"Confirma o fechamento do caixa de hoje? O registro será salvo antes do envio ao proprietário.","Encerrar caixa",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
        try{
            if(session.Current()!=before)throw new InvalidOperationException("Sessão alterada.");
            using var db=session.OpenCandidateDatabase();if(db.State!=System.Data.ConnectionState.Open)db.Open();
            var closed=DailyClose474.Commit(db,before.Company,before.Activation,DateOnly.FromDateTime(DateTime.Today));
            string status="Alerta pendente de sincronização.";
            if(session.SendCommitted!=null){
                try{if(session.Current()!=before)throw new InvalidOperationException("Sessão alterada.");status=await session.SendCommitted(before,closed);}
                catch{status="Fechamento salvo; envio não confirmado. Nenhuma repetição automática.";}
            }
            if(!dialog.IsDisposed)MessageBox.Show(dialog,"Fechamento gravado: "+(closed.TotalSoldCents/100m).ToString("C2",CultureInfo.GetCultureInfo("pt-BR"))+"\n"+status,"Fechamento registrado",MessageBoxButtons.OK,MessageBoxIcon.Information);
        }catch(InvalidOperationException e){MessageBox.Show(dialog,e.Message,"Fechamento não confirmado",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
        catch(Exception){MessageBox.Show(dialog,"Não foi possível confirmar o fechamento. Nenhum alerta foi enviado.","Fechamento",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
    }
}
