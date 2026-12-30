import assert from "node:assert/strict";
import test from "node:test";
import { getValue, normalizeRows } from "../src/pages/staff/helpers.js";

test("getValue lê um caminho aninhado e devolve undefined quando falta", () => {
  assert.equal(getValue({ cliente: { nome: "Ana" } }, "cliente.nome"), "Ana");
  assert.equal(getValue({ cliente: null }, "cliente.nome"), undefined);
});

test("normalizeRows transforma referências de pontos em nomes e identificadores", () => {
  const rows = normalizeRows({ percursos: [{
    pontosInteresse: [
      { _id: "point-1", titulo: "Entrada" },
      { _id: "point-2", titulo: "Galeria" },
    ],
  }] }, "percursos");

  assert.deepEqual(rows, [{
    pontosInteresseNomes: "Entrada → Galeria",
    pontosInteresse: "point-1,point-2",
  }]);
});
