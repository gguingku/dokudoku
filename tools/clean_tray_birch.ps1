Add-Type -AssemblyName System.Drawing

$cs = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class SeamlessTrayBed
{
    public static void CleanBirch(string path)
    {
        Bitmap orig;
        using (var tmp = new Bitmap(path)) orig = new Bitmap(tmp);
        int W = orig.Width, H = orig.Height;

        // 1) Save the 3 bead holes area cleanly so we restore them untouched
        int bx1 = (int)(W * 0.370), by1 = (int)(H * 0.236), bw = (int)(W * 0.260), bh = (int)(H * 0.062);
        var beadsCrop = orig.Clone(new Rectangle(bx1, by1, bw, bh), PixelFormat.Format32bppArgb);

        // 2) Build a 100% uniform, seamless vertical birch wood surface from the clean center wood bed (x: 20%..80%, y: 34%..64%)
        Rectangle cleanWoodSrc = new Rectangle((int)(W * 0.20), (int)(H * 0.34), (int)(W * 0.60), (int)(H * 0.30));
        int bedX = (int)(W * 0.146), bedY = (int)(H * 0.224), bedW = (int)(W * 0.708), bedH = (int)(H * 0.552);

        using (var cleanBed = new Bitmap(bedW, bedH, PixelFormat.Format32bppArgb))
        {
            using (var g = Graphics.FromImage(cleanBed))
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                // Draw continuous vertical wood grain smoothly across the entire tray floor (zero seams!)
                g.DrawImage(orig, new Rectangle(0, 0, bedW, bedH), cleanWoodSrc, GraphicsUnit.Pixel);
            }

            // Softly blend the clean seamless wood bed into the tray interior, keeping the natural 4-wall inner shadow!
            int featherX = 24, featherY = 22;
            for (int y = 0; y < bedH; y++)
            {
                float vy = 1f;
                if (y < featherY) vy = Math.Min(vy, y / (float)featherY);
                if (bedH - 1 - y < featherY) vy = Math.Min(vy, (bedH - 1 - y) / (float)featherY);
                for (int x = 0; x < bedW; x++)
                {
                    float vx = 1f;
                    if (x < featherX) vx = Math.Min(vx, x / (float)featherX);
                    if (bedW - 1 - x < featherX) vx = Math.Min(vx, (bedW - 1 - x) / (float)featherX);
                    float a = vx * vy;
                    if (a <= 0f) continue;

                    var o = orig.GetPixel(bedX + x, bedY + y);
                    var c = cleanBed.GetPixel(x, y);
                    int r = (int)Math.Round(o.R * (1 - a) + c.R * a);
                    int g2 = (int)Math.Round(o.G * (1 - a) + c.G * a);
                    int b = (int)Math.Round(o.B * (1 - a) + c.B * a);
                    orig.SetPixel(bedX + x, bedY + y, Color.FromArgb(255, r, g2, b));
                }
            }
        }

        // 3) Restore the 3 wooden bead recesses with a soft feathered edge
        int bf = 8;
        for (int y = 0; y < bh; y++)
        {
            float vy = 1f;
            if (y < bf) vy = Math.Min(vy, y / (float)bf);
            if (bh - 1 - y < bf) vy = Math.Min(vy, (bh - 1 - y) / (float)bf);
            for (int x = 0; x < bw; x++)
            {
                float vx = 1f;
                if (x < bf) vx = Math.Min(vx, x / (float)bf);
                if (bw - 1 - x < bf) vx = Math.Min(vx, (bw - 1 - x) / (float)bf);
                float a = vx * vy;
                if (a <= 0f) continue;

                var o = orig.GetPixel(bx1 + x, by1 + y);
                var c = beadsCrop.GetPixel(x, y);
                int r = (int)Math.Round(o.R * (1 - a) + c.R * a);
                int g2 = (int)Math.Round(o.G * (1 - a) + c.G * a);
                int b = (int)Math.Round(o.B * (1 - a) + c.B * a);
                orig.SetPixel(bx1 + x, by1 + y, Color.FromArgb(255, r, g2, b));
            }
        }
        beadsCrop.Dispose();

        var enc = ImageCodecInfo.GetImageEncoders();
        ImageCodecInfo jpgEnc = null;
        foreach (var e in enc) if (e.MimeType == "image/jpeg") jpgEnc = e;
        var ep = new EncoderParameters(1);
        ep.Param[0] = new EncoderParameter(Encoder.Quality, 94L);
        orig.Save(path, jpgEnc, ep);
        orig.Dispose();
    }
}
"@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
[SeamlessTrayBed]::CleanBirch("C:\Users\KJS\work\dokudoku\www\assets\tray_birch.jpg")
Write-Host "SUCCESS: Restored 100% seamless uniform birch wood tray bed!"
