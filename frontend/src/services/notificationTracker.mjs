function createNotificationTracker() {
  return {
    staffOrdersInitialized: false,
    orderIds: new Set(),
    visitorOrdersInitialized: false,
    visitorOrderStates: new Map(),
  };
}

function updateStaffOrderNotifications({ orders } = {}, tracker) {
  if (!orders) return [];
  const notifications = [];
  if (tracker.staffOrdersInitialized && orders.some((order) => !tracker.orderIds.has(String(order._id)))) {
    notifications.push({ tipo: "encomenda" });
  }
  tracker.orderIds = new Set(orders.map((order) => String(order._id)));
  tracker.staffOrdersInitialized = true;
  return notifications;
}

function updateVisitorOrderNotifications({ orders = [] } = {}, tracker) {
  const notifications = [];
  if (tracker.visitorOrdersInitialized) {
    const readyOrder = orders.find((order) =>
      order.estado === "pronto" && tracker.visitorOrderStates.get(String(order._id)) !== "pronto",
    );
    if (readyOrder) notifications.push({ tipo: "encomenda_pronta" });
  }
  tracker.visitorOrderStates = new Map(orders.map((order) => [String(order._id), order.estado]));
  tracker.visitorOrdersInitialized = true;
  return notifications;
}

function getChatNotification(recipient, sender) {
  if (recipient === "staff" && sender === "visitante") {
    return { text: "Chegou uma nova mensagem de visitante.", target: "messages" };
  }
  if (recipient === "visitor" && sender === "museu") {
    return { text: "A equipa do museu respondeu à sua mensagem.", target: "guide-chat" };
  }
  return null;
}

export {
  createNotificationTracker,
  getChatNotification,
  updateStaffOrderNotifications,
  updateVisitorOrderNotifications,
};
