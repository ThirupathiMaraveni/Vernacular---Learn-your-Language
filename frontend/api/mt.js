const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function extractClients5Text(data) {
  if (!Array.isArray(data) || data.length === 0) return "";
  const parts = [];
  for (const item of data) {
    if (typeof item === "string") {
      parts.push(item);
    } else if (Array.isArray(item) && typeof item[0] === "string") {
      parts.push(item[0]);
    }
  }
  return parts.map((p) => p.trim()).filter(Boolean).join(" ").trim();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const q = String((req.method === "POST" ? body.q : req.query.q) || "").trim();
  const sl = String((req.method === "POST" ? body.sl : req.query.sl) || "auto").trim();
  const tl = String((req.method === "POST" ? body.tl : req.query.tl) || "").trim();

  if (!q || !tl) {
    return res.status(400).json({ error: "Missing required parameters: q and tl" });
  }

  const headers = { "User-Agent": USER_AGENT };

  // 1. Google Translate gtx endpoint
  try {
    const url = new URL("https://translate.googleapis.com/translate_a/single");
    url.searchParams.set("client", "gtx");
    url.searchParams.set("sl", sl || "auto");
    url.searchParams.set("tl", tl);
    url.searchParams.set("dt", "t");
    url.searchParams.set("q", q);
    const resp = await fetch(url.toString(), { headers });
    if (resp.ok) {
      const data = await resp.json();
      const chunks = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : [];
      const translated = chunks
        .map((part) => (Array.isArray(part) && typeof part[0] === "string" ? part[0] : ""))
        .join("")
        .trim();
      if (translated) {
        return res.status(200).json({ translatedText: translated, provider: "google-translate" });
      }
    }
  } catch {
    // fall through
  }

  // 2. Google Translate Chrome-extension endpoint
  try {
    const url = new URL("https://clients5.google.com/translate_a/t");
    url.searchParams.set("client", "dict-chrome-ex");
    url.searchParams.set("sl", sl || "auto");
    url.searchParams.set("tl", tl);
    url.searchParams.set("q", q);
    const resp = await fetch(url.toString(), { headers });
    if (resp.ok) {
      const translated = extractClients5Text(await resp.json());
      if (translated) {
        return res.status(200).json({ translatedText: translated, provider: "google-translate" });
      }
    }
  } catch {
    // fall through
  }

  // 3. MyMemory public endpoint
  try {
    const src = sl && sl !== "auto" && sl !== "unknown" ? sl : "en";
    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", q);
    url.searchParams.set("langpair", `${src}|${tl}`);
    url.searchParams.set("de", "vernacular.assistant@gmail.com");
    const resp = await fetch(url.toString(), { headers });
    if (resp.ok) {
      const data = await resp.json();
      const translated = String(data?.responseData?.translatedText || "").trim();
      if (
        data?.responseStatus === 200 &&
        translated &&
        !translated.toUpperCase().includes("MYMEMORY WARNING")
      ) {
        return res.status(200).json({ translatedText: translated, provider: "mymemory-mt" });
      }
    }
  } catch {
    // fall through
  }

  return res.status(502).json({ error: "All public translation endpoints unavailable" });
}
