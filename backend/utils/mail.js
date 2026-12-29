const nodemailer = require('nodemailer');

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderHtml(subject, text) {
    const safeText = escapeHtml(text).replace(/(https?:\/\/[^\s&]+)/g, '<a href="$1" style="color:#ff5b61;text-decoration:none;font-weight:700">ABRIR PROTOCOLO →</a>');
    return `<!doctype html><html lang="pt"><body style="margin:0;background:#080a0d;color:#eef2f4;font-family:Arial,Helvetica,sans-serif"><div style="padding:38px 14px;background:radial-gradient(circle at 50% 0,#4a1118 0,#171015 34%,#080a0d 72%)"><div style="max-width:580px;margin:0 auto;background:linear-gradient(145deg,#20252a,#0d1013);border:1px solid #596168;border-radius:4px;overflow:hidden;box-shadow:0 18px 55px #000c"><div style="height:5px;background:#ef3945"></div><div style="padding:30px 34px;border-bottom:1px solid #3d444a"><div style="text-align:center;font-size:11px;letter-spacing:5px;color:#9da7ad;font-weight:700">ULTRON CORE</div><div style="margin:18px auto 12px;width:42px;height:42px;border-radius:50%;background:#160b0d;border:2px solid #ef3945;box-shadow:0 0 12px #ef3945, inset 0 0 12px #ef3945;text-align:center;line-height:42px;color:#ff7379;font-size:18px">◉</div><div style="text-align:center;color:#ef3945;font-size:10px;letter-spacing:3px;font-weight:700">SECURITY PROTOCOL // ACTIVE</div></div><div style="padding:34px"><div style="display:inline-block;padding:6px 9px;border:1px solid #ef3945;color:#ff7379;font-size:10px;letter-spacing:2px;font-weight:700">ACCOUNT EVENT</div><h1 style="margin:20px 0 16px;font-size:28px;line-height:1.15;color:#fff;letter-spacing:.3px">${escapeHtml(subject)}</h1><p style="margin:0;white-space:pre-line;color:#c4cbd0;font-size:15px;line-height:1.75">${safeText}</p></div><div style="padding:18px 34px;background:#0a0d10;border-top:1px solid #30373c;color:#78838a;font-size:11px;line-height:1.6;letter-spacing:.2px">ULTRON CORE · MUSEU DA INTELIGÊNCIA ARTIFICIAL<br>Se não reconheces este pedido, ignora esta mensagem.</div></div></div></body></html>`;
}

async function send(to, subject, text) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !SMTP_FROM) throw new Error('Configuração SMTP incompleta. Define SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e SMTP_FROM.');
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: Number(SMTP_PORT) === 465,
        connectionTimeout: 30000,
        greetingTimeout: 30000,
        socketTimeout: 30000,
        auth: { user: SMTP_USER, pass: SMTP_PASS.replace(/\s/g, '') }
    });
    return transporter.sendMail({ from: SMTP_FROM, to, subject, text, html: renderHtml(subject, text) });
}

async function notifyAccountStateChange(user) {
    const messages = {
        confirmacao_pendente: {
            label: 'confirmação de email pendente',
            message: 'A tua conta aguarda a confirmação do endereço de email.'
        },
        pendente: {
            label: 'pendente de aprovação',
            message: 'O endereço de email foi confirmado e o pedido aguarda aprovação da equipa.'
        },
        ativo: {
            label: 'ativa',
            message: 'A tua conta está ativa e já podes iniciar sessão.'
        },
        inativo: {
            label: 'desativada',
            message: 'O acesso à tua conta foi desativado.'
        },
        rejeitado: {
            label: 'pedido rejeitado',
            message: 'O pedido de criação da tua conta foi rejeitado.'
        }
    };
    const estado = messages[user.estado];
    if (!estado || !user.email) return false;

    const subject = `Atualização do estado da conta: ${estado.label}`;
    const text = `Olá ${user.nome || ''},\n\n${estado.message}\n\nSe não reconheces esta alteração, contacta a equipa do museu.`;

    try {
        await send(user.email, subject, text);
        return true;
    } catch (error) {
        console.error('Não foi possível enviar a notificação do estado da conta:', error.message);
        return false;
    }
}

module.exports = { send, notifyAccountStateChange };
