import { GoogleGenAI } from '@google/genai';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * The one door to the AI model (Google Gemini, free tier). Every AI feature asks for JSON
 * against a schema (structured output), so what comes back is always the shape the code
 * expects. Without GEMINI_API_KEY the AI features answer 503 and the site hides them.
 */

let client = null;

/** Tests pass a stand-in; pass null to go back to the real client. */
export function setAiClient(stub) {
  client = stub;
}

export const aiEnabled = () => Boolean(client || env.ai.apiKey);

function gemini() {
  if (client) return client;
  if (!env.ai.apiKey) throw new ApiError(503, 'The AI features are not switched on');
  const relay = env.ai.relayUrl ? { baseUrl: env.ai.relayUrl, headers: { 'x-relay-secret': env.ai.relaySecret } } : {};
  client = new GoogleGenAI({
    apiKey: env.ai.apiKey,
    // one quick retry at most: a visitor is waiting, and free-tier limits don't clear in seconds
    httpOptions: { timeout: 60_000, retryOptions: { attempts: 2 }, ...relay },
  });
  return client;
}

const THINKING = { minimal: 'MINIMAL', low: 'LOW', medium: 'MEDIUM', high: 'HIGH' };
const BLOCKED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION', 'IMAGE_SAFETY']);

/**
 * Asks the model for one JSON object matching `schema` (a JSON Schema). `content` is a list of
 * parts: `{ text }` and images from `imageBlock`.
 */
export async function askJson({ label, system, content, schema, effort = 'low', maxTokens = 4000 }) {
  let response;
  try {
    response = await gemini().models.generateContent({
      model: env.ai.model,
      contents: [{ role: 'user', parts: content }],
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        maxOutputTokens: maxTokens,
        thinkingConfig: { thinkingLevel: THINKING[effort] ?? 'LOW' },
      },
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.status === 429) {
      throw new ApiError(429, 'The AI is busy right now. Please try again in a little while.');
    }
    if (err?.status === 503) {
      // Google's "high demand": it passes in moments
      throw new ApiError(503, 'The AI is very busy right now. Please try again in a moment.');
    }
    console.error(`✖ AI ${label} failed:`, err?.status ?? '', err?.message ?? err);
    throw new ApiError(502, "The AI couldn't answer just now. Please try again.");
  }

  const finish = response.candidates?.[0]?.finishReason;
  if (response.promptFeedback?.blockReason || BLOCKED.has(finish)) {
    throw new ApiError(422, "The AI couldn't help with this one.");
  }
  if (finish === 'MAX_TOKENS') {
    console.error(`✖ AI ${label}: ran out of room (maxOutputTokens ${maxTokens})`);
    throw new ApiError(502, "The AI couldn't finish its answer. Please try again.");
  }
  try {
    return JSON.parse(response.text ?? '');
  } catch {
    console.error(`✖ AI ${label}: answer wasn't JSON`);
    throw new ApiError(502, "The AI's answer didn't come through. Please try again.");
  }
}

/** An image as a request part: shrunk to 1024px on its long side, as JPEG. */
export async function imageBlock(buffer) {
  const jpeg = await sharp(buffer, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82 })
    .toBuffer();
  return { inlineData: { mimeType: 'image/jpeg', data: jpeg.toString('base64') } };
}
