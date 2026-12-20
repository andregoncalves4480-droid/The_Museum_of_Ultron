import { useEffect, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
import { api } from "../../../services/api";
import "./SatisfactionPage.css";

function SatisfactionPage({ token }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    avaliacaoGeral: "",
    dataInicio: "",
    dataFim: "",
    pesquisa: "",
  });
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ pagina: String(page), limite: "10" });
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const queryString = query.toString();
  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reflect filter-driven request state.
    setLoading(true);
    api(`/satisfaction?${queryString}`, { token })
      .then((data) => {
        if (active) setRows(data.avaliacoes || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryString, token]);
  return (
    <section className="page satisfaction-page">
      <UltronSaving active={loading} message="A carregar avaliações…" />
      <Eyebrow>GESTÃO</Eyebrow>
      <h1>Respostas de satisfação</h1>
      <p>
        Pesquise comentários e filtre as avaliações por classificação e período.
      </p>
      {error && <div className="error-box">{error}</div>}
      <div className="filter-grid satisfaction-filters">
        <label>
          Classificação
          <select
            value={filters.avaliacaoGeral}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, avaliacaoGeral: e.target.value });
            }}
          >
            <option value="">Todas</option>
            {[5, 4, 3, 2, 1].map((score) => (
              <option key={score} value={score}>
                {score} / 5
              </option>
            ))}
          </select>
        </label>
        <label>
          Desde
          <input
            type="date"
            value={filters.dataInicio}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, dataInicio: e.target.value });
            }}
          />
        </label>
        <label>
          Até
          <input
            type="date"
            value={filters.dataFim}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, dataFim: e.target.value });
            }}
          />
        </label>
        <label>
          Pesquisar comentário
          <input
            value={filters.pesquisa}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, pesquisa: e.target.value });
            }}
          />
        </label>
      </div>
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
              <th>Classificação</th>
              <th>Clareza</th>
              <th>Comentário</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                <td>{row.avaliacaoGeral} / 5</td>
                <td>{row.clarezaInformacao} / 5</td>
                <td>{row.comentario || "—"}</td>
                <td>{new Date(row.createdAt).toLocaleDateString("pt-PT")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="empty-state">
            Não existem respostas para estes filtros.
          </p>
        )}
      </div>
    </section>
  );
}

export { SatisfactionPage };
