import {
  imageUrl,
  fallbackImageOnError,
} from "../../../../components/common/imageUrl";
import "./RoomsSection.css";

export function RoomsSection({ rooms, loading, onOpenRoom }) {
  return (
    <div className="card-list rooms-section">
      {rooms.map((room) => (
        <article className="content-card" key={room._id}>
          <img
            className="guide-card-image"
            src={imageUrl(room.imagem)}
            alt={room.nome}
            onError={fallbackImageOnError}
          />
          <h3>{room.nome}</h3>
          <p>{room.descricao}</p>
          <small>{room.piso ? `Piso ${room.piso}` : "Museu Ultron Core"}</small>
          <button className="secondary" onClick={() => onOpenRoom(room._id)}>
            Explorar sala →
          </button>
        </article>
      ))}
      {!loading && !rooms.length && (
        <p className="muted">Ainda não há salas publicadas.</p>
      )}
    </div>
  );
}
