import { useEffect, useState } from 'react'
import Eyebrow from '../../common/Eyebrow'
import { api } from '../../../services/api'
import './MuseumPage.css'

function MuseumPage({ token, notify }) {
  const [museum, setMuseum] = useState({})
  const [error, setError] = useState('')
  useEffect(() => { api('/museum', { token }).then((data) => setMuseum(data.configuracao || data)).catch((err) => setError(err.message)) }, [token])
  async function save(event) { event.preventDefault(); try { await api('/museum', { token, method: 'PUT', body: museum }); notify('Configuração do museu atualizada.') } catch (err) { setError(err.message) } }
  return <section className="page narrow museum-page"><Eyebrow>ADMINISTRAÇÃO</Eyebrow><h1>Configuração do museu</h1>{error && <div className="error-box">{error}</div>}<form className="stack-form" onSubmit={save}>{[['nome', 'Nome'], ['descricao', 'Descrição'], ['morada', 'Morada'], ['telefone', 'Telefone'], ['email', 'Email'], ['website', 'Website'], ['horario', 'Horário'], ['precoEntrada', 'Preço de entrada (€)'], ['imagem', 'Imagem (URL ou caminho)']].map(([key, label]) => <label key={key}>{label}{key === 'descricao' || key === 'horario' ? <textarea value={museum[key] || ''} onChange={(e) => setMuseum({ ...museum, [key]: e.target.value })} /> : <input type={key === 'email' ? 'email' : key === 'precoEntrada' ? 'number' : 'text'} value={museum[key] ?? ''} onChange={(e) => setMuseum({ ...museum, [key]: key === 'precoEntrada' ? Number(e.target.value) : e.target.value })} />}</label>)}<label>Carregar imagem (JPEG ou PNG)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => setMuseum((current) => ({ ...current, base64image: reader.result })); reader.readAsDataURL(file) }} /></label><button className="primary">Guardar configuração</button></form></section>
}

export { MuseumPage }
