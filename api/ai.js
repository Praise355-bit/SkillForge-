// Vercel serverless function: POST /api/ai  { system, prompt }  ->  { text }
// Requires env var GEMINI_API_KEY. Optional: GEMINI_MODEL (default below).

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.GEMINI_API_KEYS;
  if (!key) {
    return res.status(500).json({ error: "GEMINI_API_KEYS is not set on the server." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  const system = String((body && body.system) || "").slice(0, 4000);
  const prompt = String((body && body.prompt) || "").slice(0, 12000);
  if (!prompt) return res.status(400).json({ error: "Missing prompt." });

  try {
    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(MODEL) + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    const data = await r.json().catch(() => ({}));

    if (!r.ok) {
      const msg = (data && data.error && data.error.message) || "Gemini error (HTTP " + r.status + ")";
      return res.status(r.status === 429 ? 429 : 502).json({ error: msg });
    }

    if (data.promptFeedback && data.promptFeedback.blockReason) {
      return res.status(400).json({ error: "Prompt blocked: " + data.promptFeedback.blockReason });
    }

    const parts =
      data.candidates && data.candidates[0] && data.candidates[0].content
        ? data.candidates[0].content.parts || []
        : [];
    const text = parts.map((p) => p.text || "").join("");
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: "Could not reach Gemini." });
  }
};
