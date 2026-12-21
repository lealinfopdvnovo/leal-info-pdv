using System;
using System.Runtime.CompilerServices;
using System.Windows.Forms;
namespace LealInfoPDV.Generation474;
// The 474 native login attaches this only after validating its own session;
// a legacy licence never attaches. No persistent token or global service.
internal static class MissingDemandToolbar474
{
    sealed class Session { internal readonly HttpMissingDemand474 Service; internal Session(Func<string?> token){Service=new(token);} }
    static readonly ConditionalWeakTable<Form,Session> Sessions=new();
    internal static void Attach(Form host,Func<string?> verified474Token)
    {
        Detach(host);
        if(verified474Token()==null)throw new InvalidOperationException("Sessão 474 ausente");
        Session? current=null;
        current=new Session(()=>Sessions.TryGetValue(host,out var s)&&ReferenceEquals(s,current)?verified474Token():null);
        Sessions.Add(host,current);
        host.FormClosed+=(_,_)=>Detach(host);
    }
    internal static void Detach(Form host)=>Sessions.Remove(host);
    internal static void Open(Form host)
    {
        if(!Sessions.TryGetValue(host,out var s)){
            MessageBox.Show(host,"A Lista de Falta exige uma sessão autenticada do 474.","Lista de Falta",MessageBoxButtons.OK,MessageBoxIcon.Information);return;
        }
        using var form=new MissingDemandForm474(s.Service);form.ShowDialog(host);
    }
}
