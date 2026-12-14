namespace LealInfoPDV.Pets.Shared;

internal static class PairingQrImage
{
    internal static Bitmap Render(string route,string pin,bool internet)
    {
        var qr=PairingQr.Encode(route,pin,internet);
        const int border=4;
        int scale=Math.Max(1,280/(qr.Size+border*2)),size=(qr.Size+border*2)*scale;
        var bitmap=new Bitmap(size,size);
        using var graphics=Graphics.FromImage(bitmap);
        graphics.Clear(Color.White);
        for(int y=0;y<qr.Size;y++)for(int x=0;x<qr.Size;x++)
            if(qr.GetModule(x,y))graphics.FillRectangle(Brushes.Black,(x+border)*scale,(y+border)*scale,scale,scale);
        return bitmap;
    }
    internal static void Clear(PictureBox image)
    {
        var previous=image.Image;image.Image=null;previous?.Dispose();
    }
}

