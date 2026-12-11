using LealInfoPDV.Network;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        using var form = new NetworkSettingsForm();
        if (args.Contains("--check"))
        {
            var panel = form.Controls.OfType<FlowLayoutPanel>().Single();
            return panel.Controls.OfType<Button>().Count(b => b.Text == "SINCRONIZAR COM APK") == 1 ? 0 : 1;
        }
        Application.Run(form);
        return 0;
    }
}
