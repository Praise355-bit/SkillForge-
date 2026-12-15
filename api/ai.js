// Vercel serverless function: keeps your Groq API key on the server.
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

  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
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
