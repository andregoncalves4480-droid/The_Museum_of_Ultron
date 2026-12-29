import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
import { api, withMutationFeedback } from "../../../services/api";
import { downloadQR } from "../../../components/common/downloadQR";
import { readImageFile } from "../../../components/common/readImageFile";
import {
  imageUrl,
  fallbackImageOnError,
  validHttpUrl,
} from "../../../components/common/imageUrl";
import { getValue, normalizeRows } from "../helpers";
import "./OrdersPage.css";

const ORDER_TRANSITIONS = {
  pago: [
    { estado: "em_preparacao", label: "Em preparação" },
    { estado: "cancelado", label: "Cancelar encomenda" },
  ],
  em_preparacao: [{ estado: "pronto", label: "Pronta para levantamento" }],
  pronto: [{ estado: "concluido", label: "Entregue" }],
};

export function OrdersPage({ resource, token, role, notify }) {
  const sessionToken = token || localStorage.getItem("museu-token");
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    estado: "",
    sala: "",
    categoria: "",
    ordenarPor: "titulo",
    ordem: "asc",
    dataInicio: "",
    dataFim: "",
    avaliacaoGeral: "",
  });
  const [rooms, setRooms] = useState([]);
  const [catalogPoints, setCatalogPoints] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const savingRef = useRef(false);
  const [error, setError] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [qrPointTitle, setQrPointTitle] = useState("");
  const [qrPointId, setQrPointId] = useState("");
  const isPoints = resource.endpoint === "/points-of-interest";
  const isOrders = resource.endpoint === "/orders";
  const isSatisfaction = resource.endpoint === "/satisfaction";
  const needsRooms = resource.fields?.some(([, , type]) => type === "room");
  const needsPoints = resource.fields?.some(([, , type]) =>
    ["point", "points"].includes(type),
  );
  const canPublish = ["administrador", "gestor"].includes(role);
  const loadRooms = useCallback(async () => {
    try {
      const data = await api("/rooms?pagina=1&limite=100", {
        token: sessionToken,
      });
      setRooms(data.salas || []);
    } catch (err) {
      setError(err.message);
    }
  }, [sessionToken]);
  const loadCatalogPoints = useCallback(async () => {
    try {
      const data = await api("/points-of-interest?pagina=1&limite=100", {
        token: sessionToken,
      });
      setCatalogPoints(data.pontos || []);
    } catch (err) {
      setError(err.message);
    }
  }, [sessionToken]);
  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ pagina: String(page), limite: "8" });
    if (search) params.set("pesquisa", search);
    Object.entries(filters).forEach(([key, value]) => {
      if (
        value &&
        ((isPoints &&
          ["estado", "sala", "categoria", "ordenarPor", "ordem"].includes(
            key,
          )) ||
          (isOrders && ["estado", "dataInicio", "dataFim"].includes(key)) ||
          (isSatisfaction &&
            ["avaliacaoGeral", "dataInicio", "dataFim"].includes(key)))
      )
        params.set(key, value);
    });
    try {
      const data = await api(`${resource.endpoint}?${params}`, {
        token: sessionToken,
      });
      setRows(normalizeRows(data, resource.key));
      setTotalPages(data.totalPaginas || 1);
      setError("");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const params = new URLSearchParams({ pagina: String(page), limite: "8" });
    if (search) params.set("pesquisa", search);
    Object.entries(filters).forEach(([key, value]) => {
      if (
        value &&
        ((isPoints &&
          ["estado", "sala", "categoria", "ordenarPor", "ordem"].includes(
            key,
          )) ||
          (isOrders && ["estado", "dataInicio", "dataFim"].includes(key)) ||
          (isSatisfaction &&
            ["avaliacaoGeral", "dataInicio", "dataFim"].includes(key)))
      )
        params.set(key, value);
    });
    api(`${resource.endpoint}?${params}`, { token: sessionToken })
      .then((data) => {
        if (active) {
          setRows(normalizeRows(data, resource.key));
          setTotalPages(data.totalPaginas || 1);
        }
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
  }, [
    resource.endpoint,
    resource.key,
    sessionToken,
    search,
    page,
    filters,
    isPoints,
    isOrders,
    isSatisfaction,
  ]);
  useEffect(() => {
    // These effects load relation options required by the selected resource.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needsRooms) void loadRooms();
  }, [needsRooms, loadRooms]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needsPoints) void loadCatalogPoints();
  }, [needsPoints, loadCatalogPoints]);
  async function save(event) {
    event.preventDefault();
    if (savingRef.current) return;
    setError("");
    try {
      const formValues = { ...form };
      delete formValues._id;
      if (
        resource.endpoint === "/percursos" &&
        !(Array.isArray(formValues.pontosInteresse)
          ? formValues.pontosInteresse.length
          : formValues.pontosInteresse)
      ) {
        setError("Seleciona pelo menos um ponto para o percurso.");
        return;
      }
      savingRef.current = true;
      setSaving(true);
      const values = resource.payload
        ? resource.payload(formValues)
        : formValues;
      const path = resource.endpoint + (form._id ? `/${form._id}` : "");
      const refreshed = await withMutationFeedback(
        "A guardar conteúdo…",
        async () => {
          await api(path, {
            token: sessionToken,
            method: form._id ? "PATCH" : "POST",
            body: values,
          });
          return load();
        },
      );
      setForm(null);
      if (refreshed) notify("Alterações guardadas com sucesso.");
    } catch (err) {
      setError(err.message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function changePublication(row) {
    const published = row.estadoPublicacao === "publicado";
    const route =
      resource.endpoint === "/rooms" || resource.endpoint === "/products"
        ? `/${row._id}/publicacao`
        : `/${row._id}/estado`;
    const body =
      resource.endpoint === "/rooms"
        ? { estadoPublicacao: published ? "rascunho" : "publicado" }
        : { estadoPublicacao: published ? "rascunho" : "publicado" };
    try {
      await withMutationFeedback("A atualizar publicação…", async () => {
        await api(`${resource.endpoint}${route}`, {
          token: sessionToken,
          method: "PATCH",
          body,
        });
        await load();
      });
      notify(published ? "Conteúdo despublicado." : "Conteúdo publicado.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function remove(row) {
    if (!window.confirm("Remover este registo?")) return;
    try {
      await withMutationFeedback("A remover registo…", async () => {
        await api(`${resource.endpoint}/${row._id}`, {
          token: sessionToken,
          method: "DELETE",
        });
        await load();
      });
      notify("Registo removido.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function updateOrder(row, state) {
    const orderId = String(row._id);
    if (updatingOrderId === orderId) return;

    setError("");
    setUpdatingOrderId(orderId);
    try {
      await withMutationFeedback("A atualizar encomenda…", async () => {
        await api(`/orders/${row._id}/estado`, {
          token: sessionToken,
          method: "PATCH",
          body: { estado: state },
        });
        await load();
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  }
  async function generatePointQR(row) {
    try {
      const data = await api(`/points-of-interest/${row._id}/qr`, {
        token: sessionToken,
        method: "POST",
      });
      setQrUrl(
        `${window.location.origin}/#qr-point=${encodeURIComponent(data.qrToken)}`,
      );
      setQrPointTitle(data.ponto?.titulo || row.titulo);
      setQrPointId(row._id);
    } catch (err) {
      setError(err.message);
    }
  }
  async function renewPointQR() {
    if (
      !window.confirm(
        "Ao alterar o QR, os códigos impressos anteriormente deixarão de funcionar. Queres continuar?",
      )
    )
      return;
    try {
      const data = await api(`/points-of-interest/${qrPointId}/qr/renovar`, {
        token: sessionToken,
        method: "POST",
      });
      setQrUrl(
        `${window.location.origin}/#qr-point=${encodeURIComponent(data.qrToken)}`,
      );
      setQrPointTitle(data.ponto?.titulo || qrPointTitle);
      notify(
        "QR do ponto alterado. Os códigos anteriores já não abrem este ponto.",
      );
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="page resource-page orders-page">
      <UltronSaving active={loading} message="A carregar dados…" />
      <Eyebrow>{resource.title.toUpperCase()} / ULTRON CORE</Eyebrow>
      <div className="page-heading">
        <div>
          <h1>{resource.heading || resource.title}</h1>
          <p>
            {resource.description || "Consulte e gira os registos do museu."}
          </p>
        </div>
        {resource.create && (
          <button
            className="primary"
            onClick={() => {
              setError("");
              setForm({});
            }}
          >
            + {resource.action || "Criar registo"}
          </button>
        )}
      </div>
      {error && <div className="error-box">{error}</div>}
      {qrUrl && (
        <div className="qr-data">
          <div>
            <strong>QR permanente · {qrPointTitle}</strong>
            <p>Este código é igual para todos e mantém-se até ser alterado.</p>
            <p>
              <a href={qrUrl}>{qrUrl}</a>
            </p>
            <button
              className="secondary"
              onClick={() =>
                downloadQR("png", "qr-ponto.png").catch((err) =>
                  setError(err.message),
                )
              }
            >
              Descarregar PNG
            </button>{" "}
            <button
              className="secondary"
              onClick={() =>
                downloadQR("svg", "qr-ponto.svg").catch((err) =>
                  setError(err.message),
                )
              }
            >
              Descarregar SVG
            </button>{" "}
            <button className="small-button" onClick={renewPointQR}>
              Alterar QR
            </button>
          </div>
          <div className="qr-preview">
            <QRCode id="generated-qr" value={qrUrl} size={180} />
          </div>
        </div>
      )}
      <div className="filter-row">
        <label>
          Pesquisar
          <input
            placeholder="Título ou descrição"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                setPage(1);
                setSearch(query);
              }
            }}
          />
        </label>
        <button
          className="secondary"
          onClick={() => {
            setPage(1);
            setSearch(query);
          }}
        >
          Pesquisar
        </button>
      </div>
      {isPoints && (
        <div className="filter-grid">
          <label>
            Sala
            <select
              value={filters.sala}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, sala: event.target.value });
              }}
            >
              <option value="">Todas</option>
              {rooms.map((room) => (
                <option value={room._id} key={room._id}>
                  {room.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Estado
            <select
              value={filters.estado}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, estado: event.target.value });
              }}
            >
              <option value="">Todos</option>
              <option value="publicado">Publicado</option>
              <option value="rascunho">Rascunho</option>
            </select>
          </label>
          <label>
            Categoria
            <input
              value={filters.categoria}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, categoria: event.target.value });
              }}
              placeholder="Todas"
            />
          </label>
          <label>
            Ordenar
            <select
              value={`${filters.ordenarPor}:${filters.ordem}`}
              onChange={(event) => {
                const [ordenarPor, ordem] = event.target.value.split(":");
                setFilters({ ...filters, ordenarPor, ordem });
              }}
            >
              <option value="titulo:asc">Título A–Z</option>
              <option value="titulo:desc">Título Z–A</option>
              <option value="data:desc">Mais recentes</option>
              <option value="data:asc">Mais antigos</option>
            </select>
          </label>
        </div>
      )}
      {isOrders && (
        <div className="filter-grid">
          <label>
            Estado
            <select
              value={filters.estado}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, estado: event.target.value });
              }}
            >
              <option value="">Todos</option>
              {[
                "pago",
                "em_preparacao",
                "pronto",
                "concluido",
                "cancelado",
              ].map((state) => (
                <option key={state}>{state}</option>
              ))}
            </select>
          </label>
          <label>
            Desde
            <input
              type="date"
              value={filters.dataInicio || ""}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, dataInicio: event.target.value });
              }}
            />
          </label>
          <label>
            Até
            <input
              type="date"
              value={filters.dataFim || ""}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, dataFim: event.target.value });
              }}
            />
          </label>
        </div>
      )}
      <div
        className="panel table-wrap"
        aria-busy={loading}
        role="region"
        aria-label={`Tabela de ${resource.title}`}
        tabIndex="0"
      >
        <p className="table-scroll-hint">
          Em ecrãs pequenos, desliza a tabela para veres todas as colunas.
        </p>
        <table>
          <thead>
            <tr>
              {resource.columns.map(([, title]) => (
                <th key={title}>{title}</th>
              ))}
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                {resource.columns.map(([key]) => (
                  <td key={key}>
                    {key === "imagem" ? (
                      <img
                        className="resource-thumbnail"
                        src={imageUrl(getValue(row, key))}
                        alt={row.titulo || row.nome || "Imagem do registo"}
                        onError={fallbackImageOnError}
                      />
                    ) : key === "video" && validHttpUrl(getValue(row, key)) ? (
                      <a
                        href={validHttpUrl(getValue(row, key))}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Abrir vídeo
                      </a>
                    ) : (
                      String(getValue(row, key) ?? "—")
                    )}
                  </td>
                ))}
                <td className="actions">
                  {isOrders ? (
                    ORDER_TRANSITIONS[row.estado]?.length ? (
                      <select
                        aria-label={`Alterar estado da encomenda ${row._id}`}
                        value=""
                        disabled={updatingOrderId === String(row._id)}
                        onChange={(event) =>
                          updateOrder(row, event.target.value)
                        }
                      >
                        <option value="" disabled>
                          {updatingOrderId === String(row._id)
                            ? "A atualizar…"
                            : "Alterar estado"}
                        </option>
                        {ORDER_TRANSITIONS[row.estado].map((transition) => (
                          <option
                            key={transition.estado}
                            value={transition.estado}
                          >
                            {transition.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="order-action-note">
                        {row.estado === "concluido" ||
                        row.estado === "cancelado"
                          ? "Estado final"
                          : "Sem transições disponíveis"}
                      </span>
                    )
                  ) : (
                    <>
                      <button
                        className="small-button"
                        onClick={() => {
                          setError("");
                          setForm({
                            ...row,
                            sala: row.sala?._id || row.sala,
                            pontoInteresse:
                              row.pontoInteresse?._id || row.pontoInteresse,
                            pontosInteresse: Array.isArray(row.pontosInteresse)
                              ? row.pontosInteresse
                                  .map((point) => point?._id || point)
                                  .join(",")
                              : row.pontosInteresse,
                            ordemSecoes: Array.isArray(row.ordemSecoes)
                              ? row.ordemSecoes.join(",")
                              : row.ordemSecoes,
                            secoesAtivas: Array.isArray(row.secoesAtivas)
                              ? row.secoesAtivas.join(",")
                              : row.secoesAtivas,
                            documentos: Array.isArray(row.documentos)
                              ? row.documentos.join(",")
                              : row.documentos,
                          });
                        }}
                      >
                        ✎ Editar
                      </button>
                      {isPoints && (
                        <button
                          className="small-button"
                          title="Ver ou gerar QR"
                          onClick={() => generatePointQR(row)}
                        >
                          ▣ QR
                        </button>
                      )}
                      {canPublish && (
                        <button
                          className="small-button"
                          onClick={() => changePublication(row)}
                        >
                          {row.estadoPublicacao === "publicado"
                            ? "◌ Despublicar"
                            : "● Publicar"}
                        </button>
                      )}
                      {canPublish && (
                        <button
                          className="small-button danger-text"
                          onClick={() => remove(row)}
                        >
                          × Remover
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="empty-state">
            Ainda não existem registos para apresentar.
          </p>
        )}
      </div>
      <div className="pagination">
        <span>
          {rows.length} registos · Página {page} de {totalPages}
        </span>
        <div>
          <button
            className="secondary"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            ← Anterior
          </button>
          <button
            className="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Seguinte →
          </button>
        </div>
      </div>
      {form && (
        <div className="modal-backdrop" onClick={() => setForm(null)}>
          <form
            className="edit-modal"
            onSubmit={save}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setForm(null)}
            >
              ×
            </button>
            <Eyebrow>CONTEÚDOS</Eyebrow>
            <h2>{form._id ? "Editar registo" : "Novo registo"}</h2>
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            {resource.fields.map(([key, label, type]) => (
              <label key={key}>
                {label}
                {type === "textarea" ? (
                  <textarea
                    required
                    value={form[key] || ""}
                    onChange={(event) =>
                      setForm({ ...form, [key]: event.target.value })
                    }
                  />
                ) : type === "file" ? (
                  <>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        try {
                          const base64image = await readImageFile(file);
                          setForm((current) => ({
                            ...current,
                            [key]: base64image,
                          }));
                          setError("");
                        } catch (err) {
                          setError(err.message);
                          event.target.value = "";
                        }
                      }}
                    />
                    <small>PNG, JPEG ou WebP · máximo 8 MB</small>
                  </>
                ) : type === "room" ? (
                  <select
                    required
                    value={form[key]?._id || form[key] || ""}
                    onChange={(event) =>
                      setForm({ ...form, [key]: event.target.value })
                    }
                  >
                    <option value="">Escolhe uma sala</option>
                    {rooms.map((room) => (
                      <option key={room._id} value={room._id}>
                        {room.nome}
                      </option>
                    ))}
                  </select>
                ) : type === "point" ? (
                  <select
                    required
                    value={form[key]?._id || form[key] || ""}
                    onChange={(event) =>
                      setForm({ ...form, [key]: event.target.value })
                    }
                  >
                    <option value="">Escolhe um ponto</option>
                    {catalogPoints.map((point) => (
                      <option key={point._id} value={point._id}>
                        {point.titulo}
                      </option>
                    ))}
                  </select>
                ) : type === "points" ? (
                  <PointSequenceField
                    points={catalogPoints}
                    value={form[key]}
                    onChange={(value) => setForm({ ...form, [key]: value })}
                  />
                ) : (
                  <input
                    type={key === "video" ? "url" : "text"}
                    placeholder={key === "video" ? "https://…" : ""}
                    required={
                      key !== "video" &&
                      key !== "documentos" &&
                      key !== "ordemSecoes" &&
                      key !== "secoesAtivas"
                    }
                    value={
                      Array.isArray(form[key])
                        ? form[key].join(", ")
                        : form[key] || ""
                    }
                    onChange={(event) =>
                      setForm({ ...form, [key]: event.target.value })
                    }
                  />
                )}
              </label>
            ))}
            <button className="primary wide" disabled={saving}>
              {saving ? "A guardar…" : "Guardar rascunho"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function PointSequenceField({ points, value, onChange }) {
  const selectedIds = Array.isArray(value)
    ? value.map((point) => point?._id || point)
    : String(value || "")
        .split(",")
        .filter(Boolean);

  function move(index, offset) {
    const destination = index + offset;
    if (destination < 0 || destination >= selectedIds.length) return;
    const reordered = [...selectedIds];
    [reordered[index], reordered[destination]] = [
      reordered[destination],
      reordered[index],
    ];
    onChange(reordered);
  }

  return (
    <div className="point-sequence-field">
      <select
        value=""
        aria-label="Adicionar ponto à sequência"
        onChange={(event) => {
          if (event.target.value && !selectedIds.includes(event.target.value))
            onChange([...selectedIds, event.target.value]);
        }}
      >
        <option value="">Adicionar ponto…</option>
        {points
          .filter((point) => !selectedIds.includes(point._id))
          .map((point) => (
            <option key={point._id} value={point._id}>
              {point.titulo}
            </option>
          ))}
      </select>
      {selectedIds.length > 0 && (
        <ol>
          {selectedIds.map((id, index) => {
            const point = points.find((item) => item._id === id);
            return (
              <li key={`${id}-${index}`}>
                <span>{point?.titulo || `Ponto ${id}`}</span>
                <div>
                  <button
                    type="button"
                    className="sequence-control"
                    aria-label={`Mover ${point?.titulo || "ponto"} para cima`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="sequence-control"
                    aria-label={`Mover ${point?.titulo || "ponto"} para baixo`}
                    disabled={index === selectedIds.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="sequence-remove"
                    aria-label={`Remover ${point?.titulo || "ponto"}`}
                    onClick={() =>
                      onChange(
                        selectedIds.filter(
                          (_, selectedIndex) => selectedIndex !== index,
                        ),
                      )
                    }
                  >
                    Remover
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <small>
        Adiciona os pontos e usa as setas para definir a ordem do percurso.
      </small>
    </div>
  );
}
