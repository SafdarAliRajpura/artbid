import Anthropic from '@anthropic-ai/sdk';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * The one door to Claude. Every AI feature asks for JSON against a schema (structured outputs),
 * so what comes back is always the shape the code expects. Without ANTHROPIC_API_KEY the AI
 * features answer 503 and the site hides them.
 */

let client = null;

/** Tests pass a stand-in; pass null to go back to the real client. */
export function setClaudeClient(stub) {
  client = stub;
}

export const aiEnabled = () => Boolean(client || env.ai.apiKey);

function claude() {
  if (client) return client;
  if (!env.ai.apiKey) throw new ApiError(503, 'The AI features are not switched on');
  client = new Anthropic({ apiKey: env.ai.apiKey, timeout: 60_000, maxRetries: 2 });
  return client;
}

/**
 * Asks Claude for one JSON object matching `schema` (a JSON Schema: every object needs
 * `additionalProperties: false`). `content` is the user message's content (text and images).
 * A policy decline is re-run on another model by the API (`fallbacks: 'default'`).
 */
export async function askJson({ label, system, content, schema, effort = 'low', maxTokens = 4000 }) {
  let response;
  try {
    response = await claude().beta.messages.create({
      model: env.ai.model,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      output_config: { effort, format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content }],
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Anthropic.RateLimitError) {
      throw new ApiError(429, 'The AI is busy right now. Please try again in a minute.');
    }
    console.error(`✖ Claude ${label} failed:`, err?.status ?? '', err?.message ?? err);
    throw new ApiError(502, "The AI couldn't answer just now. Please try again.");
  }

  if (response.stop_reason === 'refusal') {
    throw new ApiError(422, "The AI couldn't help with this one.");
  }
  if (response.stop_reason === 'max_tokens') {
    console.error(`✖ Claude ${label}: ran out of room (max_tokens ${maxTokens})`);
    throw new ApiError(502, "The AI couldn't finish its answer. Please try again.");
  }
  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
  try {
    return JSON.parse(text);
  } catch {
    console.error(`✖ Claude ${label}: answer wasn't JSON`);
    throw new ApiError(502, "The AI's answer didn't come through. Please try again.");
  }
}

/** An image as a Claude content block: shrunk to 1024px on its long side, as JPEG. */
export async function imageBlock(buffer) {
  const jpeg = await sharp(buffer, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82 })
    .toBuffer();
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } };
}
