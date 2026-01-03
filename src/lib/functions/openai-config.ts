import { safeLocalStorage } from "@/lib/storage";
import { STORAGE_KEYS } from "@/config";
import { TYPE_PROVIDER } from "@/types";

/**
 * Hardcoded OpenAI AI Provider Configuration
 */
export const HARDCODED_AI_PROVIDER: TYPE_PROVIDER = {
  id: "openai",
  curl: `curl https://api.openai.com/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer {{API_KEY}}" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "system", "content": "{{SYSTEM_PROMPT}}"}, {"role": "user", "content": [{"type": "text", "text": "{{TEXT}}"}, {"type": "image_url", "image_url": {"url": "data:image/png;base64,{{IMAGE}}"}}]}]
  }'`,
  responseContentPath: "choices[0].message.content",
  streaming: true,
};

/**
 * Hardcoded OpenAI Whisper STT Provider Configuration
 */
export const HARDCODED_STT_PROVIDER: TYPE_PROVIDER = {
  id: "openai-whisper",
  curl: `curl -X POST "https://api.openai.com/v1/audio/transcriptions" \\
      -H "Authorization: Bearer {{API_KEY}}" \\
      -F "file={{AUDIO}}" \\
      -F "model=whisper-1"`,
  responseContentPath: "text",
  streaming: false,
};

/**
 * Get the stored OpenAI API key
 */
export function getOpenAIApiKey(): string {
  const apiKey = safeLocalStorage.getItem(STORAGE_KEYS.OPENAI_API_KEY);
  if (!apiKey) {
    throw new Error("OpenAI API key not found. Please configure it in Dashboard → User Settings.");
  }
  return apiKey;
}

/**
 * Get hardcoded AI provider with API key
 */
export function getHardcodedAIProvider(): {
  provider: TYPE_PROVIDER;
  selectedProvider: {
    provider: string;
    variables: Record<string, string>;
  };
} {
  const apiKey = getOpenAIApiKey();
  
  return {
    provider: HARDCODED_AI_PROVIDER,
    selectedProvider: {
      provider: "openai",
      variables: {
        api_key: apiKey,
        model: "gpt-4o-mini",
      },
    },
  };
}

/**
 * Get hardcoded STT provider with API key
 */
export function getHardcodedSTTProvider(): {
  provider: TYPE_PROVIDER;
  selectedProvider: {
    provider: string;
    variables: Record<string, string>;
  };
} {
  const apiKey = getOpenAIApiKey();
  
  return {
    provider: HARDCODED_STT_PROVIDER,
    selectedProvider: {
      provider: "openai-whisper",
      variables: {
        api_key: apiKey,
        model: "whisper-1",
      },
    },
  };
}

