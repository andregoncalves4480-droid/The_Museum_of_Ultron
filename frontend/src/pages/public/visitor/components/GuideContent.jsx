import {
  imageUrl,
  fallbackImageOnError,
  validHttpUrl,
} from "../../../../components/common/imageUrl";
import QRCode from "react-qr-code";
import { downloadQR } from "../../../../components/common/downloadQR";
import "./GuideContent.css";

export function PointCard({ point, onVisit, onOpen }) {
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
        <button className="primary" onClick={() => onVisit(point)}>
          Marcar como visitado
        </button>
      </div>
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

export function PointDetail({ point, layout, onBack, onVisit }) {
  const visible = new Set(layout?.secoesAtivas || []);
  const sections = layout?.ordemSecoes || [
    "descricao",
    "galeria",
    "video",
    "documentos",
  ];
  const hasImage = Boolean(point.imagem);
  const imageSource = imageUrl(point.imagem);
  return (
    <article
      className={`point-detail guide-point-detail ${layout?.modelo || "imagem-destaque"}`}
    >
      <button className="back-link" onClick={onBack}>
        ← Voltar aos pontos
      </button>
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
          visible.has(section) &&
          validHttpUrl(point.video)
        )
          return (
            <p key={section}>
              <a
                href={validHttpUrl(point.video)}
                target="_blank"
                rel="noreferrer"
              >
                Ver vídeo sobre este ponto ↗
              </a>
            </p>
          );
        if (
          section === "documentos" &&
          visible.has(section) &&
          point.documentos?.some(validHttpUrl)
        )
          return (
            <section key={section}>
              <h2>Documentos</h2>
              {point.documentos.filter(validHttpUrl).map((url) => (
                <p key={url}>
                  <a href={validHttpUrl(url)} target="_blank" rel="noreferrer">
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
      <button className="primary" onClick={() => onVisit(point)}>
        Marcar como visitado
      </button>
    </article>
  );
}
