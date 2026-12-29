import { useEffect, useState } from "react";
import Eyebrow from "../../../../components/common/Eyebrow";
import { api } from "../../../../services/api";
import "../LoginPage/LoginPage.css";
import "./RegistrationConfirmationPage.css";

function RegistrationConfirmationPage({ token, onDone }) {
  const [result, setResult] = useState({ status: "loading", message: "" });

  useEffect(() => {
    let active = true;
    api("/auth/confirm-registration", {
      method: "POST",
      body: { token },
    })
      .then((data) => {
        if (active) setResult({ status: "success", message: data.mensagem });
      })
      .catch((error) => {
        if (active) setResult({ status: "error", message: error.message });
      });
    return () => {
      active = false;
    };
  }, [token]);

  const isSuccess = result.status === "success";
  const isLoading = result.status === "loading";

  return (
    <div className="auth-layout registration-confirmation-layout">
      <section className="auth-art">
        <span>HUMANO. ARTIFICIAL. EXTRAORDINÁRIO.</span>
        <h1>Onde termina o código e começa a consciência?</h1>
        <p>Um museu para compreender a inteligência que estamos a criar.</p>
      </section>
      <section className="auth-form registration-confirmation-content">
        <Eyebrow>CONFIRMAÇÃO DE REGISTO</Eyebrow>
        <h1>
          {isLoading
            ? "A confirmar o teu email…"
            : isSuccess
              ? "Email confirmado"
              : "Não foi possível confirmar o email"}
        </h1>
        <p>
          {isLoading
            ? "Estamos a validar o link enviado para o teu endereço."
            : isSuccess
              ? "O teu pedido está pendente de aprovação. Vais receber um email quando a equipa aceitar ou rejeitar o pedido."
              : result.message}
        </p>
        <button className="primary wide" onClick={onDone} disabled={isLoading}>
          {isLoading ? "A validar…" : "Ir para o login"}
        </button>
      </section>
    </div>
  );
}

export { RegistrationConfirmationPage };
