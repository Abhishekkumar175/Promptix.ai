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

/**
 * Stream a chat conversation with automatic model fallback and abort support.
 * Calls onChunk for each streamed token.
 */
export async function streamChat({
  history,
  userMessage,
  onChunk,
  systemOverride,
  signal,
}) {
  const systemText =
    systemOverride ||
    `You are Promptix AI, an intelligent and helpful assistant. 
You help users with coding, writing, analysis, brainstorming, and any other tasks.
Be concise but thorough. Use markdown formatting when appropriate.
If asked what you are, say you are Promptix AI powered by advanced language models.`;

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
          temperature: 0.7,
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
        // User stopped generation mid-stream — preserve partial text
        return fullText;
      }

      if (emittedAnyToken) {
        // Mid-stream interruption after partial output: return what we have rather than duplicating via another model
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
