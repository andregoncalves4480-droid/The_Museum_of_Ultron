import { useEffect, useRef, useState } from "react";
import { api } from "../../../../services/api";
import "./SupportSection.css";
export function SupportSection({
  visitorToken,
  onVisitorSessionInvalid,
  startVisit,
}) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const ref = useRef(null);
  async function load(token = visitorToken) {
    if (!token) return;
    try {
      const data = await api(
        "/messages/visitante?pagina=1&limite=100&ordem=desc",
        { token },
      );
      setMessages((data.mensagens || []).reverse());
      setError("");
    } catch (err) {
      if (err.status === 401) onVisitorSessionInvalid?.(token);
      else setError(err.message);
    }
  }
  useEffect(() => {
    if (!visitorToken) return undefined;
    let active = true;
    api("/messages/visitante?pagina=1&limite=100&ordem=desc", {
      token: visitorToken,
    })
      .then((data) => {
        if (!active) return;
        setMessages((data.mensagens || []).reverse());
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401) onVisitorSessionInvalid?.(visitorToken);
        else setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [visitorToken, onVisitorSessionInvalid]);
  useEffect(() => {
    function handleRealtimeMessage(event) {
      if (!event.detail?.visitorClient) return;
      const message = event.detail.mensagem;
      if (!message?._id) return;
      setMessages((current) => current.some((item) => item._id === message._id)
        ? current
        : [...current, message]);
    }
    window.addEventListener("museum:chat-message", handleRealtimeMessage);
    return () => {
      window.removeEventListener("museum:chat-message", handleRealtimeMessage);
    };
  }, []);
  async function send(e) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const token = visitorToken || (await startVisit());
      if (!token) return;
      await api("/messages/visitante", {
        token,
        method: "POST",
        body: { mensagem: text.trim() },
      });
      setText("");
      await load(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [messages]);
  return (
    <section className="panel support-section">
      <h2>Conversa com o museu</h2>
      <p>A equipa do museu está disponível para ajudar durante a visita.</p>
      {!visitorToken && (
        <button className="secondary" onClick={startVisit}>
          Iniciar visita para consultar o histórico
        </button>
      )}
      {error && <div className="error-box">{error}</div>}
      <div className="visitor-messages" ref={ref}>
        {messages.map((m) => (
          <p
            className={`chat-message ${m.remetente === "museu" ? "from-museum" : ""}`}
            key={m._id}
          >
            <span>{m.mensagem}</span>
            <time>{m.remetente === "museu" ? "Museu" : "Você"}</time>
          </p>
        ))}
        {!messages.length && (
          <p className="muted">As mensagens da sua visita aparecem aqui.</p>
        )}
      </div>
      <form onSubmit={send}>
        <input
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem"
        />
        <button className="primary" style={{ marginTop: '10px' }} disabled={sending || !text.trim()}>
          Enviar
        </button>
      </form>
    </section>
  );
}
