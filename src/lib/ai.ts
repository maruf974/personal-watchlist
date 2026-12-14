import type { Report } from "./types";

type Input = {
  title: string | null;
  author: string | null;
  description: string | null;
  transcript: string | null;
  platform: string;
  url: string;
};

const MAX_TRANSCRIPT_CHARS = 150_000;

const SYSTEM = `You turn videos into accurate, well-organised study notes for a private personal knowledge library.
Rules:
- Use only what is in the material you are given. Never invent facts, names, numbers or quotes.
- Be specific: keep the concrete claims, figures, steps, names and examples from the video.
- Respond with a single JSON object and nothing else.`;

function buildPrompt(i: Input, language: string): string {
  const hasTranscript = !!i.transcript;
  const material = [
    `Platform: ${i.platform}`,
    `URL: ${i.url}`,
    `Title: ${i.title ?? "(unknown)"}`,
    `Channel/author: ${i.author ?? "(unknown)"}`,
    `Description: ${i.description?.slice(0, 4000) ?? "(none)"}`,
    hasTranscript
      ? `Transcript:\n${i.transcript!.slice(0, MAX_TRANSCRIPT_CHARS)}`
      : `Transcript: (not available. Base the notes only on the title and description, keep them short, and say so in the summary.)`,
  ].join("\n");

  return `Write the knowledge report in ${language}.

Return JSON with exactly these keys:
{
  "summary": "3 to 5 sentences: what the video is about and its main conclusion",
  "key_points": ["6 to 12 of the most important points, one sentence each"],
  "detailed_notes": [{"heading": "short section title", "body": "a thorough paragraph for this part of the video"}],
  "takeaways": ["3 to 6 things worth remembering"],
  "action_items": ["concrete things the viewer could do; empty array if none"],
  "quotes": ["up to 4 notable lines that appear in the transcript; empty array if none or no transcript"],
  "tags": ["3 to 8 lowercase topic tags"],
  "category": "one short category such as Health, Finance, Technology, Education, Business, Religion, Lifestyle"
}
${hasTranscript ? "Cover the whole video in detailed_notes, in order, with 3 to 8 sections." : "detailed_notes may contain a single short section."}

--- VIDEO MATERIAL ---
${material}`;
}

async function withRetry(fn: () => Promise<Response>): Promise<Response> {
  let res = await fn();
  if (res.status === 429 || res.status >= 500) {
    await new Promise((r) => setTimeout(r, 4000));
    res = await fn();
  }
  return res;
}

async function callGemini(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const res = await withRetry(() =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
      }),
    }),
  );
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const text = j.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new Error("Gemini returned no text");
  return text;
}

async function callClaude(prompt: string): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const model = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
  const res = await withRetry(() =>
    fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: 6000,
        system: SYSTEM,
        messages: [{ role: "user", content: prompt }],
      }),
    }),
  );
  if (!res.ok) throw new Error(`Claude error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const text = j.content?.filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
  if (!text) throw new Error("Claude returned no text");
  return text;
}

function parseJson(text: string): Record<string, unknown> {
  const cleaned = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const a = cleaned.indexOf("{");
    const b = cleaned.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(cleaned.slice(a, b + 1));
    throw new Error("The AI did not return valid JSON");
  }
}

const strs = (v: unknown, max = 20): string[] =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean).slice(0, max) : [];

function normalize(raw: Record<string, unknown>, basis: Report["basis"]): Report {
  const notes = Array.isArray(raw.detailed_notes) ? raw.detailed_notes : [];
  return {
    summary: String(raw.summary ?? "").trim(),
    key_points: strs(raw.key_points, 15),
    detailed_notes: notes
      .map((n: { heading?: unknown; body?: unknown }) => ({
        heading: String(n?.heading ?? "").trim(),
        body: String(n?.body ?? "").trim(),
      }))
      .filter((n: { body: string }) => n.body),
    takeaways: strs(raw.takeaways, 8),
    action_items: strs(raw.action_items, 10),
    quotes: strs(raw.quotes, 4),
    tags: strs(raw.tags, 8).map((t) => t.toLowerCase()),
    category: String(raw.category ?? "").trim(),
    basis,
  };
}

export async function generateReport(input: Input): Promise<Report> {
  const language = process.env.REPORT_LANGUAGE || "English";
  const prompt = buildPrompt(input, language);
  const provider = (process.env.AI_PROVIDER || "gemini").toLowerCase();
  const text = provider === "claude" ? await callClaude(prompt) : await callGemini(prompt);
  const report = normalize(parseJson(text), input.transcript ? "transcript" : "description_only");
  if (!report.summary) throw new Error("The AI returned an empty report");
  return report;
}
