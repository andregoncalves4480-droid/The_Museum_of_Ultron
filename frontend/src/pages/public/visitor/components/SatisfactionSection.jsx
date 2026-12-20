import { useState } from "react";
import { api } from "../../../../services/api";
import "./SatisfactionSection.css";
export function SatisfactionSection({ visitorToken, startVisit, notify }) {
  const [form, setForm] = useState({
    avaliacaoGeral: 5,
    clarezaInformacao: 5,
    comentario: "",
  });
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      const token = visitorToken || (await startVisit());
      if (!token) return;
      const data = await api("/satisfaction", {
        token,
        method: "POST",
        body: {
          ...form,
          avaliacaoGeral: Number(form.avaliacaoGeral),
          clarezaInformacao: Number(form.clarezaInformacao),
        },
      });
      notify(data.mensagem || "Obrigado pela sua avaliação.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form className="stack-form panel satisfaction-section" onSubmit={submit}>
      <h2>Avalie a visita</h2>
      {error && <div className="error-box">{error}</div>}
      <label>
        Classificação global (1–5)
        <select
          value={form.avaliacaoGeral}
          onChange={(e) => setForm({ ...form, avaliacaoGeral: e.target.value })}
        >
          {[1, 2, 3, 4, 5].map((score) => (
            <option key={score}>{score}</option>
          ))}
        </select>
      </label>
      <label>
        Clareza dos conteúdos (1–5)
        <select
          value={form.clarezaInformacao}
          onChange={(e) =>
            setForm({ ...form, clarezaInformacao: e.target.value })
          }
        >
          {[1, 2, 3, 4, 5].map((score) => (
            <option key={score}>{score}</option>
          ))}
        </select>
      </label>
      <label>
        Comentário (opcional)
        <textarea
          value={form.comentario}
          onChange={(e) => setForm({ ...form, comentario: e.target.value })}
        />
      </label>
      <button className="primary">Enviar avaliação</button>
    </form>
  );
}
