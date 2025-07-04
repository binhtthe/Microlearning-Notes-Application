using System;
using System.IO;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using PdfSharpCore.Drawing;
using PdfSharpCore.Pdf;
using PdfSharpCore.Fonts;
using PdfSharpCore.Drawing.Layout;
using DocumentFormat.OpenXml;

namespace NoteManagementFunction.Services
{
    public class CustomFontResolver : IFontResolver
    {
        public string DefaultFontName => "dejavusans#";

        public byte[] GetFont(string faceName)
        {
            var fontPath = Path.Combine(AppContext.BaseDirectory, "Fonts", "DejaVuSans.ttf");
            return File.ReadAllBytes(fontPath);
        }
        public FontResolverInfo ResolveTypeface(string familyName, bool isBold, bool isItalic)
        {
            return new FontResolverInfo("dejavusans#");
        }
    }

    public class ExportService
    {
        static ExportService()
        {
            GlobalFontSettings.FontResolver = new CustomFontResolver();
        }

        public byte[] ExportToWord(string title, string content)
        {
            using var mem = new MemoryStream();
            using (var wordDoc = WordprocessingDocument.Create(mem, DocumentFormat.OpenXml.WordprocessingDocumentType.Document, true))
            {
                var mainPart = wordDoc.AddMainDocumentPart();
                mainPart.Document = new Document();
                var body = new Body();
                // Title (centered)
                body.AppendChild(new Paragraph(new Run(new Text(title ?? ""))) { ParagraphProperties = new ParagraphProperties(new Justification() { Val = JustificationValues.Center }) });
                body.AppendChild(new Paragraph(new Run(new Text("")))); // empty line
                // Split content by double line breaks (\n\n) for paragraphs
                if (!string.IsNullOrEmpty(content))
                {
                    var paragraphs = content.Replace("\r\n", "\n").Replace("\r", "\n").Split(new string[] { "\n\n" }, StringSplitOptions.None);
                    foreach (var para in paragraphs)
                    {
                        // Preserve single line breaks inside a paragraph as soft breaks
                        var lines = para.Split(new string[] { "\n" }, StringSplitOptions.None);
                        var run = new Run();
                        for (int i = 0; i < lines.Length; i++)
                        {
                            run.AppendChild(new Text(lines[i]) { Space = SpaceProcessingModeValues.Preserve });
                            if (i < lines.Length - 1)
                                run.AppendChild(new Break()); // soft break for single line
                        }
                        body.AppendChild(new Paragraph(run));
                    }
                }
                mainPart.Document.Append(body);
                mainPart.Document.Save();
            }
            return mem.ToArray();
        }

        public byte[] ExportToPdf(string title, string content)
        {
            using var mem = new MemoryStream();
            using (var document = new PdfDocument())
            {
                var page = document.AddPage();
                using (var gfx = XGraphics.FromPdfPage(page))
                {
                    var fontTitle = new XFont("dejavusans#", 18, XFontStyle.Bold);
                    var fontContent = new XFont("dejavusans#", 12, XFontStyle.Regular);
                    double y = 40;
                    gfx.DrawString(title ?? "", fontTitle, XBrushes.Black, new XRect(40, y, page.Width - 80, 30), XStringFormats.TopLeft);
                    y += 40;
                    var rect = new XRect(40, y, page.Width - 80, page.Height - y - 40);
                    var tf = new XTextFormatter(gfx);
                    tf.Alignment = XParagraphAlignment.Left;
                    tf.DrawString(content ?? "", fontContent, XBrushes.Black, rect, XStringFormats.TopLeft);
                }
                document.Save(mem, false);
            }
            return mem.ToArray();
        }
    }
} 