import assert from "node:assert/strict";
import test from "node:test";
import {
  createNotificationTracker,
  updateStaffNotifications,
  updateVisitorNotifications,
} from "../src/services/notificationTracker.mjs";

test("o backoffice ignora o estado inicial e avisa de mensagens e encomendas novas", () => {
  const tracker = createNotificationTracker();
  const primeiraConsulta = {
    conversations: [
      {
        _id: "sessao-1",
        remetenteUltimaMensagem: "visitante",
        mensagensNaoLidas: 1,
        dataUltimaMensagem: "2026-12-01T10:00:00.000Z",
        ultimaMensagem: "conteúdo privado que não deve ir para o toast",
      },
    ],
    orders: [{ _id: "encomenda-1", estado: "pago" }],
  };

  assert.deepEqual(updateStaffNotifications(primeiraConsulta, tracker), []);

  const notificacoes = updateStaffNotifications(
    {
      conversations: [
        {
          ...primeiraConsulta.conversations[0],
          dataUltimaMensagem: "2026-12-01T10:15:00.000Z",
        },
      ],
      orders: [
        ...primeiraConsulta.orders,
        { _id: "encomenda-2", estado: "pago" },
      ],
    },
    tracker,
  );

  assert.deepEqual(notificacoes, [
    { tipo: "mensagem", sessaoId: "sessao-1" },
    { tipo: "encomenda", encomendaId: "encomenda-2" },
  ]);
  assert.equal(JSON.stringify(notificacoes).includes("conteúdo privado"), false);
  assert.deepEqual(
    updateStaffNotifications(
      {
        conversations: [
          {
            ...primeiraConsulta.conversations[0],
            dataUltimaMensagem: "2026-12-01T10:15:00.000Z",
          },
        ],
        orders: [
          ...primeiraConsulta.orders,
          { _id: "encomenda-2", estado: "pago" },
        ],
      },
      tracker,
    ),
    [],
  );
});

test("o visitante recebe aviso de resposta e quando a encomenda passa a pronta", () => {
  const tracker = createNotificationTracker();
  const respostaInicial = { _id: "mensagem-1", remetente: "museu" };
  assert.deepEqual(
    updateVisitorNotifications(
      {
        messages: [respostaInicial],
        orders: [{ _id: "encomenda-1", estado: "em_preparacao" }],
      },
      tracker,
    ),
    [],
  );

  assert.deepEqual(
    updateVisitorNotifications(
      {
        messages: [
          respostaInicial,
          { _id: "mensagem-2", remetente: "museu" },
        ],
        orders: [{ _id: "encomenda-1", estado: "pronto" }],
      },
      tracker,
    ),
    [{ tipo: "resposta" }, { tipo: "encomenda_pronta" }],
  );
  assert.deepEqual(
    updateVisitorNotifications(
      {
        messages: [
          respostaInicial,
          { _id: "mensagem-2", remetente: "museu" },
        ],
        orders: [{ _id: "encomenda-1", estado: "pronto" }],
      },
      tracker,
    ),
    [],
  );
});

test("a falha temporária ao consultar encomendas não provoca avisos falsos", () => {
  const tracker = createNotificationTracker();
  updateStaffNotifications({ conversations: [], orders: [{ _id: "existente" }] }, tracker);
  assert.deepEqual(
    updateStaffNotifications({ conversations: [], orders: undefined }, tracker),
    [],
  );
  assert.deepEqual(
    updateStaffNotifications({ conversations: [], orders: [{ _id: "existente" }] }, tracker),
    [],
  );
});
