import assert from "node:assert/strict";
import test from "node:test";
import {
  createNotificationTracker,
  getChatNotification,
  updateStaffOrderNotifications,
  updateVisitorOrderNotifications,
} from "../src/services/notificationTracker.mjs";

test("o backoffice ignora encomendas existentes e avisa quando chega uma nova", () => {
  const tracker = createNotificationTracker();
  const existing = [{ _id: "order-1", estado: "pago" }];

  assert.deepEqual(updateStaffOrderNotifications({ orders: existing }, tracker), []);
  assert.deepEqual(updateStaffOrderNotifications({ orders: existing }, tracker), []);
  assert.deepEqual(
    updateStaffOrderNotifications({ orders: [...existing, { _id: "order-2" }] }, tracker),
    [{ tipo: "encomenda" }],
  );
});

test("o visitante é avisado quando uma encomenda passa a pronta", () => {
  const tracker = createNotificationTracker();
  updateVisitorOrderNotifications({ orders: [{ _id: "order-1", estado: "em_preparacao" }] }, tracker);

  assert.deepEqual(
    updateVisitorOrderNotifications({ orders: [{ _id: "order-1", estado: "pronto" }] }, tracker),
    [{ tipo: "encomenda_pronta" }],
  );
  assert.deepEqual(
    updateVisitorOrderNotifications({ orders: [{ _id: "order-1", estado: "pronto" }] }, tracker),
    [],
  );
});

test("as mensagens Socket.IO notificam apenas o destinatário", () => {
  assert.deepEqual(getChatNotification("staff", "visitante"), {
    text: "Chegou uma nova mensagem de visitante.",
    target: "messages",
  });
  assert.deepEqual(getChatNotification("visitor", "museu"), {
    text: "A equipa do museu respondeu à sua mensagem.",
    target: "guide-chat",
  });
  assert.equal(getChatNotification("staff", "museu"), null);
  assert.equal(getChatNotification("visitor", "visitante"), null);
});

test("uma falha ao consultar encomendas não avisa nem marca estado novo", () => {
  const tracker = createNotificationTracker();
  updateStaffOrderNotifications({ orders: [{ _id: "order-1" }] }, tracker);
  assert.deepEqual(updateStaffOrderNotifications({ orders: undefined }, tracker), []);
  assert.deepEqual(updateStaffOrderNotifications({ orders: [{ _id: "order-1" }] }, tracker), []);
});
