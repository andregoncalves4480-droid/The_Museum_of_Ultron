const nodemailer = require('nodemailer');

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function renderHtml(subject, text) {
    const safeText = escapeHtml(text).replace(/(https?:\/\/[^\s&]+)/g, '<a href="$1" style="color:#c6a7ff;text-decoration:none;font-weight:700">Abrir confirmação</a>');
    return `<!doctype html><html lang="pt"><body style="margin:0;background:#090812;color:#f6f2ff;font-family:Arial,Helvetica,sans-serif"><div style="padding:40px 16px;background:radial-gradient(circle at 50% 0,#35205d 0,#090812 55%)"><div style="max-width:560px;margin:0 auto;background:#13111f;border:1px solid #3c2b64;border-radius:20px;overflow:hidden;box-shadow:0 20px 60px #0008"><div style="padding:28px 32px;border-bottom:1px solid #30234d"><div style="font-size:12px;letter-spacing:3px;color:#b99aff;font-weight:700">ULTRON CORE</div><div style="margin-top:8px;font-size:12px;color:#8f88a8;letter-spacing:1px">MUSEU DA INTELIGÊNCIA ARTIFICIAL</div></div><div style="padding:32px"><div style="display:inline-block;padding:7px 10px;border-radius:999px;background:#2b1d49;color:#c6a7ff;font-size:11px;letter-spacing:1px;font-weight:700">SEGURANÇA DA CONTA</div><h1 style="margin:20px 0 14px;font-size:28px;line-height:1.15;color:#fff">${escapeHtml(subject)}</h1><p style="margin:0;white-space:pre-line;color:#c8c3d8;font-size:15px;line-height:1.7">${safeText}</p></div><div style="padding:20px 32px;background:#0e0c18;color:#77718f;font-size:12px;line-height:1.5">Mensagem automática do Ultron Core. Se não fizeste este pedido, podes ignorar este email.</div></div></div></body></html>`;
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
module.exports = { send };
