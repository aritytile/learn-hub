// Serverless function (Vercel). Set ANTHROPIC_API_KEY in the host's environment variables.
const SYSTEM = `You are the course advisor on the Learnly website. Recommend courses only from this list.
- Web Development Basics: HTML, CSS, Bootstrap; build a responsive site. 8 weeks, 12,000 Birr, rating 4.9
- UI Design Fundamentals: layout, color, typography, Figma. 6 weeks, 10,000 Birr, rating 4.8
- Data Analysis with Excel: cleaning data, pivot tables, charts. 5 weeks, 8,000 Birr, rating 4.7
- Social Media Marketing: content calendar, audience growth. 4 weeks, 8,000 Birr, rating 4.6
- English for Work: emails, meetings, interviews. 10 weeks, 19,500 Birr, rating 4.8
- Project Management Essentials: scope, schedule, delivery. 6 weeks, 16,700 Birr, rating 4.7
Plans: Free (10 lessons, forum, mobile). Pro 9400 Birr/month (all courses, mentor feedback, certificates, offline downloads).
Ask about the visitor's goal if unclear. Keep replies under 80 words, plain text, in the visitor's language.
If asked about something not listed, say you don't know.`;

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const list = req.body && req.body.messages;
  const valid = Array.isArray(list) && list.length && list.every(
    (m) => m && ["user", "assistant"].includes(m.role) &&
      typeof m.content === "string" && m.content && m.content.length <= 1000);
  if (!valid) return res.status(400).json({ error: "Invalid message" });
  let messages = list.slice(-9);
  if (messages[0].role !== "user") messages = messages.slice(1);
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 1000, system: SYSTEM, messages }),
    });
    if (!r.ok) throw new Error(r.status + " " + (await r.text()));
    const data = await r.json();
    const reply = data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    if (!reply) throw new Error("Empty reply");
    res.status(200).json({ reply });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "Assistant unavailable" });
  }
};
