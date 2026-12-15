import { useCallback, useEffect, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { api } from "../../../services/api";
import "./MessagesPage.css";

function MessagesPage({ token }) {
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const loadConversations = useCallback(async () => {
    try {
      const data = await api("/messages/conversas?limite=100", { token });
      setConversations(data.conversas || []);
    } catch (err) {
      setError(err.message);
    }
  }, [token]);
  useEffect(() => {
    loadConversations();
    const timer = window.setInterval(loadConversations, 15000);
    return () => window.clearInterval(timer);
  }, [loadConversations]);
  async function openConversation(id) {
    setSelected(id);
    setError("");
    setLoading(true);
    try {
      const data = await api(`/messages/conversas/${id}`, { token });
      setMessages(data.mensagens || []);
      await api(`/messages/conversas/${id}/lidas`, { token, method: "PATCH" });
      await loadConversations();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  async function send(event) {
    event.preventDefault();
    if (!selected || !text.trim() || sending) return;
    setSending(true);
    try {
      await api(`/messages/conversas/${selected}`, {
        token,
        method: "POST",
        body: { mensagem: text.trim() },
      });
      setText("");
      await openConversation(selected);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="page messages-page">
      <Eyebrow>APOIO</Eyebrow>
      <h1>Conversas com visitantes</h1>
      {error && <div className="error-box">{error}</div>}
      <div className="chat-layout">
        <aside className="conversation-list">
          {conversations.map((conversation) => (
            <button
              key={conversation._id}
              className={selected === conversation._id ? "selected" : ""}
              onClick={() => openConversation(conversation._id)}
            >
              Sessão {String(conversation._id).slice(-6)}
              <small>{conversation.mensagensNaoLidas || 0} por responder</small>
              <span className="conversation-preview">{conversation.ultimaMensagem}</span>
            </button>
          ))}
        </aside>
        <section className="chat-window">
          {!selected && <p className="muted">Escolha uma conversa para começar.</p>}
          {loading && <p className="muted">A carregar conversa…</p>}
          {messages.map((message, index) => (
            <p className={`chat-message ${message.remetente === "museu" ? "from-museum" : ""}`} key={message._id || index}>
              {message.mensagem}
            </p>
          ))}
          {selected && (
            <form onSubmit={send}>
              <input
                required
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escrever uma resposta"
              />
              <button className="primary" disabled={sending || !text.trim()}>{sending ? "A enviar…" : "Enviar"}</button>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}

export { MessagesPage };
