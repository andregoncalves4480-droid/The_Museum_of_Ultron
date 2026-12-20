import { useEffect, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
import { api } from "../../../services/api";
import "./DashboardPage.css";

function DashboardPage({ token }) {
  const [summary, setSummary] = useState(null);
  const [evolution, setEvolution] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState({
    dataInicio: "",
    dataFim: "",
    agrupamento: "dia",
  });
  const query = new URLSearchParams(
    Object.entries(period).filter(([, value]) => value),
  );
  const queryString = query.toString();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reflect the start of a new dashboard request.
    setLoading(true);
    Promise.all([
      api(`/dashboard/resumo${queryString ? `?${queryString}` : ""}`, {
        token,
      }),
      api(
        `/dashboard/evolucao${queryString ? `?${queryString}` : "?agrupamento=dia"}`,
        { token },
      ),
    ])
      .then(([a, b]) => {
        setSummary(a);
        setEvolution(b.evolucao || []);
        setError("");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token, queryString]);
  const stats = summary
    ? [
        ["Visitas iniciadas", summary.visitas, "visitas"],
        ["Percursos concluídos", summary.percursosConcluidos, "conclusões"],
        ["Respostas de satisfação", summary.satisfacao.total, "respostas"],
        [
          "Encomendas",
          summary.encomendas.total,
          `${summary.encomendas.faturacao.toFixed(2)} € em artigos`,
        ],
        [
          "Satisfação média",
          `${summary.satisfacao.mediaGeral.toFixed(1)} / 5`,
          "classificação geral",
        ],
      ]
    : [];
  const maximum = Math.max(1, ...evolution.map((item) => item.visitas));
  return (
    <section className="page dashboard-page">
      <UltronSaving active={loading} message="A carregar o painel…" />
      <Eyebrow>VISÃO GERAL / ULTRON CORE</Eyebrow>
      <div className="page-heading">
        <div>
          <h1>O museu, em perspetiva.</h1>
          <p>Uma perspetiva sobre quem nos visita. Dados de demonstração.</p>
        </div>
        <div className="dashboard-filters">
          <label>
            De
            <input
              type="date"
              value={period.dataInicio}
              onChange={(e) =>
                setPeriod({ ...period, dataInicio: e.target.value })
              }
            />
          </label>
          <label>
            Até
            <input
              type="date"
              value={period.dataFim}
              onChange={(e) =>
                setPeriod({ ...period, dataFim: e.target.value })
              }
            />
          </label>
          <label>
            Intervalo
            <select
              value={period.agrupamento}
              onChange={(e) =>
                setPeriod({ ...period, agrupamento: e.target.value })
              }
            >
              <option value="dia">Dia</option>
              <option value="semana">Semana</option>
              <option value="mes">Mês</option>
            </select>
          </label>
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="stat-grid">
        {stats.map(([label, value, detail]) => (
          <article className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{value ?? "—"}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <article className="panel chart-panel">
          <h2>Uma semana no museu</h2>
          <p>Visitas iniciadas no período selecionado</p>
          <div className="bar-chart">
            {evolution.slice(-7).map((item) => (
              <div key={item.periodo} className="bar-column">
                <span>{item.visitas}</span>
                <i
                  style={{
                    height: `${Math.max(4, (item.visitas / maximum) * 100)}%`,
                  }}
                />
                <small>{item.periodo.slice(-2)}</small>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <h2>Acontece agora</h2>
          <p>Resumo atualizado a partir da atividade do museu.</p>
          <p className="callout-line">
            ● {summary?.encomendas.pagas || 0} encomendas confirmadas
          </p>
          <p className="muted">
            {summary?.satisfacao.total || 0} respostas de satisfação registadas
          </p>
        </article>
      </div>
      <footer>
        ULTRON CORE — MUSEU DA INTELIGÊNCIA ARTIFICIAL{" "}
        <span>Dados carregados da API</span>
      </footer>
    </section>
  );
}

export { DashboardPage };
