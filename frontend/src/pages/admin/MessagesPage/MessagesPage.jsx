import { useEffect, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { api } from "../../../services/api";
import "./MessagesPage.css";

function MessagesPage({ token }) {
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api("/messages/conversas", { token })
      .then((data) => setConversations(data.conversas || []))
      .catch((err) => setError(err.message));
  }, [token]);
  async function openConversation(id) {
    setSelected(id);
    try {
      const data = await api(`/messages/conversas/${id}`, { token });
      setMessages(data.mensagens || []);
    } catch (err) {
      setError(err.message);
    }
  }
  async function send(event) {
    event.preventDefault();
    try {
      await api(`/messages/conversas/${selected}`, {
        token,
        method: "POST",
        body: { mensagem: text },
      });
      setText("");
      openConversation(selected);
    } catch (err) {
      setError(err.message);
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
              key={conversation.sessaoId}
              onClick={() => openConversation(conversation.sessaoId)}
            >
              Sessão {String(conversation.sessaoId).slice(-6)}
              <small>{conversation.naoLidas || 0} por responder</small>
            </button>
          ))}
        </aside>
        <section className="chat-window">
          {messages.map((message, index) => (
            <p className="chat-message" key={message._id || index}>
              {message.mensagem}
            </p>
          ))}
          {selected && (
            <form onSubmit={send}>
              <input
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escrever uma resposta"
              />
              <button className="primary">Enviar</button>
            </form>
          )}
        </section>
      </div>
    </section>
  );
}

export { MessagesPage };
