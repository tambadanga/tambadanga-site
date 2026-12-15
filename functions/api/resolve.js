// Resolve links curtos de afiliado (a.co, amzn.to, meli.la, s.shopee...)
// seguindo redirects server-side. Allowlist estrita: sem open redirect.
const ALLOWED = [
  "a.co", "amzn.to", "amzn.com", "amazon.com.br",
  "meli.la", "mercadolivre.com", "mercadolivre.com.br", "mercadolibre.com.br",
  "s.shopee.com.br", "shope.ee", "shp.ee", "shopee.com.br",
];
const OWN_ORIGIN = "https://tambadanga.pages.dev";

function allowedHost(host) {
  host = host.toLowerCase();
  return ALLOWED.some((d) => host === d || host.endsWith("." + d));
}
function json(body, status, origin) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

export async function onRequestGet({ request }) {
  // CORS aberto de propósito: o Promo Bot também roda fora do pages.dev
  // (ex.: link muse.ai) e precisa chamar esta API absoluta. Seguro porque
  // é GET sem credenciais, hosts em allowlist estrita a cada redirect e a
  // resposta é só a URL final — não é open redirect nem proxy de conteúdo.
  const corsOrigin = "*";
  const raw = new URL(request.url).searchParams.get("url");
  let current;
  try { current = new URL(raw); } catch { return json({ error: "invalid_url" }, 400, corsOrigin); }
  if (current.protocol !== "https:" && current.protocol !== "http:") {
    return json({ error: "invalid_url" }, 400, corsOrigin);
  }
  if (!allowedHost(current.hostname)) return json({ error: "host_not_allowed" }, 400, corsOrigin);

  const deadline = Date.now() + 8000;
  for (let hop = 0; hop < 10; hop++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return json({ error: "timeout" }, 504, corsOrigin);
    let resp;
    try {
      resp = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(remaining),
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "pt-BR,pt;q=0.9",
        },
      });
    } catch (e) {
      return json({ error: "fetch_failed", detail: String(e && e.name || e) }, 502, corsOrigin);
    }
    const location = resp.headers.get("Location");
    if (resp.status >= 300 && resp.status < 400 && location) {
      let next;
      try { next = new URL(location, current.href); } catch { return json({ error: "bad_redirect" }, 502, corsOrigin); }
      if (!allowedHost(next.hostname)) return json({ error: "redirect_host_not_allowed", host: next.hostname }, 400, corsOrigin);
      current = next;
      continue;
    }
    // meli.la cai no perfil social do afiliado; o produto vai embutido no HTML
    // como shared_item. Extrai o ID e devolve a URL do anúncio.
    if (/(^|\.)mercadolivre\.com\.br$/.test(current.hostname) && current.pathname.startsWith("/social/")) {
      try {
        const html = (await resp.text()).slice(0, 2000000);
        const m = html.match(/"shared_item":\{"id":"(MLB\d+)"/);
        if (m) {
          return json({ final_url: "https://produto.mercadolivre.com.br/MLB-" + m[1].slice(3), status: resp.status }, 200, corsOrigin);
        }
      } catch {}
      // Sem shared_item = lista social (ex.: /sec de cupons): devolve a lista
      // pro bot trocar matt_word/matt_tool pela tag do Tambadanga.
      return json({ final_url: current.href, status: resp.status }, 200, corsOrigin);
    }
    // br.shp.ee de Shopee Video: expande pra sv.shopee.com.br/share-video,
    // mas o produto ancorado não vem no HTML — sinaliza pro Promo Bot.
    if (current.hostname === "sv.shopee.com.br" && current.pathname.startsWith("/share-video/")) {
      let hint = null;
      try {
        const html = (await resp.text()).slice(0, 500000);
        const pm = html.match(/\/(?:product|opaanlp)\/(\d+)\/(\d+)/);
        if (pm) {
          return json({ final_url: "https://shopee.com.br/product/" + pm[1] + "/" + pm[2], status: resp.status }, 200, corsOrigin);
        }
        const cm = html.match(/"caption":"([^"]+)"/);
        if (cm) hint = cm[1];
      } catch {}
      return json({ error: "shopee_video", final_url: current.href, hint }, 200, corsOrigin);
    }
    // Chegou numa página final (mesmo que 403/503 de anti-bot, a URL expandida vale).
    try { await resp.body?.cancel(); } catch {}
    if (resp.status >= 400 && hop === 0) {
      return json({ error: "upstream_status", status: resp.status, final_url: current.href }, 502, corsOrigin);
    }
    return json({ final_url: current.href, status: resp.status }, 200, corsOrigin);
  }
  return json({ error: "too_many_redirects" }, 502, corsOrigin);
}
