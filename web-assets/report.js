import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";

const VERIFY_URL = "https://dremreturkmen.github.io/kolayeimza.github.io/";

export async function createReport(report) {
  const fontResponse = await fetch("./web-assets/NotoSans-Regular.ttf");
  if (!fontResponse.ok) throw new Error("Rapor yazı tipi yüklenemedi.");
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(await fontResponse.arrayBuffer(), { subset: true });
  const qr = await document.embedPng(await QRCode.toDataURL(VERIFY_URL, {
    errorCorrectionLevel: "M", margin: 4, width: 240,
  }));
  const ink = rgb(0.08, 0.17, 0.23);
  const blue = rgb(0.07, 0.42, 0.51);
  let page;
  let y;

  function newPage() {
    page = document.addPage([595.28, 841.89]);
    y = 790;
  }
  function line(text, size = 10, color = ink) {
    const words = String(text).split(/\s+/);
    let row = "";
    for (const word of words) {
      if (font.widthOfTextAtSize(word, size) > 490) {
        if (row) {
          if (y < 65) newPage();
          page.drawText(row, { x: 50, y, size, font, color });
          y -= size + 7;
          row = "";
        }
        for (const character of word) {
          if (row && font.widthOfTextAtSize(row + character, size) > 490) {
            if (y < 65) newPage();
            page.drawText(row, { x: 50, y, size, font, color });
            y -= size + 7;
            row = "";
          }
          row += character;
        }
        continue;
      }
      const candidate = row ? `${row} ${word}` : word;
      if (row && font.widthOfTextAtSize(candidate, size) > 490) {
        if (y < 65) newPage();
        page.drawText(row, { x: 50, y, size, font, color });
        y -= size + 7;
        row = word;
      } else {
        row = candidate;
      }
    }
    if (row) {
      if (y < 65) newPage();
      page.drawText(row, { x: 50, y, size, font, color });
      y -= size + 7;
    }
  }

  newPage();
  line("KOLAY E-İMZA", 18, blue);
  line("PDF İMZA DOĞRULAMA RAPORU", 14, blue);
  y -= 8;
  line(`Dosya: ${report.fileName}`);
  line(`PDF SHA-256: ${report.fileHash}`);
  line(`Kontrol zamanı: ${report.checkedAt}`);
  y -= 6;
  line(`PDF imzası ve imzalı veri: ${report.integrity ? "Doğrulandı" : "Doğrulanamadı"}`);
  line(`Sertifika güven zinciri: ${report.chain ? "Doğrulandı" : "Doğrulanamadı"}`);
  line("Sertifika iptal durumu: Kontrol edilmedi.");
  for (const signature of report.signatures) {
    y -= 8;
    line(`İmza ${signature.index}`, 12, blue);
    line(`İmza ve imzalı veri: ${signature.verified ? "Doğrulandı" : "Doğrulanamadı"}`);
    line(`Sertifika güven zinciri: ${signature.chainTrusted ? "Doğrulandı" : "Doğrulanamadı"}`);
    if (signature.verified) {
      for (const [label, value] of signature.facts) {
        if (value) line(`${label}: ${value}`);
      }
    }
  }
  if (y < 175) newPage();
  y -= 100;
  page.drawImage(qr, { x: 50, y, width: 90, height: 90 });
  page.drawText("Doğrulama sayfası", { x: 150, y: y + 48, size: 10, font, color: blue });
  page.drawText(VERIFY_URL, { x: 150, y: y + 28, size: 9, font, color: blue });
  y -= 20;
  line("5070 sayılı Elektronik İmza Kanunu’nun 4. ve 5. maddeleri uyarınca; nitelikli elektronik sertifikaya dayanan ve kanuni şartları sağlayan güvenli elektronik imza, kanunlardaki istisnalar dışında elle atılan imza ile aynı hukuki geçerliliğe sahiptir.", 9);
  return document.save();
}

export function downloadPdf(bytes, filename) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
