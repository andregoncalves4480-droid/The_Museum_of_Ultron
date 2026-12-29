import { useState } from "react";
import QRCode from "react-qr-code";
import { api } from "../../../services/api";
import Eyebrow from "../../../components/common/Eyebrow";
import { readImageFile } from "../../../components/common/readImageFile";
import { downloadQR } from "../../../components/common/downloadQR";
import {
  imageUrl,
  fallbackImageOnError,
} from "../../../components/common/imageUrl";
import "./ProfilePage.css";

function ProfilePage({ token, user, notify, onLogout, loggingOut = false }) {
  const [name, setName] = useState(user?.nome || "");
  const [passwords, setPasswords] = useState({
    passwordAtual: "",
    novaPassword: "",
  });
  const [email, setEmail] = useState(user?.email || "");
  const [photo, setPhoto] = useState(user?.fotoPerfil || "");
  const [error, setError] = useState("");
  const [loginQR, setLoginQR] = useState("");
  const [qrExpiry, setQrExpiry] = useState("");
  const [generatingQR, setGeneratingQR] = useState(false);
  const loginUrl = loginQR
    ? `${window.location.origin}/#qr?token=${encodeURIComponent(loginQR)}`
    : "";

  async function generateLoginQR() {
    setError("");
    setGeneratingQR(true);
    try {
      const result = await api("/auth/qr-login/gerar", { token, method: "POST" });
      setLoginQR(result.qrToken);
      setQrExpiry(result.expiresAt);
      notify("QR de início de sessão gerado. É válido durante dois minutos e só pode ser usado uma vez.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingQR(false);
    }
  }
  async function save(event) {
    event.preventDefault();
    try {
      await api("/users/me", { token, method: "PATCH", body: { nome: name } });
      notify("Perfil atualizado.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function uploadPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    const previousPhoto = photo;
    try {
      const base64image = await readImageFile(file);
      setPhoto(base64image);
      const result = await api("/users/me/foto-perfil", {
        token,
        method: "PATCH",
        body: { base64image },
      });
      setPhoto(result.fotoPerfil);
      notify("Fotografia de perfil atualizada.");
    } catch (err) {
      setPhoto(previousPhoto);
      setError(err.message);
      event.target.value = "";
    }
  }
  async function changePassword(event) {
    event.preventDefault();
    try {
      const result = await api("/users/me/password", {
        token,
        method: "PATCH",
        body: passwords,
      });
      setPasswords({ passwordAtual: "", novaPassword: "" });
      notify(result.mensagem || "Password alterada.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function changeEmail(event) {
    event.preventDefault();
    try {
      const result = await api("/users/me/email", {
        token,
        method: "PATCH",
        body: { email },
      });
      notify(result.mensagem);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <section className="page profile-page">
      <Eyebrow>MEU PERFIL / ULTRON CORE</Eyebrow>
      <h1>Meu perfil</h1>
      <div className="profile-columns">
        <section className="panel profile-account">
          <h2>A sua conta</h2>
          <div className="profile-photo">
            <img
              src={imageUrl(photo)}
              onError={fallbackImageOnError}
              alt="Fotografia de perfil"
            />
            <label>
              Fotografia de perfil
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={uploadPhoto}
              />
              <small>PNG, JPEG ou WebP · máximo 8 MB</small>
            </label>
          </div>
          <p>
            {user?.role} · {user?.email}
          </p>
          {error && (
            <div className="error-box" role="alert">
              {error}
            </div>
          )}
          <form className="stack-form" onSubmit={save}>
            <label>
              Nome completo
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="primary">Guardar alterações</button>
          </form>
          <form className="stack-form" onSubmit={changeEmail} style={{ marginTop: "2rem" }}>
            <label>
              Novo email
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <small>Enviaremos a confirmação para o email atual.</small>
            <button className="secondary">Pedir alteração de email</button>
          </form>
          <hr className="form-divider" />
          <button
            className="secondary"
            type="button"
            disabled={loggingOut}
            onClick={onLogout}
          >
            {loggingOut ? "A terminar sessão…" : "Terminar sessão"}
          </button>
        </section>
        <section className="panel profile-password">
          <h2>Alterar password</h2>
          <form className="stack-form" onSubmit={changePassword}>
            <label>
              Password atual
              <input
                required
                type="password"
                autoComplete="current-password"
                value={passwords.passwordAtual}
                onChange={(e) =>
                  setPasswords({ ...passwords, passwordAtual: e.target.value })
                }
              />
            </label>
            <label>
              Nova password
              <input
                required
                minLength="8"
                type="password"
                autoComplete="new-password"
                value={passwords.novaPassword}
                onChange={(e) =>
                  setPasswords({ ...passwords, novaPassword: e.target.value })
                }
              />
            </label>
            <button className="primary">Atualizar password</button>
          </form>
        </section>
        <section className="panel profile-login-qr">
          <h2>Iniciar sessão com QR</h2>
          <p>Gera um código para iniciar sessão noutro dispositivo. Cada código pode ser usado uma vez e expira ao fim de dois minutos.</p>
          <button className="primary" type="button" disabled={generatingQR} onClick={generateLoginQR}>
            {generatingQR ? "A gerar…" : loginQR ? "Gerar novo QR" : "Gerar QR de início de sessão"}
          </button>
          {loginQR && (
            <div className="profile-qr-result">
              <QRCode id="profile-login-qr" value={loginUrl} size={192} />
              <small>Válido até {new Date(qrExpiry).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })} · utilização única</small>
              <div className="profile-qr-actions">
                <button className="secondary" type="button" onClick={() => downloadQR("png", "qr-inicio-sessao.png", "profile-login-qr").catch((err) => setError(err.message))}>Descarregar PNG</button>
                <button className="secondary" type="button" onClick={() => downloadQR("svg", "qr-inicio-sessao.svg", "profile-login-qr").catch((err) => setError(err.message))}>Descarregar SVG</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

export { ProfilePage };
