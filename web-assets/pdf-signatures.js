import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNull, PDFNumber, PDFSignature } from "pdf-lib";

export async function activePdfSignatures(bytes) {
  const document = await PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
  const signatures = [];
  for (const field of document.getForm().getFields()) {
    if (!(field instanceof PDFSignature)) continue;
    const value = field.acroField.V();
    if (value === undefined || value === PDFNull) continue;
    if (!(value instanceof PDFDict)) throw new Error("PDF imza alanı geçerli bir imza sözlüğü içermiyor.");
    const byteRange = value.lookup(PDFName.of("ByteRange"));
    const contents = value.lookup(PDFName.of("Contents"));
    if (!(byteRange instanceof PDFArray) || byteRange.size() !== 4 || !(contents instanceof PDFHexString)) {
      throw new Error("PDF imza alanı geçerli ByteRange ve Contents bilgileri içermiyor.");
    }
    const range = [];
    for (let index = 0; index < 4; index++) {
      const number = byteRange.lookup(index);
      if (!(number instanceof PDFNumber) || !Number.isSafeInteger(number.asNumber())) {
        throw new Error("PDF imza alanındaki ByteRange geçerli değil.");
      }
      range.push(number.asNumber());
    }
    signatures.push({ range, contents: contents.asBytes() });
  }
  return signatures;
}
