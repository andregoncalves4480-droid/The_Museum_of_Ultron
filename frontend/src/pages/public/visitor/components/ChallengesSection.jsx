import { useState } from "react";
import { api } from "../../../../services/api";
import "./ChallengesSection.css";
export function ChallengesSection({
  challenges,
  visitorToken,
  startVisit,
  notify,
}) {
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const [error, setError] = useState("");
  async function answer(event, c) {
    event.preventDefault();
    const token = visitorToken || (await startVisit());
    if (!token) return;
    try {
      const result = await api(`/challenges/${c._id}/responder`, {
        token,
        method: "POST",
        body: { respostaEscolhida: Number(answers[c._id]) },
      });
      setResults({ ...results, [c._id]: result });
      notify(result.mensagem || "Resposta registada.");
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="card-list challenges-section">
      {error && <div className="error-box">{error}</div>}
      {challenges.map((c) => (
        <form
          className="content-card challenge-card"
          key={c._id}
          onSubmit={(e) => answer(e, c)}
        >
          <h3>{c.pergunta}</h3>
          <small>
            {c.pontoInteresse?.titulo || "Desafio"} · {c.pontos} pontos
          </small>
          {c.opcoes?.map((option, index) => (
            <label className="option-row" key={option}>
              <input
                type="radio"
                name={c._id}
                required
                checked={Number(answers[c._id]) === index}
                onChange={() => setAnswers({ ...answers, [c._id]: index })}
              />
              {option}
            </label>
          ))}
          {results[c._id] ? (
            <p>
              {results[c._id].correta
                ? "Resposta correta!"
                : "Resposta registada."}{" "}
              · +{results[c._id].pontosObtidos || 0} pontos
            </p>
          ) : (
            <button className="primary">Responder</button>
          )}
        </form>
      ))}
      {!challenges.length && (
        <p className="muted">Ainda não há desafios publicados.</p>
      )}
    </div>
  );
}
