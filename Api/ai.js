// Vercel serverless function: keeps your Anthropic API key on the server.
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(500).json({ error: "ANTHROPIC_API_KEY is not set" });

  const body = req.body || {};
  const system = String(body.system || "");
  const prompt = String(body.prompt || "");
  if (!prompt || prompt.length > 8000 || system.length > 4000) {
    return res.status(400).json({ error: "Bad request" });
  }

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
        max_tokens: 1024,
        system,
        messages: [{ role: "user", content: prompt }]
      })
    });
    const j = await r.json();
    if (!r.ok) {
      return res.status(r.status === 429 ? 429 : 502).json({ error: (j.error && j.error.message) || "Upstream error" });
    }
    const text = (j.content || []).filter(b => b.type === "text").map(b => b.text).join("");
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: "Upstream error" });
  }
};
