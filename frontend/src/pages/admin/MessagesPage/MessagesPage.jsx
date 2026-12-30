import { useCallback, useEffect, useRef, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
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
  const [initialLoad, setInitialLoad] = useState(true);
  const messagesRef = useRef(null);
  const selectedRef = useRef(null);
  const loadConversations = useCallback(async () => {
    try {
      const data = await api(
        "/messages/conversas?pagina=1&limite=100&ordem=desc",
        { token },
      );
      setConversations(data.conversas || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setInitialLoad(false);
    }
  }, [token]);
  const refreshConversation = useCallback(
    async (id, markRead = false) => {
      setSelected(id);
      selectedRef.current = id;
      if (markRead) setError("");
      if (markRead) setLoading(true);
      try {
        const data = await api(
          `/messages/conversas/${id}?pagina=1&limite=100&ordem=desc`,
          { token },
        );
        if (selectedRef.current !== id) return;
        setMessages((data.mensagens || []).reverse());
        if (markRead) {
          await api(`/messages/conversas/${id}/lidas`, {
            token,
            method: "PATCH",
          });
          await loadConversations();
        }
      } catch (err) {
        if (selectedRef.current === id) setError(err.message);
      } finally {
        if (markRead) setLoading(false);
      }
    },
    [loadConversations, token],
  );
  useEffect(() => {
    const timer = window.setTimeout(loadConversations, 0);
    return () => window.clearTimeout(timer);
  }, [loadConversations]);
  useEffect(() => {
    function handleRealtimeMessage(event) {
      const { sessaoId } = event.detail || {};
      if (!sessaoId) return;
      loadConversations();
      if (selectedRef.current === sessaoId) {
        const fromVisitor = event.detail.mensagem?.remetente === "visitante";
        refreshConversation(sessaoId, fromVisitor);
      }
    }
    window.addEventListener("museum:chat-message", handleRealtimeMessage);
    return () => {
      window.removeEventListener("museum:chat-message", handleRealtimeMessage);
    };
  }, [loadConversations, refreshConversation]);
  useEffect(() => {
    messagesRef.current?.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);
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
      await refreshConversation(selected);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <section className="page messages-page">
      <UltronSaving
        active={initialLoad || loading}
        message={loading ? "A carregar conversa…" : "A carregar conversas…"}
      />
      <Eyebrow>APOIO</Eyebrow>
      <h1>Conversas com visitantes</h1>
      {error && <div className="error-box">{error}</div>}
      <div className="chat-layout">
        <aside className="conversation-list">
          {conversations.map((conversation) => (
            <button
              key={conversation._id}
              className={selected === conversation._id ? "selected" : ""}
              onClick={() => refreshConversation(conversation._id, true)}
            >
              <strong>Sessão {String(conversation._id).slice(-6)}</strong>
              <small>
                {conversation.mensagensNaoLidas
                  ? `${conversation.mensagensNaoLidas} por responder`
                  : "Sem mensagens por responder"}
              </small>
              <span className="conversation-preview">
                {conversation.ultimaMensagem}
              </span>
            </button>
          ))}
        </aside>
        <section className="chat-window">
          {selected && (
            <div className="chat-window-heading">
              Conversa · sessão {String(selected).slice(-6)}
            </div>
          )}
          {!selected && (
            <p className="muted">Escolha uma conversa para começar.</p>
          )}
          <div
            className="staff-messages"
            ref={messagesRef}
            role="log"
            aria-live="polite"
            aria-label="Histórico da conversa"
          >
            {messages.map((message, index) => (
              <p
                className={`chat-message ${message.remetente === "museu" ? "from-museum" : ""}`}
                key={message._id || index}
              >
                <span>{message.mensagem}</span>
                <time dateTime={message.createdAt}>
                  {message.remetente === "museu" ? "Museu" : "Visitante"} ·{" "}
                  {message.createdAt
                    ? new Date(message.createdAt).toLocaleString("pt-PT", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : ""}
                </time>
              </p>
            ))}
          </div>
          {selected && (
            <form onSubmit={send}>
              <input
                required
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escrever uma resposta"
                aria-label="Escrever uma resposta ao visitante"
              />
              <button className="primary" disabled={sending || !text.trim()}>
                {sending ? "A enviar…" : "Enviar"}
              </button>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}

export { MessagesPage };
