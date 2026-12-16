using System.Windows.Forms;
using LealInfoPDV;
namespace LealInfoPDV.PetCustomization;
// Empty, optional starting profile. Only identity is set in build metadata.
// No toolbar actions, database access, background service or sync implementation.
public sealed class Profile : IPetExtension
{
    public void Customize(Form form) { }
}
