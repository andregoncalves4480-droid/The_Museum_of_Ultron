let clientLoader;

function getSocketClient() {
  if (typeof window.io === "function") return Promise.resolve(window.io);
  if (clientLoader) return clientLoader;

  clientLoader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const apiOrigin = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
    script.src = `${apiOrigin}/socket.io/socket.io.js`;
    script.async = true;
    script.onload = () => {
      if (typeof window.io === "function") resolve(window.io);
      else reject(new Error("O cliente Socket.IO não foi carregado."));
    };
    script.onerror = () => {
      clientLoader = null;
      reject(new Error("Não foi possível carregar o cliente Socket.IO."));
    };
    document.head.appendChild(script);
  });

  return clientLoader;
}

async function createRealtimeSocket(token) {
  const io = await getSocketClient();
  const apiOrigin = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
  const options = {
    auth: { token },
    autoConnect: false,
    reconnection: true,
  };
  if (import.meta.env.DEV) options.transports = ["polling"];
  return io(apiOrigin || undefined, options);
}

export { createRealtimeSocket };
