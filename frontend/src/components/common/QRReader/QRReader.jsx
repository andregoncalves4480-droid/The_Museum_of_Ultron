import { useEffect, useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import "./QRReader.css";

function QRReader({ onRead }) {
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const hasRead = useRef(false);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function readPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    if (!("BarcodeDetector" in window)) {
      setError(
        "A leitura de fotografias não é suportada neste navegador. Use a câmara ou tente Chrome/Android.",
      );
      return;
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      bitmap.close();
      if (!codes[0]?.rawValue)
        throw new Error("Não foi encontrado um QR Code nessa fotografia.");
      onRead(codes[0].rawValue);
      setError("");
    } catch (err) {
      setError(err.message || "Não foi possível ler a fotografia.");
    }
    event.target.value = "";
  }
  return (
    <section className="qr-reader">
      <Scanner
        constraints={{ facingMode: "environment" }}
        formats={["qr_code"]}
        scanDelay={300}
        onScan={(codes) => {
          if (codes[0]?.rawValue && !hasRead.current) {
            hasRead.current = true;
            Promise.resolve(onRead(codes[0].rawValue))
              .catch(() => {})
              .finally(() => {
                hasRead.current = false;
              });
          }
        }}
        onError={() =>
          setError(
            "Não foi possível aceder à câmara. Permite o acesso nas definições do navegador.",
          )
        }
      />
      <label className="secondary qr-photo">
        Tirar fotografia ou escolher imagem
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={readPhoto}
        />
      </label>
      {preview && (
        <img
          className="image-upload-preview"
          src={preview}
          alt="Pré-visualização da imagem escolhida para ler o QR Code"
        />
      )}
      {error && (
        <p className="error-box" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
export default QRReader;
