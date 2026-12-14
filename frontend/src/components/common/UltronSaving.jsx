import "./UltronSaving.css";

function UltronSaving({ active, message }) {
  if (!active) return null;

  return (
    <div
      className="ultron-saving"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="ultron-saving-card">
        <div className="ultron-saving-orbit" aria-hidden="true">
          <span className="ultron-saving-orbit-ring" />
          <span className="ultron-saving-core">
            <img src="/Ultron%20Core.jpeg" alt="" />
          </span>
          <span className="ultron-saving-scan" />
        </div>
        <strong>{message || "A guardar alterações…"}</strong>
        <span className="ultron-saving-hint">
          Aguarda um momento e não voltes a carregar.
        </span>
      </div>
    </div>
  );
}

export { UltronSaving };
