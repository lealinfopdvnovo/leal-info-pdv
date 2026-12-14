using System.Drawing;
using System.Drawing.Drawing2D;
using System.Reflection;
using System.Windows.Forms;
using LealInfoPDV;

namespace LealInfoPDV.Pets.Shared;

public sealed class SyncExtension : IPetExtension
{
    public void Customize(Form form)
    {
        if (form is not IPetToolbarHost toolbar) return;

        if (!toolbar.AddPetToolbarButton("pet."+MobileConfiguration.Current.ClientCode+".sync.apk",
            new("SINCRONIZAR COM APK", CreatePhoneIcon, Before: "LOGOUT"),
            () => ((MainForm)form).OpenCommonSync()))
        {
            throw new InvalidOperationException("Atalho Sincronizar com APK indisponível.");
        }
        toolbar.UpdatePetToolbarButton("pet." + MobileConfiguration.Current.ClientCode + ".sync.apk",
            new(Top: Color.FromArgb(255, 225, 55), Bottom: Color.FromArgb(170, 104, 0)));
        var allowed = LealInfoPDV.Licensing.InstallationLicense.Current is { Active: true, Plan: "plus" or "pro" };
        ((MainForm)form).SetCommonSyncEnabled("pet." + MobileConfiguration.Current.ClientCode + ".sync.apk", LealInfoPDV.Licensing.InstallationLicense.Current is { Active: true });
        if (!allowed) return;
        SyncAutostart.Attach(form);
        MobileSession.ResumeWhenReady(form);
    }

    private static Bitmap CreatePhoneIcon()
    {
        // Transparent icon uses the existing PDV button frame and hover effects.
        var image = new Bitmap(96, 96);
        using var graphics = Graphics.FromImage(image);
        graphics.SmoothingMode = SmoothingMode.AntiAlias;
        graphics.TranslateTransform(48, 48);
        graphics.RotateTransform(-12);
        graphics.TranslateTransform(-48, -48);

        using var body = RoundedRectangle(new RectangleF(24, 6, 48, 82), 8);
        using var glow = new Pen(Color.FromArgb(110, 255, 242, 110), 9);
        graphics.DrawPath(glow, body);
        using var metal = new LinearGradientBrush(new Point(24, 6), new Point(72, 88),
            Color.FromArgb(244, 250, 255), Color.FromArgb(42, 64, 81));
        graphics.FillPath(metal, body);
        using var edge = new Pen(Color.FromArgb(255, 244, 153), 2);
        graphics.DrawPath(edge, body);

        using var display = RoundedRectangle(new RectangleF(29, 17, 38, 57), 3);
        using var screen = new LinearGradientBrush(new Point(29, 17), new Point(67, 74),
            Color.FromArgb(45, 201, 255), Color.FromArgb(0, 37, 91));
        graphics.FillPath(screen, display);
        using var reflection = new SolidBrush(Color.FromArgb(90, Color.White));
        graphics.FillPolygon(reflection, new[] {
            new Point(30, 18), new Point(66, 18), new Point(30, 56)
        });
        using var speaker = new Pen(Color.FromArgb(30, 45, 55), 3);
        speaker.StartCap = speaker.EndCap = LineCap.Round;
        graphics.DrawLine(speaker, 42, 12, 54, 12);
        using var home = new Pen(Color.FromArgb(230, 242, 255), 2);
        graphics.DrawEllipse(home, 44, 78, 8, 5);
        return image;
    }

    private static GraphicsPath RoundedRectangle(RectangleF bounds, float radius)
    {
        float diameter = radius * 2;
        var path = new GraphicsPath();
        path.AddArc(bounds.Left, bounds.Top, diameter, diameter, 180, 90);
        path.AddArc(bounds.Right - diameter, bounds.Top, diameter, diameter, 270, 90);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(bounds.Left, bounds.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return path;
    }

}
