using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace LealInfoPDV.Generation474;

// Integration contract: the host must provide the authenticated 474 transport.
// The form has no client-code picker and never modifies products or stock.
internal sealed record DemandRow474(string Name, int Quantity);
internal interface IMissingDemand474
{
    Task RecordAsync(string requestId, string name, int quantity, CancellationToken cancellationToken);
    Task<IReadOnlyList<DemandRow474>> ListAsync(CancellationToken cancellationToken);
}

internal sealed class MissingDemandForm474 : Form
{
    readonly IMissingDemand474 service;
    readonly CancellationTokenSource lifetime = new();
    readonly TextBox name = new() { PlaceholderText = "Produto procurado (mesmo sem cadastro)", Dock = DockStyle.Fill, MaxLength = 180 };
    readonly NumericUpDown quantity = new() { Minimum = 1, Maximum = 999, Value = 1, Width = 80 };
    readonly Button save = new() { Text = "Registrar procura", AutoSize = true };
    readonly Button refresh = new() { Text = "Atualizar", AutoSize = true };
    readonly Label status = new() { Dock = DockStyle.Bottom, Height = 36, TextAlign = ContentAlignment.MiddleLeft };
    readonly DataGridView table = new() { Dock = DockStyle.Fill, ReadOnly = true, AllowUserToAddRows = false,
        AllowUserToDeleteRows = false, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill, RowHeadersVisible = false };
    string? pendingId, pendingName;
    int pendingQuantity;
    bool busy;
    public MissingDemandForm474(IMissingDemand474 service)
    {
        this.service = service ?? throw new ArgumentNullException(nameof(service));
        Text = "Lista de Falta"; StartPosition = FormStartPosition.CenterParent;
        Size = new Size(760, 500); MinimumSize = new Size(550, 400);
        Font = new Font("Segoe UI", 11);
        var input = new TableLayoutPanel { Dock = DockStyle.Top, Height = 70, ColumnCount = 4,
            Padding = new Padding(12), RowCount = 1 };
        input.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        for (int i=0;i<3;i++)input.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        input.Controls.Add(name,0,0);input.Controls.Add(quantity,1,0);input.Controls.Add(save,2,0);input.Controls.Add(refresh,3,0);
        table.Columns.Add("product","Produto");table.Columns.Add("quantity","Solicitações");
        Controls.Add(table);Controls.Add(status);Controls.Add(input);
        save.Click += async (_,_) => await Record();
        refresh.Click += async (_,_) => await LoadRows();
        Shown += async (_,_) => await LoadRows();
        FormClosed += (_,_) => lifetime.Cancel();
    }
    async Task Record()
    {
        if(busy)return;
        string value=name.Text.Trim(); int count=(int)quantity.Value;
        if(value.Length==0){status.Text="Informe o produto procurado.";return;}
        // Preserve the ID on uncertain network failure. Editing the request
        // after a failure requires recovery first to avoid a duplicate count.
        if(pendingId!=null&&(pendingName!=value||pendingQuantity!=count)){
            status.Text="Conclua o registro pendente antes de alterar o pedido.";return;
        }
        pendingId??=Guid.NewGuid().ToString("N");pendingName=value;pendingQuantity=count;
        SetBusy(true);
        try{
            await service.RecordAsync(pendingId,value,count,lifetime.Token);
            if(IsDisposed)return;
            pendingId=null;pendingName=null;name.Clear();quantity.Value=1;
            status.Text="Procura registrada, sem alterar estoque.";
            try { await Reload(); } catch(Exception) when(!lifetime.IsCancellationRequested) { if(!IsDisposed)status.Text="Procura registrada. Atualize a consulta depois."; }
        }catch(OperationCanceledException) when(lifetime.IsCancellationRequested){}
        catch(Exception){if(!IsDisposed)status.Text="Não foi possível confirmar. Tente novamente com o mesmo pedido.";}
        finally{if(!IsDisposed)SetBusy(false);}
    }
    async Task LoadRows(){if(busy)return;SetBusy(true);try{await Reload();if(!IsDisposed)status.Text="Lista atualizada.";}
        catch(OperationCanceledException) when(lifetime.IsCancellationRequested){}
        catch(Exception){if(!IsDisposed)status.Text="Não foi possível consultar a lista.";}
        finally{if(!IsDisposed)SetBusy(false);}}
    async Task Reload(){
        var rows=await service.ListAsync(lifetime.Token);
        if(IsDisposed)return;
        table.Rows.Clear();
        foreach(var row in rows.OrderByDescending(x=>x.Quantity).ThenBy(x=>x.Name,StringComparer.CurrentCultureIgnoreCase))
            table.Rows.Add(row.Name,row.Quantity);
    }
    void SetBusy(bool value){
        busy=value;refresh.Enabled=save.Enabled=!value;
        name.Enabled=quantity.Enabled=!value && pendingId==null;
    }
}
