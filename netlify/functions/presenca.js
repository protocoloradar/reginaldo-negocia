// Ficha do Programa Presença (página /presenca). Mesmas variáveis da função do contrato:
// BREVO_API_KEY, BREVO_SENDER_EMAIL (obrigatórias); BREVO_LIST_PRESENCA_ID (opcional, lista no Brevo)
// Sem a chave ou sem o remetente, devolve avisado=false e a página cai no Formspree (reserva).
// 27/12/2026: confirmação para o lead com o WhatsApp e aviso em português, texto aprovado pelo Reginaldo.
const json = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (t, n) => String(t == null ? '' : t).trim().slice(0, n);
const minus = (t) => t ? t.charAt(0).toLowerCase() + t.slice(1) : t;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false });
  const key = process.env.BREVO_API_KEY, sender = process.env.BREVO_SENDER_EMAIL;
  if (!key || !sender) return json(200, { ok: false, avisado: false, motivo: 'brevo nao configurado' });
  let d;
  try { d = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false }); }
  // Anti-spam silencioso: campo escondido preenchido = robô. Responde como se tivesse dado certo e não envia nada.
  if (d && d._gotcha) return json(200, { ok: true, enviado: false, avisado: true, qualificado: false });
  const email = cut(d.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false });
  const r = {
    nome: cut(d.nome, 80), whatsapp: cut(d.whatsapp, 20), onde: cut(d.onde, 60), oque: cut(d.oque, 60),
    data: cut(d.data, 40), investimento: cut(d.investimento, 40), canal: cut(d.canal || 'direto', 80),
  };
  // Mesmo filtro da página: só "Não neste momento" vai para a triagem.
  const qualificado = r.investimento !== 'Não neste momento';
  const primeiro = r.nome.split(' ')[0] || '';
  const zap = 'https://wa.me/5511947909315?text=' + encodeURIComponent(
    'PRESENÇA\nReginaldo, tudo bem? Sou ' + (primeiro || r.nome) + '. Preenchi a ficha do Programa Presença.\n\n' +
    'Onde perco espaço: ' + r.onde + '\nO que acontece: ' + r.oque + '\nData marcada: ' + r.data + '\nInvestimento agora: ' + r.investimento);
  const h = { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' };

  const contato = { email, updateEnabled: true, attributes: { FIRSTNAME: primeiro } };
  if (qualificado && process.env.BREVO_LIST_PRESENCA_ID) contato.listIds = [Number(process.env.BREVO_LIST_PRESENCA_ID)];
  try { await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(contato) }); } catch (e) {}

  const botao = (href, txt) => `<p><a href="${href}" style="display:inline-block;background:#C9A84C;color:#091D39;padding:12px 22px;text-decoration:none;font-weight:bold">${txt}</a></p>`;
  const assinatura = `<p>Reginaldo D'Elboux Lourenço<br>Quem decide não diz sim por medo.</p>`;
  const corpo = qualificado
    ? `<p>${esc(primeiro)}, recebi sua ficha. Eu leio pessoalmente.</p>
<p>Você marcou que perde espaço em ${r.onde === 'Outra' ? 'uma situação fora da lista' : esc(minus(r.onde))} e que hoje: “${esc(r.oque)}”. É esse ponto que a gente trabalha no Presença, usando sua situação real como exercício.</p>
<p>O próximo passo é marcar o primeiro encontro pelo WhatsApp. Se você ainda não chamou, toque aqui:</p>${botao(zap, 'Abrir o WhatsApp com a minha ficha')}
${assinatura}`
    : `<p>${esc(primeiro)}, recebi sua ficha. Obrigado pela sinceridade.</p>
<p>Você marcou que agora não é o momento de investir. Tudo bem. Eu leio pessoalmente e, se fizer sentido mais para frente, te chamo no WhatsApp.</p>
<p>Enquanto isso, o Kit de Decisão é gratuito:</p>${botao('https://reginaldonegocia.com.br/kit.html', 'Abrir o Kit de Decisão')}
${assinatura}`;
  let enviado = false, avisado = false;
  try {
    const x = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Reginaldo Negocia' },
      replyTo: { email: process.env.BREVO_REPLY_TO || 'reginaldonegocia@gmail.com', name: 'Reginaldo Negocia' },
      to: [{ email, name: r.nome || undefined }],
      subject: 'Recebi sua ficha do Presença',
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:560px">${corpo}</div>`,
    }) });
    enviado = x.ok;
  } catch (e) {}

  const linhas = [['Nome', r.nome], ['WhatsApp', r.whatsapp], ['E-mail', email], ['Onde perde espaço', r.onde],
    ['O que acontece', r.oque], ['Data marcada', r.data], ['Investimento agora', r.investimento], ['Origem da visita', r.canal]]
    .map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join('<br>');
  const num = r.whatsapp.replace(/\D/g, '');
  try {
    const y = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Site Reginaldo Negocia' },
      replyTo: { email },
      to: [{ email: process.env.BREVO_NOTIFY_TO || 'reginaldonegocia@gmail.com' }],
      subject: `[Presença] ${qualificado ? 'QUALIFICADO' : 'TRIAGEM'} · ${r.nome}`,
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.7">
<p><strong>${qualificado ? 'Qualificado: recebeu o WhatsApp para marcar o primeiro encontro.' : 'Triagem: recebeu o Kit de Decisão; você chama no WhatsApp só se fizer sentido.'}</strong></p>
<p>${linhas}</p>
${num ? `<p><a href="https://wa.me/${num.length <= 11 ? '55' + num : num}">Abrir conversa no WhatsApp</a></p>` : ''}
<p>E-mail de confirmação enviado para a pessoa: ${enviado ? 'sim' : 'não'}</p></div>`,
    }) });
    avisado = y.ok;
  } catch (e) {}
  return json(200, { ok: enviado || avisado, enviado, avisado, qualificado });
};
