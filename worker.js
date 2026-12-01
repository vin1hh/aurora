// Worker do Aurora: trata /api/news (RSS do Google Notícias pelo servidor) e /api/chat
// (assistente de IA via Workers AI, sem chave de API). O resto é servido como arquivo estático.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/news' && request.method === 'GET') return news(url);
    if (url.pathname === '/api/chat') return chat(request, env);
    return env.ASSETS.fetch(request);
  },
};

async function news(url) {
  const p = url.searchParams;
  const q = (p.get('q') || '').slice(0, 300);
  if (!q) return new Response('q obrigatório', { status: 400 });
  const u = new URL('https://news.google.com/rss/search');
  u.searchParams.set('q', q);
  for (const k of ['hl', 'gl', 'ceid']) {
    const v = (p.get(k) || '').slice(0, 20);
    if (v) u.searchParams.set(k, v);
  }
  let r;
  try {
    r = await fetch(u, {
      headers: { 'user-agent': 'Mozilla/5.0 (Aurora)' },
      cf: { cacheTtl: 600, cacheEverything: true },
    });
  } catch {
    return new Response('feed indisponível', { status: 502 });
  }
  return new Response(r.body, {
    status: r.status,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}

// Modelo do Workers AI usado no assistente. Se a Cloudflare aposentar este modelo,
// troque aqui por outro de texto da lista https://developers.cloudflare.com/workers-ai/models/
const MODELO = '@cf/google/gemma-4-26b-a4b-it';
const PADRAO = 'Você é o assistente pessoal do app Aurora. Responda em português do Brasil, de forma curta, prática e direta.';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

async function chat(request, env) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  // só aceita chamadas feitas pelo próprio site do Aurora
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: 'Origem não permitida.' }, 403);
  if (!env.AI) return json({ error: 'A IA ainda não foi ativada neste servidor.' }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Pedido inválido.' }, 400); }
  const system = String(body.system || PADRAO).slice(0, 4000);
  const msgs = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'Pedido inválido.' }, 400);

  try {
    const out = await env.AI.run(MODELO, {
      messages: [{ role: 'system', content: system }, ...msgs],
      max_tokens: 900,
    });
    let text = out?.choices?.[0]?.message?.content ?? out?.response ?? out?.result?.response ?? '';
    if (Array.isArray(text)) text = text.map((p) => p?.text || '').join('');
    text = String(text).trim();
    if (!text) return json({ error: 'A IA não devolveu resposta. Tente de novo.' }, 502);
    return json({ text });
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/limit|quota|neuron|429|capacity/i.test(m)) return json({ error: 'O limite de uso da IA foi atingido por agora. Tente mais tarde.' }, 429);
    return json({ error: 'Não consegui falar com a IA agora. Tente de novo.' }, 502);
  }
}
