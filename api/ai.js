// Vercel serverless function: keeps your Groq API key on the server.
// Tries each model in order and moves on if one is unavailable or retired.
const MODELS = [
  process.env.GROQ_MODEL,
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "openai/gpt-oss-120b",
  "llama-3.3-70b-versatile"
].filter(Boolean);

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GROQ_API_KEY;
  if (!key) return res.status(500).json({ error: "GROQ_API_KEY is not set" });

  const body = req.body || {};
  const system = String(body.system || "");
  const prompt = String(body.prompt || "");
  if (!prompt || prompt.length > 8000 || system.length > 4000) {
    return res.status(400).json({ error: "Bad request" });
  }

  let lastError = "Upstream error";
  for (const model of MODELS) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + key },
        body: JSON.stringify({
          model,
          max_tokens: 2048,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ]
        })
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
        if (text) return res.status(200).json({ text, model });
        lastError = "Empty reply from " + model;
        continue;
      }
      lastError = (model + ": " + ((j.error && (j.error.message || j.error)) || "HTTP " + r.status));
      if (r.status === 401) return res.status(401).json({ error: "Invalid Groq API key" });
      if (r.status === 429) return res.status(429).json({ error: lastError });
      // 400/404/410 etc: model problem, try the next one
    } catch (e) {
      lastError = model + ": network error";
    }
  }
  return res.status(502).json({ error: lastError });
};
// Vercel serverless function: keeps your xAI API key on the server.
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.XAI_API_KEY;
  if (!key) return res.status(500).json({ error: "XAI_API_KEY is not set" });

  const body = req.body || {};
  const system = String(body.system || "");
  const prompt = String(body.prompt || "");
  if (!prompt || prompt.length > 8000 || system.length > 4000) {
    return res.status(400).json({ error: "Bad request" });
  }

  try {
    const r = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key
      },
      body: JSON.stringify({
        model: process.env.XAI_MODEL || "grok-4.7",
        max_tokens: 1024,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt }
        ]
      })
    });
    const j = await r.json();
    if (!r.ok) {
      const msg = (j.error && (j.error.message || j.error)) || "Upstream error";
      return res.status(r.status === 429 ? 429 : 502).json({ error: String(msg) });
    }
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: "Upstream error" });
  }
};
