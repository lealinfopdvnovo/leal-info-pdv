using System.Windows.Forms;
namespace LealInfoPDV.PetCustomization;

// Only the login window of the activated 014 qualifies. No global keyboard hook.
internal sealed class LoginEscape : IMessageFilter, IDisposable
{
    readonly Form form;
    bool disposed, pending;
    LoginEscape(Form target)
    {
        form=target;
        form.FormClosed+=Closed;
        form.Disposed+=Closed;
        Application.AddMessageFilter(this);
    }
    internal static void Attach(Form target)
    {
        if(target.IsDisposed || !Profile.Allowed())return;
        _=new LoginEscape(target);
    }
    bool Eligible()=>!disposed&&!form.IsDisposed&&form.Visible&&form.ContainsFocus&&Form.ActiveForm==form&&Profile.Allowed();
    public bool PreFilterMessage(ref Message m)
    {
        if(m.Msg!=0x100||m.WParam.ToInt64()!=(int)Keys.Escape||!Eligible())return false;
        var control=Control.FromChildHandle(m.HWnd);
        if(control==null || (control!=form&&control.FindForm()!=form))return false;
        if(!pending){
            pending=true;
            try {form.BeginInvoke((Action)(()=>{pending=false;if(Eligible())form.Close();}));}
            catch(InvalidOperationException){pending=false;}
        }
        return true;
    }
    void Closed(object? sender, EventArgs e)=>Dispose();
    public void Dispose()
    {
        if(disposed)return;
        disposed=true;
        form.FormClosed-=Closed;
        form.Disposed-=Closed;
        Application.RemoveMessageFilter(this);
    }
}