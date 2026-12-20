import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { api } from "../../../../services/api";
import Eyebrow from "../../../../components/common/Eyebrow";
import { downloadQR } from "../../../../components/common/downloadQR";
import QRReader from "../../../../components/common/QRReader/QRReader";
import "./QRLoginPage.css";

function QRLoginPage({ token, incomingToken, onLogin }) {
  const [qr, setQr] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const incomingHandled = useRef(false);
  async function generate() {
    try {
      const result = await api("/auth/qr-login/gerar", {
        token,
        method: "POST",
      });
      setQr(result.qrToken);
    } catch (err) {
      setError(err.message);
    }
  }
  async function validate(qrToken) {
    try {
      const result = await api("/auth/qr-login/validar", {
        method: "POST",
        body: { qrToken },
      });
      onLogin(result);
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    if (!incomingToken || incomingHandled.current) return;
    incomingHandled.current = true;
    api("/auth/qr-login/validar", {
      method: "POST",
      body: { qrToken: incomingToken },
    })
      .then(onLogin)
      .catch((err) => setError(err.message));
  }, [incomingToken, onLogin]);
  async function submit(event) {
    event.preventDefault();
    await validate(value);
  }
  async function handleRead(rawValue) {
    let code = rawValue;
    try {
      const url = new URL(rawValue);
      const hash = url.hash.replace(/^#/, "");
      const hashQuery = hash.includes("?")
        ? hash.slice(hash.indexOf("?") + 1)
        : hash.startsWith("token=")
          ? hash
          : "";
      code =
        url.searchParams.get("token") ||
        new URLSearchParams(hashQuery).get("token") ||
        rawValue;
    } catch {
      /* QR pode conter diretamente o token. */
    }
    setReading(false);
    await validate(code);
  }
  const loginUrl = qr
    ? `${window.location.origin}/#qr?token=${encodeURIComponent(qr)}`
    : "";
  return (
    <div className="auth-layout qr-auth-layout">
      <section className="auth-art"><span>HUMANO. ARTIFICIAL. EXTRAORDINÁRIO.</span><h1>Uma sessão. Um gesto.</h1><p>Autoriza este dispositivo com a segurança do teu QR de sessão.</p></section>
      <section className="auth-form qr-auth-form">
      <Eyebrow>ACESSO / SESSÃO SEGURA</Eyebrow>
      <h1>Entrar com QR</h1>
      <p>Leia o QR com a câmara ou carregue uma fotografia do código.</p>
      {error && <div className="error-box">{error}</div>}
      {token && (
        <button className="secondary" onClick={generate}>
          Gerar QR de sessão neste dispositivo
        </button>
      )}
      {qr && (
        <div className="qr-data">
          <div>
            <QRCode id="generated-qr" value={loginUrl} size={180} />
            <p>Válido durante dois minutos e utilizável uma vez.</p>
            <button
              className="secondary"
              onClick={() =>
                downloadQR("png", "qr-sessao.png").catch((err) =>
                  setError(err.message),
                )
              }
            >
              Descarregar PNG
            </button>{" "}
            <button
              className="secondary"
              onClick={() =>
                downloadQR("svg", "qr-sessao.svg").catch((err) =>
                  setError(err.message),
                )
              }
            >
              Descarregar SVG
            </button>
          </div>
          <div>
            <label>
              Ligação de início de sessão
              <input readOnly value={loginUrl} />
            </label>
          </div>
        </div>
      )}
      <button className="secondary" onClick={() => setReading((open) => !open)}>
        {reading ? "Fechar leitor" : "Ler QR com câmara/fotografia"}
      </button>
      {reading && <QRReader onRead={handleRead} />}
      <form className="stack-form" onSubmit={submit}>
        <label>
          Código da sessão
          <input value={value} onChange={(e) => setValue(e.target.value)} />
        </label>
        <button className="primary">Validar código</button>
      </form>
      </section>
    </div>
  );
}

export { QRLoginPage };
