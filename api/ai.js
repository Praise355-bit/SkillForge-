// Vercel serverless function: POST /api/ai  { system, prompt }  ->  { text }
// Requires env var GROQ_API_KEY. Optional: GROQ_MODEL (default below).

const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "GROQ_API_KEY is not set on the server." });
  }

  // Vercel parses JSON bodies automatically, but be safe if it arrives as a string.
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  const system = String((body && body.system) || "").slice(0, 4000);
  const prompt = String((body && body.prompt) || "").slice(0, 12000);
  if (!prompt) return res.status(400).json({ error: "Missing prompt." });

  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.7,
        max_tokens: 1200,
        messages: [
          ...(system ? [{ role: "system", content: system }] : []),
          { role: "user", content: prompt },
        ],
      }),
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || "Groq error (HTTP " + r.status + ")";
      return res.status(r.status === 429 ? 429 : 502).json({ error: msg });
    }

    const text = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content || ""
      : "";
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: "Could not reach Groq." });
  }
};
