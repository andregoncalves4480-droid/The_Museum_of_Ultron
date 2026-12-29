import { useCallback, useEffect, useRef, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { api, withMutationFeedback } from "../../../services/api";
import {
  imageUrl,
  fallbackImageOnError,
} from "../../../components/common/imageUrl";
import "./AccountsPage.css";

const ACCOUNT_STATE_LABELS = {
  confirmacao_pendente: "A aguardar confirmação",
  pendente: "Pendente de aprovação",
  ativo: "Ativa",
  inativo: "Desativada",
  rejeitado: "Rejeitada",
};

function AccountsPage({ token, notify, currentUserId }) {
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [pendingAccountId, setPendingAccountId] = useState("");
  const pendingAccountRef = useRef(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const creatingRef = useRef(false);
  const [form, setForm] = useState({
    nome: "",
    email: "",
    password: "",
    role: "utilizador",
  });
  const load = useCallback(async () => {
    try {
      const data = await withMutationFeedback(
        "A carregar contas…",
        async () => {
          return api("/admin/users?pagina=1&limite=100", { token });
        },
      );
      setAccounts(data.utilizadores || []);
      setError("");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }, [token]);
  useEffect(() => {
    let active = true;
    api("/admin/users?pagina=1&limite=100", { token })
      .then((data) => {
        if (!active) return;
        setAccounts(data.utilizadores || []);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function update(account, action, body) {
    if (pendingAccountRef.current) return;
    pendingAccountRef.current = true;
    setPendingAccountId(account._id);
    setError("");
    try {
      const refreshed = await withMutationFeedback(
        `A ${action} conta…`,
        async () => {
          await api(`/admin/users/${account._id}/${action}`, {
            token,
            method: "PATCH",
            body,
          });
          return load();
        },
      );
      if (!refreshed) {
        notify(
          "A alteração foi guardada, mas não foi possível atualizar a lista. Recarregue a página.",
        );
        return;
      }

      const successMessages = {
        aprovar: "Conta aprovada.",
        rejeitar: "Conta rejeitada.",
        rever: "Pedido enviado novamente para aprovação.",
        role: "Perfil da conta atualizado.",
        desativar: "Conta desativada.",
        reativar: "Conta reativada.",
      };
      notify(successMessages[action] || "Conta atualizada com sucesso.");
    } catch (err) {
      setError(err.message);
    } finally {
      pendingAccountRef.current = false;
      setPendingAccountId("");
    }
  }

  async function createAccount(event) {
    event.preventDefault();
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreatingAccount(true);
    setError("");
    try {
      await withMutationFeedback("A criar conta…", async () => {
        await api("/admin/users", { token, method: "POST", body: form });
        await load();
      });
      setCreating(false);
      setForm({ nome: "", email: "", password: "", role: "utilizador" });
      notify("Conta criada com sucesso.");
    } catch (err) {
      setError(err.message);
    } finally {
      creatingRef.current = false;
      setCreatingAccount(false);
    }
  }
  return (
    <section className="page accounts-page">
      <Eyebrow>ADMINISTRAÇÃO</Eyebrow>
      <div className="page-heading">
        <div>
          <h1>Contas e aprovação</h1>
          <p>
            Aprove pedidos de registo, altere perfis e gira o acesso ao
            backoffice.
          </p>
        </div>
        <button
          className="primary"
          disabled={creatingAccount}
          onClick={() => setCreating((value) => !value)}
        >
          {creating ? "Cancelar" : "+ Criar conta"}
        </button>
      </div>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {creating && (
        <form
          className="stack-form panel account-create"
          onSubmit={createAccount}
        >
          <label>
            Nome
            <input
              required
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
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
            Password inicial
            <input
              required
              type="password"
              minLength="8"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <label>
            Perfil
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="utilizador">Utilizador</option>
              <option value="gestor">Gestor</option>
              <option value="administrador">Administrador</option>
            </select>
          </label>
          <button className="primary" disabled={creatingAccount}>
            {creatingAccount ? "A criar conta…" : "Criar conta ativa"}
          </button>
        </form>
      )}
      <div
        className="panel table-wrap"
        role="region"
        aria-label="Tabela de administração"
        tabIndex="0"
      >
        <p className="table-scroll-hint">
          Em ecrãs pequenos, desliza a tabela para veres todas as colunas.
        </p>
        <table>
          <thead>
            <tr>
              <th>Fotografia</th>
              <th>Nome</th>
              <th>Username</th>
              <th>Email</th>
              <th>Perfil</th>
              <th>Estado</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((account) => {
              const pending = String(pendingAccountId) === String(account._id);
              const isCurrentUser =
                String(currentUserId || "") === String(account._id);
              return (
                <tr key={account._id}>
                  <td>
                    <img
                      className="account-thumbnail"
                      src={imageUrl(account.fotoPerfil)}
                      alt={`Fotografia de ${account.nome}`}
                      onError={fallbackImageOnError}
                    />
                  </td>
                  <td>{account.nome}</td>
                  <td>{account.username || "—"}</td>
                  <td>{account.email}</td>
                  <td>{account.role?.nome || "—"}</td>
                  <td>
                    <span className={`account-state state-${account.estado}`}>
                      {ACCOUNT_STATE_LABELS[account.estado] || account.estado}
                    </span>
                  </td>
                  <td className="account-actions-cell">
                    <div className="account-actions">
                      {account.estado === "pendente" ? (
                        <>
                          <IconButton
                            icon="approve"
                            label="Aprovar conta"
                            disabled={pending}
                            onClick={() => update(account, "aprovar")}
                          />
                          <IconButton
                            icon="reject"
                            label="Rejeitar pedido"
                            disabled={pending}
                            danger
                            onClick={() => update(account, "rejeitar")}
                          />
                        </>
                      ) : account.estado === "ativo" ||
                        account.estado === "inativo" ? (
                        <>
                          <select
                            aria-label={`Perfil de ${account.nome}`}
                            disabled={pending}
                            value={account.role?.nome || "utilizador"}
                            onChange={(event) =>
                              update(account, "role", {
                                role: event.target.value,
                              })
                            }
                          >
                            <option value="utilizador">Utilizador</option>
                            <option value="gestor">Gestor</option>
                            <option value="administrador">Administrador</option>
                          </select>
                          {account.estado === "ativo" ? (
                            <IconButton
                              icon="deactivate"
                              label={
                                isCurrentUser
                                  ? "Não podes desativar a tua própria conta"
                                  : "Desativar conta"
                              }
                              disabled={pending || isCurrentUser}
                              onClick={() => update(account, "desativar")}
                            />
                          ) : (
                            <IconButton
                              icon="reactivate"
                              label="Reativar conta"
                              disabled={pending}
                              onClick={() => update(account, "reativar")}
                            />
                          )}
                        </>
                      ) : account.estado === "rejeitado" ? (
                        <IconButton
                          icon="review"
                          label="Rever Conta"
                          disabled={pending}
                          onClick={() => update(account, "rever")}
                        />
                      ) : (
                        <span className="account-state-note">
                          A aguardar confirmação do email
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!accounts.length && (
          <p className="empty-state">Não existem contas para apresentar.</p>
        )}
      </div>
    </section>
  );
}

function IconButton({ icon, label, onClick, disabled, danger = false }) {
  const paths = {
    approve: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 2.5 2.5L16 9" />
      </>
    ),
    reject: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6m0-6-6 6" />
      </>
    ),
    review: (
      <>
        <path d="M12 3 5 6v6c0 4.6 3 8.1 7 9 4-.9 7-4.4 7-9V6l-7-3Z" />
        <circle cx="11.5" cy="11.5" r="2.5" />
        <path d="m13.5 13.5 2 2" />
      </>
    ),

    deactivate: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9 8v8m6-8v8" />
      </>
    ),
    reactivate: (
      <>
        <path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4" />
        <path d="M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" />
      </>
    ),
  };
  return (
    <button
      type="button"
      className={`account-icon-button ${danger ? "danger" : ""}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {paths[icon]}
      </svg>
    </button>
  );
}

export { AccountsPage };
