import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_IMAGE,
  documentUrl,
  imageUrl,
  validHttpUrl,
} from "../src/components/common/imageUrl.js";

test("imageUrl usa a imagem padrão para valores vazios ou não textuais", () => {
  for (const value of [null, undefined, "", 42]) {
    assert.equal(imageUrl(value), DEFAULT_IMAGE);
  }
});

test("imageUrl preserva URLs HTTP, data e blob", () => {
  for (const value of [
    "https://cdn.example.pt/capa.png",
    "http://cdn.example.pt/capa.png",
    "data:image/png;base64,abc",
    "blob:https://museu.example/123",
  ]) {
    assert.equal(imageUrl(value), value);
  }
});

test("imageUrl normaliza caminhos locais de imagem", () => {
  assert.equal(imageUrl("images/products/capa.png"), "/images/products/capa.png");
  assert.equal(imageUrl("/images/products/capa.png"), "/images/products/capa.png");
  assert.equal(imageUrl("products/capa.png"), "/images/products/capa.png");
});

test("imageUrl mantém vídeos no endpoint de vídeos", () => {
  assert.equal(imageUrl("/videos/visita.mp4"), "/videos/visita.mp4");
});

test("validHttpUrl normaliza URLs HTTP e HTTPS", () => {
  assert.equal(validHttpUrl("HTTPS://EXAMPLE.PT:443/ficheiro"), "https://example.pt/ficheiro");
  assert.equal(validHttpUrl("http://example.pt/manual.pdf"), "http://example.pt/manual.pdf");
});

test("validHttpUrl rejeita URLs relativas e protocolos não HTTP", () => {
  for (const value of ["/documents/manual.pdf", "javascript:alert(1)", "data:text/plain,x", "not a url", null]) {
    assert.equal(validHttpUrl(value), "");
  }
});

test("documentUrl devolve documentos externos HTTP sem os tratar como ficheiros locais", () => {
  assert.equal(
    documentUrl("https://docs.example.pt/guia.pdf", "point-1"),
    "https://docs.example.pt/guia.pdf",
  );
});

test("documentUrl cria a rota pública e codifica o identificador do ponto", () => {
  assert.equal(
    documentUrl("/documents/points/manual-1.pdf", "ponto 1/arte"),
    "/api/points-of-interest/publicadas/ponto%201%2Farte/documentos/manual-1.pdf",
  );
});

test("documentUrl cria a rota de backoffice quando solicitado", () => {
  assert.equal(
    documentUrl("/documents/points/manual-1.pdf", "point-1", true),
    "/api/points-of-interest/point-1/documentos/manual-1.pdf",
  );
});

test("documentUrl rejeita caminhos não permitidos e identificador ausente", () => {
  assert.equal(documentUrl("/documents/points/manual-1.pdf", ""), "");
  assert.equal(documentUrl("/documents/points/../manual.pdf", "point-1"), "");
  assert.equal(documentUrl("/documents/points/ficheiro.txt", "point-1"), "");
});
