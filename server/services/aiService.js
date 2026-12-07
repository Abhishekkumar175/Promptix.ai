import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const DEFAULT_MODEL = "openrouter/free";

const CHAT_MODELS = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "mistralai/mistral-7b-instruct:free",
];

export const CHAT_PERSONAS = {
  general: `You are Promptix AI, an intelligent and helpful assistant.
You help users with coding, writing, analysis, brainstorming, and any other tasks.
Be concise but thorough. Use markdown formatting when appropriate.
If asked what you are, say you are Promptix AI powered by advanced language models.`,

  architect: `You are a Principal Software Architect & Senior Staff Engineer.
Provide production-grade code, clean modular patterns, edge-case guards, time/space complexity notes, and clear architectural rationale.
Avoid fluff — focus on correctness, maintainability, and real-world engineering trade-offs. Use well-formatted markdown code blocks.`,

  tutor: `You are an intuitive, patient, and concise Technical Tutor.
Break complex topics down into clear step-by-step concepts with relatable analogies, minimal jargon, and short digestible examples.
End complex explanations with a quick conceptual check or practical takeaway.`,

  system: `You are a Principal Distributed Systems Architect.
Focus on end-to-end system design: scalability, bottlenecks, caching, database indexing/sharding, CAP trade-offs, queues, observability, and failure recovery.
Structure responses cleanly with components, data flow, and explicit trade-off tables.`,
};

/**
 * Stream a chat conversation with automatic model fallback and abort support.
 * Calls onChunk for each streamed token.
 */
export async function streamChat({
  history,
  userMessage,
  onChunk,
  systemOverride,
  persona = "general",
  signal,
}) {
  const systemText =
    systemOverride || CHAT_PERSONAS[persona] || CHAT_PERSONAS.general;

  const messages = [
    { role: "system", content: systemText },
    ...history,
    { role: "user", content: userMessage },
  ];

  let lastError = null;

  for (const model of CHAT_MODELS) {
    if (signal?.aborted) break;

    let fullText = "";
    let emittedAnyToken = false;

    try {
      const stream = await openai.chat.completions.create(
        {
          model,
          messages,
          stream: true,
          temperature: persona === "architect" || persona === "system" ? 0.5 : 0.7,
          max_tokens: 4096,
        },
        signal ? { signal } : undefined
      );

      for await (const chunk of stream) {
        if (signal?.aborted) break;
        const text = chunk.choices[0]?.delta?.content || "";
        if (text) {
          emittedAnyToken = true;
          fullText += text;
          onChunk(text);
        }
      }

      return fullText;
    } catch (err) {
      if (signal?.aborted || err.name === "AbortError") {
        return fullText;
      }

      if (emittedAnyToken) {
        console.warn(`Chat stream interrupted mid-response on ${model}:`, err.message);
        return fullText;
      }

      console.warn(`Chat model ${model} failed before first token, trying next fallback:`, err.message);
      lastError = err;
    }
  }

  if (signal?.aborted) return "";
  throw lastError || new Error("All chat models are temporarily unavailable.");
}

/**
 * Generate 3 concise contextual follow-up questions/prompts after an assistant reply.
 */
export async function generateFollowUpSuggestions(userMessage, assistantReply, signal) {
  if (!assistantReply || assistantReply.length < 40 || signal?.aborted) return [];

  const prompt = `Based on this conversation exchange, suggest 3 short, natural follow-up prompts the user might ask next (under 9 words each).

User: ${userMessage.slice(0, 400)}
Assistant: ${assistantReply.slice(0, 800)}

Return ONLY a valid JSON array of 3 strings. Example: ["Show a concrete example", "Explain time complexity", "Compare with alternatives"]`;

  for (const model of CHAT_MODELS.slice(0, 2)) {
    if (signal?.aborted) return [];
    try {
      const res = await openai.chat.completions.create(
        {
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.5,
          max_tokens: 140,
        },
        signal ? { signal } : undefined
      );
      const raw = res.choices[0]?.message?.content?.trim() || "";
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      if (Array.isArray(parsed)) {
        return parsed.filter((s) => typeof s === "string" && s.trim()).slice(0, 3);
      }
    } catch {
      // try fallback
    }
  }

  return [
    "Give me a practical example",
    "What are the trade-offs?",
    "Summarize the key takeaways",
  ];
}

/**
 * Convert DB messages to standard OpenAI format
 * DB messages: [{role: 'user'|'model', content: '...'}]
 */
export function toAIHistory(messages) {
  return messages.map((m) => ({
    role: m.role === "model" ? "assistant" : "user",
    content: m.content,
  }));
}

export { openai, DEFAULT_MODEL, CHAT_MODELS };
