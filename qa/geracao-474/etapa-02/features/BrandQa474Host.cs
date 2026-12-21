using System;
using System.IO;
using System.Runtime.CompilerServices;
using System.Windows.Forms;
namespace LealInfoPDV.Generation474;
internal static class BrandQa474Host
{
    // Only the native 474 authenticator may attach a session. A display name,
    // manual code or setting from the legacy PDV is never sufficient.
    internal sealed record Scope(string Company,string Activation,string Device,string Role);
    sealed record Session(Func<Scope?> Current,Func<string?> Bearer,Func<Scope,bool> OwnsDatabase);
    static readonly ConditionalWeakTable<Form,Session> Sessions=new();
    internal static void Attach(Form host,Func<Scope?> current,Func<string?> bearer,Func<Scope,bool> ownsDatabase)
    {
        Detach(host);
        var s=new Session(current,bearer,ownsDatabase);
        if(!Valid(s,current()))throw new InvalidOperationException("Sessão proprietária 474 ausente.");
        Sessions.Add(host,s);host.FormClosed+=(_,_)=>Detach(host);
    }
    internal static void Detach(Form host)=>Sessions.Remove(host);
    static bool Valid(Session s,Scope? a)=>a!=null&&a.Device=="desktop"&&a.Role=="owner"&&
        a.Company.StartsWith("QA474_",StringComparison.Ordinal)&&a.Activation.StartsWith("QA474_",StringComparison.Ordinal)&&
        Auth.IsAdmin&&s.OwnsDatabase(a)&&!string.IsNullOrEmpty(s.Bearer());
    internal static void Open(Form host,Form dialog)
    {
        if(!Sessions.TryGetValue(host,out var s)||!Valid(s,s.Current()))
        {MessageBox.Show(dialog,"Criação de logo disponível somente com sessão de dono 474 verificada neste banco.","Marca 474");return;}
        var initial=s.Current()!;
        bool Bound()=>Sessions.TryGetValue(host,out var attached)&&ReferenceEquals(attached,s)&&s.Current()==initial&&Valid(s,initial);
        using var f=new BrandQa474Form(()=>Bound()?s.Bearer():null,
          (company,activation)=>Bound()&&initial.Company==company&&initial.Activation==activation,
          bytes=>{
              if(!Bound())throw new InvalidOperationException("Empresa ou sessão alterada.");
              Licensing.CompanyBranding.SetApprovedLogo474(bytes);
              if(Licensing.CompanyBranding.Get("company_logo_base64")!=Convert.ToBase64String(bytes))throw new InvalidDataException("Persistência local não confirmada.");
          });
        f.ShowDialog(dialog);
    }
}
