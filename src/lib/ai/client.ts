import { z } from "zod";

export type AiSource = "gemini" | "groq" | "fallback";

export function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}

async function gemini(system: string, user: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY!;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.7, responseMimeType: "application/json" },
      }),
    },
  );
  if (!res.ok) throw new Error(`gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json: any = await res.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function groq(system: string, user: string): Promise<string> {
  const key = process.env.GROQ_API_KEY!;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(25_000),
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`groq ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json: any = await res.json();
  return json.choices?.[0]?.message?.content ?? "";
}

export async function generateJSON<T>(opts: {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  fallback: () => T;
}): Promise<{ data: T; source: AiSource }> {
  const attempts: { name: "gemini" | "groq"; fn: (s: string, u: string) => Promise<string> }[] = [];
  if (process.env.GEMINI_API_KEY) attempts.push({ name: "gemini", fn: gemini });
  if (process.env.GROQ_API_KEY) attempts.push({ name: "groq", fn: groq });

  for (const attempt of attempts) {
    for (let i = 0; i < 2; i++) {
      try {
        const text = await attempt.fn(opts.system, opts.user);
        const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
        const parsed = opts.schema.safeParse(JSON.parse(cleaned));
        if (parsed.success) return { data: parsed.data, source: attempt.name };
      } catch (e) {
        console.error(`ai ${attempt.name} attempt ${i + 1} failed`, e);
      }
    }
  }

  return { data: opts.fallback(), source: "fallback" };
}
