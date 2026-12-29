import {
  imageUrl,
  fallbackImageOnError,
  validHttpUrl,
  documentUrl,
} from "../../../../components/common/imageUrl";
import { fetchFile } from "../../../../services/api";
import QRCode from "react-qr-code";
import { downloadQR } from "../../../../components/common/downloadQR";
import "./GuideContent.css";

function abrirDocumentoDeRascunho(event, url, token) {
  event.preventDefault();
  const tab = window.open("about:blank", "_blank");
  if (!tab) {
    window.alert("Permite a abertura de uma nova janela para consultar o PDF.");
    return;
  }
  tab.opener = null;
  fetchFile(url, { token })
    .then((file) => {
      const objectUrl = URL.createObjectURL(file);
      tab.location.href = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    })
    .catch((error) => {
      tab.close();
      window.alert(error.message);
    });
}

export function PointCard({ point, onVisit, onOpen, visited = false, visitStarted = false }) {
  const qrUrl = point.qrToken
    ? `${window.location.origin}/#qr-point=${encodeURIComponent(point.qrToken)}`
    : "";
  const qrId = `guide-point-qr-${point._id}`;
  return (
    <article className="content-card guide-content-card">
      <img
        className="guide-card-image"
        src={imageUrl(point.imagem)}
        alt={point.titulo}
        onError={fallbackImageOnError}
      />
      <h3>{point.titulo}</h3>
      <p>{point.descricao}</p>
      <small>
        {point.sala?.nome || "Coleção"} · {point.categoria}
      </small>
      <div className="card-actions">
        <button className="secondary" onClick={onOpen}>
          Ver detalhe →
        </button>
        <button
          className={visited ? "secondary" : "primary"}
          disabled={visited}
          onClick={() => onVisit(point)}
        >
          {visited
            ? "Já visitado"
            : visitStarted
              ? "Marcar como visitado"
              : "Iniciar visita e marcar"}
        </button>
      </div>
      <p className={`guide-point-visit-state ${visited ? "visited" : ""}`}>
        {visited ? "✓ Este ponto já faz parte da tua visita." : "○ Ainda por visitar"}
      </p>
      {qrUrl && (
        <div className="guide-point-qr">
          <div>
            <strong>QR deste ponto</strong>
            <small>Abre diretamente esta informação no guia.</small>
            <button
              className="secondary"
              type="button"
              onClick={() => downloadQR("png", `qr-${(point.titulo || "ponto").replace(/[^\p{L}\p{N}-]+/gu, "-")}.png`, qrId).catch((err) => window.alert(err.message))}
            >
              Descarregar QR
            </button>
          </div>
          <QRCode id={qrId} value={qrUrl} size={104} />
        </div>
      )}
    </article>
  );
}

export function PointDetail({
  point,
  layout,
  onBack,
  onVisit,
  preview = false,
  token,
  visited = false,
  visitStarted = false,
}) {
  const visible = new Set(layout?.secoesAtivas || []);
  const storedVideo =
    typeof point.video === "string" &&
    point.video.startsWith("/videos/");
  const externalVideo = validHttpUrl(point.video);
  const sections = layout?.ordemSecoes
    ? [...layout.ordemSecoes]
    : ["descricao", "galeria", "video", "documentos"];
  const hasImage = Boolean(point.imagem);
  const imageSource = imageUrl(point.imagem);
  if (storedVideo && !sections.includes("video")) sections.push("video");
  return (
    <article
      className={`point-detail guide-point-detail ${layout?.modelo || "imagem-destaque"}`}
    >
      {!preview && (
        <button type="button" className="back-link" onClick={onBack}>
          ← Voltar aos pontos
        </button>
      )}
      <h1 className="point-detail-title">{point.titulo}</h1>
      <figure
        className={`point-detail-visual ${hasImage ? "" : "placeholder"}`}
      >
        <img
          className="point-detail-image"
          src={imageSource}
          alt={hasImage ? point.titulo : "Imagem de referência do Ultron Core"}
          onError={fallbackImageOnError}
        />
        {!hasImage && <figcaption>Imagem de referência do museu</figcaption>}
      </figure>
      {sections.map((section) => {
        if (section === "descricao")
          return (
            <section key={section}>
              <h2>
                {layout?.modelo === "imagem-texto"
                  ? "Sobre este ponto"
                  : "Uma história para descobrir"}
              </h2>
              <p>{point.descricao}</p>
            </section>
          );
        if (
          section === "video" &&
          (storedVideo || ((visible.has(section) || !layout) && externalVideo))
        )
          return storedVideo ? (
            <section key={section} className="point-detail-video-section">
              <h2>Vídeo</h2>
              <video
                className="point-detail-video"
                controls
                preload="metadata"
                src={imageUrl(point.video)}
              >
                O teu navegador não suporta a reprodução deste vídeo.
              </video>
            </section>
          ) : (
            <p key={section}>
              <a href={externalVideo} target="_blank" rel="noreferrer">
                Ver vídeo sobre este ponto ↗
              </a>
            </p>
          );
        if (
          section === "documentos" &&
          visible.has(section) &&
          point.documentos?.some((url) => documentUrl(url, point._id, preview))
        )
          return (
            <section key={section}>
              <h2>Documentos</h2>
              {point.documentos.filter((url) => documentUrl(url, point._id, preview)).map((url) => (
                <p key={url}>
                  <a
                    href={documentUrl(url, point._id, preview)}
                    onClick={preview && url.startsWith("/documents/points/")
                      ? (event) => abrirDocumentoDeRascunho(event, documentUrl(url, point._id, true), token)
                      : undefined}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir documento PDF ↗
                  </a>
                </p>
              ))}
            </section>
          );
        if (section === "galeria" && visible.has(section) && point.imagem)
          return (
            <p key={section}>
              <a href={imageSource} target="_blank" rel="noreferrer">
                Abrir imagem ↗
              </a>
            </p>
          );
        return null;
      })}
      <p className="muted">
        {point.sala?.nome || "Museu"} · {point.categoria}
      </p>
      {!preview && (
        <div className="guide-point-detail-actions">
          <p className={`guide-point-visit-state ${visited ? "visited" : ""}`}>
            {visited ? "✓ Este ponto já foi visitado." : "○ Este ponto ainda não foi visitado."}
          </p>
          <button
            type="button"
            className={visited ? "secondary" : "primary"}
            disabled={visited}
            onClick={() => onVisit(point)}
          >
            {visited
              ? "Já visitado"
              : visitStarted
                ? "Marcar como visitado"
                : "Iniciar visita e marcar"}
          </button>
        </div>
      )}
    </article>
  );
}
