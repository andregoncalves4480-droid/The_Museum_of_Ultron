import assert from "node:assert/strict";
import test from "node:test";
import { readImageFile } from "../src/components/common/readImageFile.js";
import { MAX_PDF_BYTES, readPdfFile } from "../src/components/common/readPdfFile.js";
import { validateVideoFile } from "../src/components/common/validateVideoFile.js";

function installFileReader(t, Reader) {
  const hadFileReader = Object.hasOwn(globalThis, "FileReader");
  const originalFileReader = globalThis.FileReader;
  globalThis.FileReader = Reader;
  t.after(() => {
    if (hadFileReader) globalThis.FileReader = originalFileReader;
    else delete globalThis.FileReader;
  });
}

class SuccessfulFileReader {
  result = null;
  onload = null;
  onerror = null;

  readAsDataURL(file) {
    this.result = `data:${file.type};base64,fixture`;
    this.onload?.();
  }
}

test("o leitor de PDF aceita a extensão sem distinção entre maiúsculas e lê o limite de 7 MB", async (t) => {
  installFileReader(t, SuccessfulFileReader);
  const file = { name: "catalogo.PDF", type: "application/pdf", size: MAX_PDF_BYTES };

  assert.deepEqual(await readPdfFile(file), {
    name: "catalogo.PDF",
    dataUrl: "data:application/pdf;base64,fixture",
  });
});

test("o leitor de PDF rejeita tipo, extensão e tamanho inválidos antes de ler", async (t) => {
  let reads = 0;
  installFileReader(t, class extends SuccessfulFileReader {
    readAsDataURL(file) {
      reads += 1;
      super.readAsDataURL(file);
    }
  });

  await assert.rejects(readPdfFile({ name: "catalogo.pdf", type: "text/plain", size: 10 }), /documento PDF/i);
  await assert.rejects(readPdfFile({ name: "catalogo.txt", type: "application/pdf", size: 10 }), /documento PDF/i);
  await assert.rejects(readPdfFile({ name: "catalogo.pdf", type: "application/pdf", size: MAX_PDF_BYTES + 1 }), /7 MB/i);
  assert.equal(reads, 0);
});

test("o leitor de PDF devolve erro legível quando o browser falha a leitura", async (t) => {
  installFileReader(t, class {
    onload = null;
    onerror = null;
    readAsDataURL() {
      this.onerror?.(new Error("reader error"));
    }
  });

  await assert.rejects(
    readPdfFile({ name: "catalogo.pdf", type: "application/pdf", size: 10 }),
    /Não foi possível ler o PDF/i,
  );
});

test("o leitor de imagem aceita PNG, JPEG e WebP até ao limite de 8 MB", async (t) => {
  installFileReader(t, SuccessfulFileReader);
  for (const type of ["image/png", "image/jpeg", "image/webp"]) {
    const dataUrl = await readImageFile({ name: "capa", type, size: 8 * 1024 * 1024 });
    assert.equal(dataUrl, `data:${type};base64,fixture`);
  }
});

test("o leitor de imagem rejeita formatos não permitidos e ficheiros acima de 8 MB", async () => {
  await assert.rejects(
    readImageFile({ name: "capa.svg", type: "image/svg+xml", size: 10 }),
    /PNG, JPEG ou WebP/i,
  );
  await assert.rejects(
    readImageFile({ name: "capa.png", type: "image/png", size: 8 * 1024 * 1024 + 1 }),
    /8 MB/i,
  );
});

test("a validação de vídeo aceita os quatro formatos até 200 MB", () => {
  for (const type of ["video/mp4", "video/webm", "video/ogg", "video/quicktime"]) {
    const file = { name: "clip", type, size: 200 * 1024 * 1024 };
    assert.equal(validateVideoFile(file), file);
  }
});

test("a validação de vídeo rejeita formatos e tamanhos acima do limite", () => {
  assert.throws(
    () => validateVideoFile({ type: "video/x-matroska", size: 10 }),
    /MP4, WebM, OGG ou MOV/i,
  );
  assert.throws(
    () => validateVideoFile({ type: "video/mp4", size: 200 * 1024 * 1024 + 1 }),
    /200 MB/i,
  );
});
