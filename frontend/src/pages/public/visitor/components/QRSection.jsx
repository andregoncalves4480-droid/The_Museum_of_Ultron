import QRReader from "../../../../components/common/QRReader/QRReader";
import "./QRSection.css";
export function QRSection({ onRead }) {
  return (
    <section className="panel qr-section">
      <h2>Abrir um ponto de interesse</h2>
      <p>Aponte a câmara ao QR do museu ou tire uma fotografia ao código.</p>
      <QRReader onRead={onRead} />
    </section>
  );
}
