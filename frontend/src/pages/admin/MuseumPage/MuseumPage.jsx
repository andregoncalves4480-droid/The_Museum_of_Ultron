import { useEffect, useState } from "react";
import Eyebrow from "../../../components/common/Eyebrow";
import { UltronSaving } from "../../../components/common/UltronSaving";
import { readImageFile } from "../../../components/common/readImageFile";
import {
  imageUrl,
  fallbackImageOnError,
} from "../../../components/common/imageUrl";
import { api } from "../../../services/api";
import "./MuseumPage.css";

function MuseumPage({ token, notify }) {
  const [museum, setMuseum] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api("/museum", { token })
      .then((data) => setMuseum(data.configuracao || data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);
  async function save(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/museum", { token, method: "PUT", body: museum });
      notify("Configuração do museu atualizada.");
    } catch (err) {
      setError(err.message);
    }
  }
  async function selectImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const base64image = await readImageFile(file);
      setMuseum((current) => ({ ...current, base64image }));
      setError("");
    } catch (err) {
      setError(err.message);
      event.target.value = "";
    }
  }
  return (
    <section className="page narrow museum-page">
      <UltronSaving active={loading} message="A carregar a configuração…" />
      <Eyebrow>ADMINISTRAÇÃO</Eyebrow>
      <h1>Configuração do museu</h1>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <form className="stack-form" onSubmit={save}>
        {[
          ["nome", "Nome"],
          ["descricao", "Descrição"],
          ["morada", "Morada"],
          ["telefone", "Telefone"],
          ["email", "Email"],
          ["website", "Website"],
          ["horario", "Horário"],
          ["precoEntrada", "Preço de entrada (€)"],
          ["imagem", "Imagem (URL ou caminho)"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            {key === "descricao" || key === "horario" ? (
              <textarea
                value={museum[key] || ""}
                onChange={(e) =>
                  setMuseum({ ...museum, [key]: e.target.value })
                }
              />
            ) : (
              <input
                type={
                  key === "email"
                    ? "email"
                    : key === "precoEntrada"
                      ? "number"
                      : "text"
                }
                value={museum[key] ?? ""}
                onChange={(e) =>
                  setMuseum({
                    ...museum,
                    [key]:
                      key === "precoEntrada"
                        ? Number(e.target.value)
                        : e.target.value,
                  })
                }
              />
            )}
          </label>
        ))}
        <label>
          Carregar imagem
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={selectImage}
          />
          <small>PNG, JPEG ou WebP · máximo 8 MB</small>
        </label>
        {(museum.base64image || museum.imagem) && (
          <img
            className="image-upload-preview"
            src={imageUrl(museum.base64image || museum.imagem)}
            alt="Pré-visualização da imagem do museu"
            onError={fallbackImageOnError}
          />
        )}
        <button className="primary">Guardar configuração</button>
      </form>
    </section>
  );
}

export { MuseumPage };
