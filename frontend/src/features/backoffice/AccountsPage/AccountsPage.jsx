import { useEffect, useState } from 'react'
import Eyebrow from '../../common/Eyebrow'
import { api } from '../../../services/api'
import { imageUrl, fallbackImageOnError } from '../../common/imageUrl'
import './AccountsPage.css'

function AccountsPage({ token, notify }) {
  const [accounts, setAccounts] = useState([])
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ nome: '', email: '', password: '', role: 'utilizador' })
  async function load() {
    try {
      const data = await api('/admin/users?pagina=1&limite=100', { token })
      setAccounts(data.utilizadores || [])
    } catch (err) { setError(err.message) }
  }
  useEffect(() => {
    let active = true
    api('/admin/users?pagina=1&limite=100', { token }).then((data) => {
      if (active) setAccounts(data.utilizadores || [])
    }).catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [token])
  async function update(account, action, body) {
    try {
      await api(`/admin/users/${account._id}/${action}`, { token, method: 'PATCH', body })
      notify('Conta atualizada.')
      load()
    } catch (err) { setError(err.message) }
  }
  async function createAccount(event) {
    event.preventDefault()
    try { await api('/admin/users', { token, method: 'POST', body: form }); setCreating(false); setForm({ nome: '', email: '', password: '', role: 'utilizador' }); notify('Conta criada com sucesso.'); load() } catch (err) { setError(err.message) }
  }
  return <section className="page accounts-page"><Eyebrow>ADMINISTRAÇÃO</Eyebrow><div className="page-heading"><div><h1>Contas e aprovação</h1><p>Aprove pedidos de registo, altere perfis e gira o acesso ao backoffice.</p></div><button className="primary" onClick={() => setCreating((value) => !value)}>{creating ? 'Cancelar' : '+ Criar conta'}</button></div>{error && <div className="error-box">{error}</div>}{creating && <form className="stack-form panel account-create" onSubmit={createAccount}><label>Nome<input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label><label>Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password inicial<input required type="password" minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label><label>Perfil<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="utilizador">Utilizador</option><option value="gestor">Gestor</option><option value="administrador">Administrador</option></select></label><button className="primary">Criar conta ativa</button></form>}<div className="panel table-wrap" role="region" aria-label="Tabela de administração" tabIndex="0"><p className="table-scroll-hint">Em ecrãs pequenos, desliza a tabela para veres todas as colunas.</p><table><thead><tr><th>Fotografia</th><th>Nome</th><th>Username</th><th>Email</th><th>Perfil</th><th>Estado</th><th>Ações</th></tr></thead><tbody>{accounts.map((account) => <tr key={account._id}><td><img className="account-thumbnail" src={imageUrl(account.fotoPerfil)} alt={`Fotografia de ${account.nome}`} onError={fallbackImageOnError} /></td><td>{account.nome}</td><td>{account.username || '—'}</td><td>{account.email}</td><td>{account.role?.nome || '—'}</td><td>{account.estado}</td><td className="actions">{account.estado === 'pendente' ? <><button className="small-button" onClick={() => update(account, 'aprovar')}>Aprovar</button><button className="small-button danger-text" onClick={() => update(account, 'rejeitar')}>Rejeitar</button></> : <><select aria-label={`Perfil de ${account.nome}`} value={account.role?.nome || 'utilizador'} onChange={(e) => update(account, 'role', { role: e.target.value })}><option value="utilizador">Utilizador</option><option value="gestor">Gestor</option><option value="administrador">Administrador</option></select>{account.estado === 'ativo' ? <button className="small-button" onClick={() => update(account, 'desativar')}>Desativar</button> : <button className="small-button" onClick={() => update(account, 'reativar')}>Reativar</button>}</>}</td></tr>)}</tbody></table>{!accounts.length && <p className="empty-state">Não existem contas para apresentar.</p>}</div></section>
}

export { AccountsPage }
