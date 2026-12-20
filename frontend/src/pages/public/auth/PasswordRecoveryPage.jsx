import { useState } from 'react'
import { api } from '../../../services/api'
import Eyebrow from '../../../components/common/Eyebrow'

export function PasswordRecoveryPage({ token, onDone }) {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault(); setError('')
    try { const result = await api('/auth/reset-password', { method: 'POST', body: { token, password } }); setMessage(result.mensagem); setTimeout(onDone, 900) } catch (err) { setError(err.message) }
  }
  return <div className="auth-layout"><section className="auth-form"><Eyebrow>SEGURANÇA</Eyebrow><h1>Nova password</h1><p>Escolhe uma nova palavra-passe para a tua conta.</p>{error && <div className="error-box">{error}</div>}{message && <div className="success-box">{message}</div>}<form onSubmit={submit}><label>Nova password<input required minLength="8" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label><button className="primary wide">Guardar password</button></form></section></div>
}

export function ForgotPasswordPage({ onBack }) {
  const [email, setEmail] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState('')
  async function submit(event) { event.preventDefault(); setError(''); try { const result = await api('/auth/forgot-password', { method: 'POST', body: { email } }); setMessage(result.mensagem) } catch (err) { setError(err.message) } }
  return <div className="auth-layout"><section className="auth-form"><Eyebrow>RECUPERAR ACESSO</Eyebrow><h1>Esqueceste a password?</h1><p>Enviamos um link seguro para o teu email.</p>{error && <div className="error-box">{error}</div>}{message && <div className="success-box">{message}</div>}<form onSubmit={submit}><label>Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><button className="primary wide">Enviar link</button></form><button className="auth-links" onClick={onBack}>Voltar ao login</button></section></div>
}
