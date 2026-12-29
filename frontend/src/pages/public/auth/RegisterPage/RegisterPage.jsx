import { useState } from "react";
import { api } from "../../../../services/api";
import Eyebrow from "../../../../components/common/Eyebrow";
import "./RegisterPage.css";

function RegisterPage({ onBack, onDone }) {
  const [form, setForm] = useState({
    nome: "",
    username: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    try {
      const data = await api("/auth/register", { method: "POST", body: form });
      onDone(data.mensagem);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <section className="page narrow">
      <button className="back-link" onClick={onBack}>
        ← Voltar ao login
      </button>
      <Eyebrow>REGISTO DE COLABORADOR</Eyebrow>
      <h1>Junte-se à equipa.</h1>
      {error && <div className="error-box">{error}</div>}
      <form className="stack-form" onSubmit={submit}>
        <label>
          Nome
          <input
            required
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
          />
        </label>
        <label>
          Username
          <input
            required
            minLength="3"
            maxLength="30"
            pattern="[a-zA-Z0-9._-]+"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
        </label>
        <label>
          Email
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            minLength="8"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </label>
        <button className="primary">Enviar email de confirmação</button>
        <p className="muted">
          O link de confirmação é válido durante 5 minutos. Depois de confirmares
          o email, o pedido segue para aprovação.
        </p>
      </form>
    </section>
  );
}

export { RegisterPage };
