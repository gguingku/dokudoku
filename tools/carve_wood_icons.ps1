Add-Type -AssemblyName System.Drawing

$cs = @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class WoodCarver
{
    static Bitmap MakeCleanWoodBase(string samplePath, int size)
    {
        var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
        using (var src = new Bitmap(samplePath))
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.Clear(Color.Transparent);

            // Draw the real Nordic birch beveled button frame
            g.DrawImage(src, new Rectangle(0, 0, size, size));

            // Patch the center interior with clean horizontal birch wood grain sampled from the top band of the same button!
            int srcW = src.Width, srcH = src.Height;
            Rectangle grainStrip = new Rectangle((int)(srcW * 0.22), (int)(srcH * 0.14), (int)(srcW * 0.56), (int)(srcH * 0.10));
            Rectangle innerPatch = new Rectangle((int)(size * 0.17), (int)(size * 0.17), (int)(size * 0.66), (int)(size * 0.66));
            using (var gp = RoundedRect(innerPatch, size * 0.08f))
            {
                g.SetClip(gp);
                int stripH = (int)(size * 0.11);
                for (int y = innerPatch.Top; y < innerPatch.Bottom; y += stripH - 2)
                {
                    g.DrawImage(src, new Rectangle(innerPatch.Left, y, innerPatch.Width, stripH), grainStrip, GraphicsUnit.Pixel);
                }
                // Soft warm birch unifying wash so patch blends seamlessly
                using (var br = new LinearGradientBrush(innerPatch, Color.FromArgb(26, 245, 232, 212), Color.FromArgb(24, 212, 186, 152), 90f))
                {
                    g.FillRectangle(br, innerPatch);
                }
                g.ResetClip();
            }
        }
        return bmp;
    }

    static GraphicsPath RoundedRect(RectangleF r, float rad)
    {
        var p = new GraphicsPath();
        float d = rad * 2f;
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    static void DrawCarvedPath(Graphics g, GraphicsPath path, bool fillMode, float strokeW, int size)
    {
        float off = size * 0.014f;
        // 1) Subtle bottom-right rim highlight (light catching the lower carved lip)
        using (var m = new Matrix())
        {
            m.Translate(off, off * 1.2f);
            using (var p2 = (GraphicsPath)path.Clone())
            {
                p2.Transform(m);
                if (fillMode)
                    using (var br = new SolidBrush(Color.FromArgb(150, 255, 248, 236))) g.FillPath(br, p2);
                else
                    using (var pen = new Pen(Color.FromArgb(165, 255, 248, 236), strokeW)) { pen.LineJoin = LineJoin.Round; pen.StartCap = LineCap.Round; pen.EndCap = LineCap.Round; g.DrawPath(pen, p2); }
            }
        }
        // 2) Warm carved oak recess body
        if (fillMode)
        {
            using (var br = new LinearGradientBrush(new Rectangle(0, 0, size, size), Color.FromArgb(235, 138, 86, 42), Color.FromArgb(235, 176, 122, 72), 90f))
                g.FillPath(br, path);
            // Top-left inner shadow for authentic chiseled depth
            using (var pen = new Pen(Color.FromArgb(165, 86, 48, 18), Math.Max(2f, size * 0.016f)))
            {
                pen.LineJoin = LineJoin.Round;
                g.DrawPath(pen, path);
            }
        }
        else
        {
            using (var pen = new Pen(Color.FromArgb(225, 128, 78, 36), strokeW))
            {
                pen.LineJoin = LineJoin.Round; pen.StartCap = LineCap.Round; pen.EndCap = LineCap.Round;
                g.DrawPath(pen, path);
            }
            using (var m = new Matrix())
            {
                m.Translate(-off * 0.55f, -off * 0.55f);
                using (var p3 = (GraphicsPath)path.Clone())
                {
                    p3.Transform(m);
                    using (var pen = new Pen(Color.FromArgb(120, 74, 42, 16), strokeW * 0.55f))
                    {
                        pen.LineJoin = LineJoin.Round; pen.StartCap = LineCap.Round; pen.EndCap = LineCap.Round;
                        g.DrawPath(pen, p3);
                    }
                }
            }
        }
    }

    public static void CarveGear(string baseSample, string outPath)
    {
        int s = 180;
        using (var bmp = MakeCleanWoodBase(baseSample, s))
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.HighQuality;
            float cx = s * 0.5f, cy = s * 0.5f;
            float rOuter = s * 0.285f, rInner = s * 0.215f, rHole = s * 0.105f;
            int teeth = 8;
            using (var path = new GraphicsPath(FillMode.Alternate))
            {
                var pts = new PointF[teeth * 4];
                for (int i = 0; i < teeth; i++)
                {
                    double a0 = (i * 2 * Math.PI) / teeth;
                    double step = (2 * Math.PI) / (teeth * 4);
                    pts[i * 4 + 0] = new PointF(cx + (float)(Math.Cos(a0 - step * 0.9) * rInner), cy + (float)(Math.Sin(a0 - step * 0.9) * rInner));
                    pts[i * 4 + 1] = new PointF(cx + (float)(Math.Cos(a0 - step * 0.55) * rOuter), cy + (float)(Math.Sin(a0 - step * 0.55) * rOuter));
                    pts[i * 4 + 2] = new PointF(cx + (float)(Math.Cos(a0 + step * 0.55) * rOuter), cy + (float)(Math.Sin(a0 + step * 0.55) * rOuter));
                    pts[i * 4 + 3] = new PointF(cx + (float)(Math.Cos(a0 + step * 0.9) * rInner), cy + (float)(Math.Sin(a0 + step * 0.9) * rInner));
                }
                path.AddPolygon(pts);
                path.AddEllipse(cx - rHole, cy - rHole, rHole * 2, rHole * 2);
                DrawCarvedPath(g, path, true, 0, s);
            }
            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void CarveRefresh(string baseSample, string outPath)
    {
        int s = 180;
        using (var bmp = MakeCleanWoodBase(baseSample, s))
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.HighQuality;
            float cx = s * 0.5f, cy = s * 0.5f, rad = s * 0.225f;
            using (var arcPath = new GraphicsPath())
            {
                arcPath.AddArc(cx - rad, cy - rad, rad * 2, rad * 2, 35, 290);
                DrawCarvedPath(g, arcPath, false, s * 0.075f, s);
            }
            // Arrowhead at end of clockwise arc (-35 deg = 325 deg)
            double ang = -35.0 * Math.PI / 180.0;
            float ax = cx + (float)(Math.Cos(ang) * rad);
            float ay = cy + (float)(Math.Sin(ang) * rad);
            using (var head = new GraphicsPath())
            {
                float hs = s * 0.115f;
                head.AddPolygon(new PointF[] {
                    new PointF(ax + hs * 0.35f, ay + hs * 0.65f),
                    new PointF(ax + hs * 0.55f, ay - hs * 0.72f),
                    new PointF(ax - hs * 0.78f, ay - hs * 0.12f)
                });
                DrawCarvedPath(g, head, true, 0, s);
            }
            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void CarveChestBox(string baseSample, string outPath)
    {
        int s = 180;
        using (var bmp = MakeCleanWoodBase(baseSample, s))
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.HighQuality;
            // Iconic wooden storage chest / collection box (lid + body + clasp)
            using (var body = RoundedRect(new RectangleF(s * 0.24f, s * 0.45f, s * 0.52f, s * 0.30f), s * 0.04f))
            {
                DrawCarvedPath(g, body, true, 0, s);
            }
            using (var lid = RoundedRect(new RectangleF(s * 0.21f, s * 0.25f, s * 0.58f, s * 0.17f), s * 0.055f))
            {
                DrawCarvedPath(g, lid, true, 0, s);
            }
            // Center clasp cutout (bright birch raised latch)
            using (var clasp = RoundedRect(new RectangleF(s * 0.445f, s * 0.39f, s * 0.11f, s * 0.15f), s * 0.03f))
            {
                using (var br = new SolidBrush(Color.FromArgb(245, 232, 210, 184))) g.FillPath(br, clasp);
                using (var pen = new Pen(Color.FromArgb(180, 110, 66, 30), 2.2f)) g.DrawPath(pen, clasp);
            }
            // Keyhole dot inside clasp
            using (var br = new SolidBrush(Color.FromArgb(215, 115, 68, 30)))
                g.FillEllipse(br, s * 0.48f, s * 0.445f, s * 0.04f, s * 0.04f);

            bmp.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
$assets = "C:\Users\KJS\work\dokudoku\www\assets"
$sample = "$assets\ico_atelier.png"
Copy-Item $sample "$assets\ico_atelier_old_house.bak" -Force

[WoodCarver]::CarveGear("$assets\ico_atelier_old_house.bak", "$assets\btn_pause.png")
[WoodCarver]::CarveRefresh("$assets\ico_atelier_old_house.bak", "$assets\btn_back.png")
[WoodCarver]::CarveChestBox("$assets\ico_atelier_old_house.bak", "$assets\ico_atelier.png")
Remove-Item "$assets\ico_atelier_old_house.bak" -Force

Write-Host "SUCCESS: Carved 3 matching Nordic birch wood icons (gear, refresh, chest box)!"
