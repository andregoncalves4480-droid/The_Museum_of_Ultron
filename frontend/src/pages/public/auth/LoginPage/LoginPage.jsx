import { useState } from "react";
import { api } from "../../../../services/api";
import Eyebrow from "../../../../components/common/Eyebrow";
import "./LoginPage.css";

function LoginPage({ onLogin, onRegister, onVisitor, onQR, onForgotPassword }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await api("/auth/login", { method: "POST", body: form }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-art">
        <span>HUMANO. ARTIFICIAL. EXTRAORDINÁRIO.</span>
        <h1>Onde termina o código e começa a consciência?</h1>
        <p>Um museu para compreender a inteligência que estamos a criar.</p>
      </section>
      <section className="auth-form">
        <Eyebrow>ACESSO DE COLABORADORES</Eyebrow>
        <h1>Bem-vindo de volta.</h1>
        <p>
          Entre para cuidar das histórias, dos conteúdos e de cada visita ao
          museu.
        </p>
        {error && <div className="error-box">{error}</div>}
        <form onSubmit={submit}>
          <label>
            Username ou email
            <input
              required
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <button className="primary wide" disabled={busy}>
            {busy ? "A validar…" : "Entrar →"}
          </button>
        </form>
        <button className="secondary wide" onClick={onQR}>
          Entrar com QR de sessão
        </button>
        <p className="auth-links">
          <button onClick={onForgotPassword}>Esqueci-me da password</button><br />
          Ainda não tem conta?{" "}
          <button onClick={onRegister}>Registar colaborador ↗</button>
        </p>
        <button className="visitor-callout" onClick={onVisitor}>
          <b>É visitante? Não precisa de conta.</b>
          <span>Conheça o museu e inicie uma visita no guia público ↗</span>
        </button>
      </section>
    </div>
  );
}

export { LoginPage };
