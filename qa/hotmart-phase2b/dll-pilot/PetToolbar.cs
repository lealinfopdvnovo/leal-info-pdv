using System.Drawing;
using System.Windows.Forms;

namespace LealInfoPDV;

// Optional extension to the existing IPetExtension.Customize(Form) contract.
public interface IPetToolbarHost
{
    bool UpdatePetToolbarButton(string id, PetToolbarAppearance appearance);
    bool AddPetToolbarButton(string id, PetToolbarAppearance appearance, Action action);
}

public sealed record PetToolbarAppearance(string? Label = null, Func<Image>? Icon = null,
    Color? Top = null, Color? Bottom = null, string? Before = null);

public sealed partial class MainForm : IPetToolbarHost
{
    private sealed record PetToolbarItem(Control Card, string Label, string IconFile, Action Action,
        Func<Image>? Icon, Color? Top, Color? Bottom);
    private readonly Dictionary<string,PetToolbarItem> petToolbarItems = new(StringComparer.Ordinal);
    private Control? petToolbar;
    private string? insertingPetToolbarId;

    private void BindPetToolbar(Control toolbar)
    {
        petToolbar = toolbar;
        petToolbarItems.Clear();
    }

    private void TrackPetToolbarItem(Control parent, Control card, string label, string iconFile,
        Action action, Func<Image>? icon, Color? top, Color? bottom)
    {
        if (!ReferenceEquals(parent,petToolbar)) return;
        var id = insertingPetToolbarId ?? label.Replace('\n',' ').Trim();
        petToolbarItems.TryAdd(id,new PetToolbarItem(card,label,iconFile,action,icon,top,bottom));
    }

    bool IPetToolbarHost.UpdatePetToolbarButton(string id, PetToolbarAppearance appearance)
    {
        if (petToolbar is null || !petToolbarItems.TryGetValue(id,out var original) || original.Card.IsDisposed)
            return false;
        if (!TryPetToolbarPosition(appearance.Before,original.Card,out var index)) return false;

        // Retain the original action, including any permissions enforced by GLOBAL.
        insertingPetToolbarId = id;
        try
        {
            AddTool(petToolbar,appearance.Label ?? original.Label,original.IconFile,original.Action,
                appearance.Icon ?? original.Icon,appearance.Top ?? original.Top,appearance.Bottom ?? original.Bottom);
        }
        finally { insertingPetToolbarId = null; }
        var replacement = petToolbar.Controls[petToolbar.Controls.Count - 1];
        petToolbar.Controls.SetChildIndex(replacement,index);
        original.Card.Dispose();
        petToolbarItems[id] = original with {Card=replacement,Label=appearance.Label ?? original.Label,
            Icon=appearance.Icon ?? original.Icon,Top=appearance.Top ?? original.Top,
            Bottom=appearance.Bottom ?? original.Bottom};
        return true;
    }

    bool IPetToolbarHost.AddPetToolbarButton(string id, PetToolbarAppearance appearance, Action action)
    {
        if (petToolbar is null || string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(appearance.Label) ||
            petToolbarItems.ContainsKey(id) || !TryPetToolbarPosition(appearance.Before,null,out var index))
            return false;
        try
        {
            insertingPetToolbarId = id;
            AddTool(petToolbar,appearance.Label,"",action,
                appearance.Icon,appearance.Top,appearance.Bottom);
            petToolbar.Controls.SetChildIndex(petToolbarItems[id].Card,index);
            return true;
        }
        finally { insertingPetToolbarId = null; }
    }

    private bool TryPetToolbarPosition(string? before, Control? existing, out int index)
    {
        var controls = petToolbar!.Controls;
        if (before is null)
        {
            index = existing is null ? controls.Count : controls.GetChildIndex(existing);
            return true;
        }
        if (!petToolbarItems.TryGetValue(before,out var target) || target.Card.Parent != petToolbar)
        {
            index = 0;
            return false;
        }
        index = controls.GetChildIndex(target.Card);
        return true;
    }
}
