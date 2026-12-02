import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";

const VERIFY_URL = "https://dremreturkmen.github.io/kolayeimza.github.io/";
const LEGAL_TEXT = "5070 sayılı Elektronik İmza Kanunu’nun 4. ve 5. maddeleri uyarınca; nitelikli elektronik sertifikaya dayanan ve kanuni şartları sağlayan güvenli elektronik imza, kanunlardaki istisnalar dışında elle atılan imza ile aynı hukuki geçerliliğe sahiptir.";

export async function createReport(report) {
  const fontResponse = await fetch("./web-assets/NotoSans-Regular.ttf");
  if (!fontResponse.ok) throw new Error("Rapor yazı tipi yüklenemedi.");
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(await fontResponse.arrayBuffer(), { subset: true });
  const qr = await document.embedPng(await QRCode.toDataURL(VERIFY_URL, {
    errorCorrectionLevel: "M", margin: 4, width: 240,
  }));
  const width = 595.28;
  const height = 841.89;
  const margin = 42;
  const contentWidth = width - 2 * margin;
  const bottom = 62;
  const colors = {
    navy: rgb(21 / 255, 58 / 255, 86 / 255),
    blue: rgb(23 / 255, 107 / 255, 155 / 255),
    turquoise: rgb(33 / 255, 166 / 255, 160 / 255),
    ink: rgb(23 / 255, 47 / 255, 67 / 255),
    muted: rgb(100 / 255, 120 / 255, 138 / 255),
    border: rgb(220 / 255, 229 / 255, 235 / 255),
    panel: rgb(248 / 255, 251 / 255, 253 / 255),
    green: rgb(21 / 255, 115 / 255, 71 / 255),
    greenBg: rgb(239 / 255, 249 / 255, 243 / 255),
    red: rgb(180 / 255, 35 / 255, 24 / 255),
    redBg: rgb(1, 245 / 255, 243 / 255),
    white: rgb(1, 1, 1),
  };
  let page;
  let y;

  function newPage() {
    page = document.addPage([width, height]);
    page.drawRectangle({ x: 0, y: height - 79, width, height: 79, color: colors.navy });
    page.drawRectangle({ x: margin, y: height - 29, width: 23, height: 3, color: colors.turquoise });
    page.drawText("KOLAY E-İMZA", {
      x: margin + 31, y: height - 32, size: 10, font, color: colors.white,
    });
    page.drawText("PDF imza doğrulama raporu", {
      x: margin, y: height - 59, size: 18, font, color: colors.white,
    });
    y = height - 101;
  }

  function ensureSpace(required) {
    if (y - required < bottom) newPage();
  }

  function wrap(text, size, maxWidth) {
    const lines = [];
    let row = "";
    for (const word of String(text).split(/\s+/).filter(Boolean)) {
      const candidate = row ? `${row} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        row = candidate;
        continue;
      }
      if (row) lines.push(row);
      row = "";
      for (const character of word) {
        if (row && font.widthOfTextAtSize(row + character, size) > maxWidth) {
          lines.push(row);
          row = "";
        }
        row += character;
      }
    }
    if (row) lines.push(row);
    return lines.length ? lines : ["—"];
  }

  function section(title) {
    ensureSpace(52);
    page.drawRectangle({ x: margin, y: y - 10, width: 3, height: 13, color: colors.turquoise });
    page.drawText(title, { x: margin + 10, y: y - 8, size: 10, font, color: colors.navy });
    y -= 25;
  }

  function field(label, value) {
    const labelWidth = 128;
    const size = 9;
    const lineHeight = 13;
    const labels = wrap(label, size, labelWidth - 14);
    const values = wrap(value, size, contentWidth - labelWidth - 28);
    let labelIndex = 0;
    let valueIndex = 0;
    while (labelIndex < labels.length || valueIndex < values.length) {
      ensureSpace(lineHeight + 14);
      const count = Math.max(1, Math.floor((y - bottom - 14) / lineHeight));
      const labelPart = labels.slice(labelIndex, labelIndex + count);
      const valuePart = values.slice(valueIndex, valueIndex + count);
      const rows = Math.max(labelPart.length, valuePart.length);
      const cardHeight = rows * lineHeight + 10;
      page.drawRectangle({
        x: margin, y: y - cardHeight, width: contentWidth, height: cardHeight,
        color: colors.panel, borderColor: colors.border, borderWidth: 0.6,
      });
      labelPart.forEach((text, index) => page.drawText(text, {
        x: margin + 12, y: y - 13 - index * lineHeight, size, font, color: colors.muted,
      }));
      valuePart.forEach((text, index) => page.drawText(text, {
        x: margin + labelWidth, y: y - 13 - index * lineHeight, size, font, color: colors.ink,
      }));
      y -= cardHeight + 3;
      labelIndex += labelPart.length;
      valueIndex += valuePart.length;
    }
  }

  function paragraph(text, size = 8.5) {
    for (const row of wrap(text, size, contentWidth)) {
      ensureSpace(15);
      page.drawText(row, { x: margin, y: y - size, size, font, color: colors.muted });
      y -= 14;
    }
  }

  newPage();
  section("DOĞRULAMA ÖZETİ");
  const passed = report.integrity && report.chain;
  ensureSpace(58);
  page.drawRectangle({
    x: margin, y: y - 50, width: contentWidth, height: 50,
    color: passed ? colors.greenBg : colors.redBg,
    borderColor: passed ? colors.green : colors.red, borderWidth: 0.6,
  });
  page.drawRectangle({
    x: margin, y: y - 50, width: 4, height: 50, color: passed ? colors.green : colors.red,
  });
  page.drawText(passed ? "PDF imzası ve sertifika zinciri doğrulandı" : "Doğrulama tamamlanamadı", {
    x: margin + 16, y: y - 21, size: 11, font, color: passed ? colors.green : colors.red,
  });
  page.drawText("Ayrıntılı kontrol sonuçları aşağıda yer alır.", {
    x: margin + 16, y: y - 38, size: 8.5, font, color: colors.muted,
  });
  y -= 61;
  field("PDF imzası ve imzalı veri", report.integrity ? "Doğrulandı" : "Doğrulanamadı");
  field("Sertifika güven zinciri", report.chain ? "Doğrulandı" : "Doğrulanamadı");
  ensureSpace(17);
  page.drawText("Sertifika iptal durumu: Kontrol edilmedi.", {
    x: margin + 2, y: y - 10, size: 8.5, font, color: colors.muted,
  });
  y -= 25;

  section("BELGE BİLGİLERİ");
  field("Dosya", report.fileName);
  field("PDF SHA-256", report.fileHash);
  field("Kontrol zamanı", report.checkedAt);

  for (const signature of report.signatures) {
    y -= 8;
    section(`İMZA ${signature.index}`);
    field("İmza ve imzalı veri", signature.verified ? "Doğrulandı" : "Doğrulanamadı");
    field("Sertifika güven zinciri", signature.chainTrusted ? "Doğrulandı" : "Doğrulanamadı");
    if (signature.verified) {
      for (const [label, value] of signature.facts) {
        if (value) field(label, value);
      }
    }
  }

  y -= 8;
  ensureSpace(131);
  section("DOĞRULAMA SAYFASI");
  page.drawRectangle({
    x: margin, y: y - 90, width: contentWidth, height: 90,
    color: colors.panel, borderColor: colors.border, borderWidth: 0.6,
  });
  page.drawImage(qr, { x: margin + 10, y: y - 80, width: 70, height: 70 });
  page.drawText("Belgeyi doğrulama sayfasında inceleyin", {
    x: margin + 93, y: y - 30, size: 10, font, color: colors.navy,
  });
  page.drawText(VERIFY_URL, {
    x: margin + 93, y: y - 49, size: 8.5, font, color: colors.blue,
  });
  page.drawText("Karekodu okutun veya adresi tarayıcınızda açın.", {
    x: margin + 93, y: y - 65, size: 8, font, color: colors.muted,
  });
  y -= 106;
  section("YASAL BİLGİLENDİRME");
  paragraph(LEGAL_TEXT);

  const pages = document.getPages();
  pages.forEach((current, index) => {
    current.drawLine({
      start: { x: margin, y: 42 }, end: { x: width - margin, y: 42 },
      thickness: 0.6, color: colors.border,
    });
    current.drawText("KOLAY E-İMZA  •  PDF DOĞRULAMA RAPORU", {
      x: margin, y: 27, size: 7.5, font, color: colors.muted,
    });
    const number = `${index + 1} / ${pages.length}`;
    current.drawText(number, {
      x: width - margin - font.widthOfTextAtSize(number, 7.5),
      y: 27, size: 7.5, font, color: colors.muted,
    });
  });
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
