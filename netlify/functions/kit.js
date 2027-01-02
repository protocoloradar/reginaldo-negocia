// Kit de Decisão por e-mail (Brevo).
// Variáveis na Netlify (Site configuration > Environment variables):
//   BREVO_API_KEY       chave da API do Brevo (obrigatória)
//   BREVO_SENDER_EMAIL  e-mail remetente, do domínio autenticado no Brevo (obrigatória)
//   BREVO_LIST_ID       número da lista do Kit no Brevo (opcional)
// Sem a chave ou sem o remetente, a função não faz nada e o site continua entregando o Kit por download.
const SITE = 'https://reginaldonegocia.com.br';
const json = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false });
  const key = process.env.BREVO_API_KEY, sender = process.env.BREVO_SENDER_EMAIL;
  if (!key || !sender) return json(200, { ok: true, enviado: false, motivo: 'brevo nao configurado' });
  let dados;
  try { dados = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false }); }
  // Anti-spam silencioso: campo escondido preenchido = robô. Responde como se tivesse dado certo e não envia nada.
  if (dados && dados._gotcha) return json(200, { ok: true, enviado: false, avisado: true, qualificado: false });
  const email = String(dados.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return json(400, { ok: false });
  const canal = String(dados.canal || 'direto').slice(0, 80);
  const origem = String(dados.origem || 'kit').slice(0, 40);
  const pagina = String(dados.pagina || '').slice(0, 80);
  const h = { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' };

  const nome = String(dados.nome || '').trim().slice(0, 60);
  const nivel = String(dados.nivel || '').slice(0, 10);
  const contato = { email, updateEnabled: true };
  const listas = [];
  if (process.env.BREVO_LIST_ID) listas.push(Number(process.env.BREVO_LIST_ID));
  // Arena: lista própria para a sequência de 3 e-mails do Código do Não (variável BREVO_LIST_ID_ARENA, opcional)
  if (origem === 'arena' && process.env.BREVO_LIST_ID_ARENA) listas.push(Number(process.env.BREVO_LIST_ID_ARENA));
  if (listas.length) contato.listIds = listas;
  if (nome) contato.attributes = { NOME: nome };
  try {
    const rc = await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(contato) });
    // Se o atributo de nome não existir na conta, grava o contato sem ele
    if (!rc.ok && contato.attributes) { delete contato.attributes; await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(contato) }); }
  } catch (e) {}

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:560px">
<p>${nome ? 'Oi, ' + nome.split(' ')[0].replace(/[<>&]/g, '') + ', tudo bem?' : 'Oi, tudo bem?'}</p>
${origem === 'arena' ? '<p>Você terminou a Arena' + (nivel ? ' com ' + nivel.replace(/[<>&]/g, '') + ' de leitura' : '') + '. Junto com o resultado, fica aqui o seu <strong>Kit de Decisão</strong>, grátis:</p>' : '<p>Aqui está o seu <strong>Kit de Decisão</strong>:</p>'}
<p><a href="${SITE}/kit-v2.pdf" style="display:inline-block;background:#C9A84C;color:#091D39;padding:12px 22px;text-decoration:none;font-weight:bold">Baixar o Kit</a></p>
<p>Uma dica antes de abrir: comece pelo Erro 1. Ele abre com uma cena que eu vivi do lado que decide: quando chegava só uma proposta, eu não tinha preço. Tinha a história que o vendedor contou.</p>
<p>Se você tem uma conversa difícil ou uma negociação nos próximos dias, me chama no WhatsApp escrevendo <strong>KIT</strong> e me conta em poucas linhas o que está em jogo.</p>
<p><a href="https://wa.me/5511947909315?text=KIT%3A%20Baixei%20o%20Kit%20de%20Decis%C3%A3o%20e%20quero%20te%20contar%20uma%20conversa%20que%20estou%20vivendo." style="display:inline-block;border:2px solid #C9A84C;color:#091D39;padding:10px 20px;text-decoration:none;font-weight:bold">Me chamar no WhatsApp</a></p>
<p>Reginaldo D'Elboux Lourenço<br>Quem decide não diz sim por medo.</p>
${origem === 'arena' ? '<p>P.S. Seu resultado mostrou onde você cede. O <strong>Código do Não</strong> tem as 25 frases prontas para não ceder de novo: pedir aumento, barrar reajuste, segurar preço. Só para quem fez a Arena, sai por R$ 97 em vez de R$ 197:</p><p><a href="https://pay.kiwify.com.br/GP7TX1a?utm_source=email&utm_medium=arena-imediato" style="display:inline-block;background:#C9A84C;color:#091D39;padding:12px 22px;text-decoration:none;font-weight:bold">Quero o Código do Não</a></p>' : ''}
</div>`;
  let enviado = false, avisado = false;
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Reginaldo Negocia' },
      replyTo: { email: process.env.BREVO_REPLY_TO || 'reginaldonegocia@gmail.com', name: 'Reginaldo Negocia' },
      to: [{ email }],
      subject: origem === 'arena' ? 'Seu resultado na Arena e o seu Kit de Decisão' : 'Seu Kit de Decisão chegou',
      htmlContent: html,
    }) });
    enviado = r.ok;
  } catch (e) {}

  // Aviso para o Reginaldo (substitui o Formspree no Kit)
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  try {
    const r2 = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Site Reginaldo Negocia' },
      replyTo: { email },
      to: [{ email: process.env.BREVO_NOTIFY_TO || 'reginaldonegocia@gmail.com' }],
      subject: origem === 'arena' ? `[Arena] Novo diagnóstico · via ${canal}` : `[Kit de Decisão] Nova solicitação · via ${canal}`,
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6">
<p><strong>Novo pedido do Kit de Decisão</strong></p>
<p>${nome ? 'Nome: ' + esc(nome) + '<br>' : ''}E-mail: ${esc(email)}<br>${nivel ? 'Resultado na Arena: ' + esc(nivel) + '<br>' : ''}Origem da visita: ${esc(canal)}<br>Formulário: ${esc(origem)}${pagina ? ' (' + esc(pagina) + ')' : ''}<br>Kit enviado por e-mail: ${enviado ? 'sim' : 'não'}</p></div>`,
    }) });
    avisado = r2.ok;
  } catch (e) {}
  return json(200, { ok: enviado || avisado, enviado, avisado });
};
