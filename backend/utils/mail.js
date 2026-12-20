const nodemailer = require('nodemailer');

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
    return transporter.sendMail({ from: SMTP_FROM, to, subject, text });
}
module.exports = { send };
