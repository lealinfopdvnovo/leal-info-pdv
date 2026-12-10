using System.Drawing.Drawing2D;

namespace LealInfoPDV.Licensing;

internal sealed class BrandSplashForm : Form
{
    private readonly System.Windows.Forms.Timer timer = new() { Interval = 16 };
    private readonly System.Diagnostics.Stopwatch elapsed = new();
    private readonly Image? companyLogo;
    private readonly string companyName;
    private static readonly Color CompanyGold = Color.FromArgb(0xF2, 0xC7, 0x5C);

    internal BrandSplashForm()
    {
        FormBorderStyle = FormBorderStyle.None;
        WindowState = FormWindowState.Maximized;
        BackColor = Color.Black;
        Opacity = 0;
        ShowInTaskbar = false;
        DoubleBuffered = true;
        ResizeRedraw = true;
        (companyLogo, companyName) = ReadCompanyBrand();
        Shown += (_, _) => { elapsed.Start(); timer.Start(); };
        timer.Tick += (_, _) =>
        {
            double ms = elapsed.Elapsed.TotalMilliseconds;
            Opacity = ms < 700 ? ms / 700 : ms < 3300 ? 1 : Math.Max(0, 1 - (ms - 3300) / 700);
            if (ms >= 4000)
            {
                timer.Stop();
                DialogResult = DialogResult.OK;
                Close();
            }
        };
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        if (ClientSize.Width < 2 || ClientSize.Height < 2) return;
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        float cx = ClientSize.Width / 2f, cy = ClientSize.Height / 2f;
        float scale = Math.Min(DeviceDpi / 96f, Math.Min(cx / 250f, cy / 145f));
        g.Clear(Color.Black);
        DrawGlow(g, new RectangleF(0, 0, cx * 2, cy * 2), Color.FromArgb(0x3A, 0x2C, 0x0C),
            Color.FromArgb(0x1D, 0x16, 0x06), Color.Black);
        DrawRule(g, 35 * scale);
        DrawRule(g, ClientSize.Height - 37 * scale);

        using var centered = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center,
            Trimming = StringTrimming.EllipsisCharacter, FormatFlags = StringFormatFlags.NoWrap };
        using var gold = new SolidBrush(CompanyGold);
        using var nameFont = new Font("Segoe UI", 36 * scale, FontStyle.Bold, GraphicsUnit.Pixel);
        if (companyLogo != null)
        {
            float fit = Math.Min(cx * .84f / companyLogo.Width, cy * .88f / companyLogo.Height);
            float width = companyLogo.Width * fit, height = companyLogo.Height * fit;
            float middle = cy - (companyName.Length > 0 ? 28 * scale : 0);
            var image = new RectangleF(cx - width / 2, middle - height / 2, width, height);
            var halo = RectangleF.Inflate(image, 32 * scale, 28 * scale);
            DrawGlow(g, halo, Color.FromArgb(62, CompanyGold), Color.FromArgb(28, CompanyGold),
                Color.FromArgb(0, CompanyGold));
            g.DrawImage(companyLogo, image);
            if (companyName.Length > 0)
                g.DrawString(companyName, nameFont, gold,
                    new RectangleF(cx * .1f, image.Bottom + 14 * scale, cx * 1.8f, 54 * scale), centered);
            return;
        }

        if (companyName.Length > 0)
        {
            g.DrawString(companyName, nameFont, gold, new RectangleF(cx * .1f, cy - 36 * scale, cx * 1.8f, 72 * scale), centered);
            return;
        }

        using var title = new GraphicsPath();
        title.AddString("LEAL INFO PDV", nameFont.FontFamily, (int)FontStyle.Bold, 54 * scale,
            new PointF(cx, cy - 24 * scale), centered);
        using var metal = new LinearGradientBrush(title.GetBounds(), Color.Black, Color.White, 90f)
        {
            InterpolationColors = new ColorBlend
            {
                Colors = new[] { Color.FromArgb(0xFB, 0xE3, 0x9A), Color.FromArgb(0xD4, 0xA6, 0x3A), Color.FromArgb(0xA8, 0x7A, 0x12) },
                Positions = new[] { 0f, .52f, 1f }
            }
        };
        g.FillPath(metal, title);
        using var subtitle = new Font("Segoe UI", 22 * scale, FontStyle.Regular, GraphicsUnit.Pixel);
        g.DrawString("Tudo pronto para o seu negócio crescer.", subtitle, Brushes.White,
            new RectangleF(0, cy + 20 * scale, ClientSize.Width, 40 * scale), centered);
    }

    private static void DrawGlow(Graphics g, RectangleF bounds, Color center, Color middle, Color edge)
    {
        using var outline = new GraphicsPath();
        outline.AddEllipse(bounds);
        using var glow = new PathGradientBrush(outline)
        {
            InterpolationColors = new ColorBlend
            {
                Colors = new[] { edge, middle, center },
                Positions = new[] { 0f, .55f, 1f }
            }
        };
        g.FillPath(glow, outline);
    }

    private void DrawRule(Graphics g, float y)
    {
        var bounds = new RectangleF(0, y, ClientSize.Width, 2);
        var side = Color.FromArgb(0xC9, 0x96, 0x1A);
        using var line = new LinearGradientBrush(bounds, side, side, 0f)
        {
            InterpolationColors = new ColorBlend
            {
                Colors = new[] { Color.FromArgb(0, side), side, Color.FromArgb(0xF6, 0xD7, 0x7A), side, Color.FromArgb(0, side) },
                Positions = new[] { 0f, .22f, .5f, .78f, 1f }
            }
        };
        g.FillRectangle(line, bounds);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            timer.Dispose();
            companyLogo?.Dispose();
        }
        base.Dispose(disposing);
    }

    private static (Image? Image, string Name) ReadCompanyBrand()
    {
        try
        {
            var name = CompanyBranding.Get("company_trade_name").Trim();
            if (name.Length == 0)
                name = CompanyBranding.Get("company_name").Trim();

            if (string.IsNullOrWhiteSpace(CompanyBranding.Get("company_logo_base64")))
                return (null, name);

            var image = CompanyBranding.LoadLogo(false);
            return image != null ? (image, name) : (null, "");
        }
        catch
        {
            return (null, "");
        }
    }

}
