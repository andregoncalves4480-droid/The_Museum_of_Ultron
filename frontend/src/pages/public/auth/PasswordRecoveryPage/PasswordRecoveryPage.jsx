import { useState } from "react";
import { api } from "../../../../services/api";
import Eyebrow from "../../../../components/common/Eyebrow";
import "../LoginPage/LoginPage.css";

function AuthArtwork() {
  return (
    <section className="auth-art">
      <span>HUMANO. ARTIFICIAL. EXTRAORDINÁRIO.</span>
      <h1>Onde termina o código e começa a consciência?</h1>
      <p>Um museu para compreender a inteligência que estamos a criar.</p>
    </section>
  );
}

export function PasswordRecoveryPage({ token, onDone }) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const result = await api("/auth/reset-password", {
        method: "POST",
        body: { token, password },
      });
      setMessage(result.mensagem);
      setTimeout(onDone, 900);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="auth-layout">
      <AuthArtwork />
      <section className="auth-form">
        <Eyebrow>SEGURANÇA / RECUPERAÇÃO</Eyebrow>
        <h1>Nova password</h1>
        <p>Escolhe uma nova palavra-passe para voltares a entrar no museu.</p>
        {error && <div className="error-box">{error}</div>}
        {message && <div className="success-box">{message}</div>}
        <form onSubmit={submit}>
          <label>
            Nova password
            <input
              required
              minLength="8"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="primary wide">Guardar password →</button>
        </form>
      </section>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const result = await api("/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setMessage(result.mensagem);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="auth-layout">
      <AuthArtwork />
      <section className="auth-form">
        <Eyebrow>ACESSO / RECUPERAÇÃO</Eyebrow>
        <h1>Esqueceste a password?</h1>
        <p>Enviamos um link seguro para o email associado à tua conta.</p>
        {error && <div className="error-box">{error}</div>}
        {message && <div className="success-box">{message}</div>}
        <form onSubmit={submit}>
          <label>
            Email
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button className="primary wide">Enviar link →</button>
        </form>
      </section>
    </div>
  );
}
