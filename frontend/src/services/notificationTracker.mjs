function createNotificationTracker() {
  return {
    staffInitialized: false,
    staffOrdersInitialized: false,
    conversationDates: new Map(),
    orderIds: new Set(),
    visitorInitialized: false,
    visitorReplyId: null,
    visitorOrderStates: new Map(),
  };
}

function updateStaffNotifications({ conversations = [], orders }, tracker) {
  const notifications = [];

  if (tracker.staffInitialized) {
    const newMessage = conversations.find(
      (conversation) =>
        conversation.remetenteUltimaMensagem === "visitante" &&
        conversation.mensagensNaoLidas > 0 &&
        tracker.conversationDates.get(String(conversation._id)) !==
          conversation.dataUltimaMensagem,
    );
    const newOrder = tracker.staffOrdersInitialized && orders?.find(
      (order) => !tracker.orderIds.has(String(order._id)),
    );

    if (newMessage) notifications.push({ tipo: "mensagem", sessaoId: newMessage._id });
    if (newOrder) notifications.push({ tipo: "encomenda", encomendaId: newOrder._id });
  }

  tracker.conversationDates = new Map(
    conversations.map((conversation) => [
      String(conversation._id),
      conversation.dataUltimaMensagem,
    ]),
  );
  if (orders) {
    tracker.orderIds = new Set(orders.map((order) => String(order._id)));
    tracker.staffOrdersInitialized = true;
  }
  tracker.staffInitialized = true;

  return notifications;
}

function updateVisitorNotifications({ messages = [], orders = [] }, tracker) {
  const notifications = [];
  const latestReply = [...messages]
    .reverse()
    .find((message) => message.remetente === "museu");

  if (tracker.visitorInitialized) {
    if (latestReply && latestReply._id !== tracker.visitorReplyId) {
      notifications.push({ tipo: "resposta" });
    }

    const readyOrder = orders.find(
      (order) =>
        order.estado === "pronto" &&
        tracker.visitorOrderStates.get(String(order._id)) !== "pronto",
    );
    if (readyOrder) notifications.push({ tipo: "encomenda_pronta" });
  }

  if (latestReply) tracker.visitorReplyId = latestReply._id;
  tracker.visitorOrderStates = new Map(
    orders.map((order) => [String(order._id), order.estado]),
  );
  tracker.visitorInitialized = true;

  return notifications;
}

export {
  createNotificationTracker,
  updateStaffNotifications,
  updateVisitorNotifications,
};
