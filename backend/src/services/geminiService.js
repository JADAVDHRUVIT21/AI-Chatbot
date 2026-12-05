const env = require("../config/env");

let aiClient = null;

const MODEL_NAME = "gemini-3.5-flash-lite";

const getAIClient = async () => {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is not configured");
  }

  if (!aiClient) {
    const { GoogleGenAI } = await import("@google/genai");

    aiClient = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: {
        timeout: 300000,
      },
    });
  }

  return aiClient;
};

/**
 * Generate a Gemini response from text and optional image attachments.
 *
 * attachments format:
 * [
 *   {
 *     mimeType: "image/jpeg",
 *     data: "BASE64_ENCODED_IMAGE"
 *   }
 * ]
 */
const generateAIResponse = async (prompt, attachments = []) => {
  try {
    if (typeof prompt !== "string" || !prompt.trim()) {
      throw new Error("A valid prompt is required");
    }

    if (!Array.isArray(attachments)) {
      throw new Error("Attachments must be an array");
    }

    const parts = [{ text: prompt.trim() }];

    for (const attachment of attachments) {
      if (
        !attachment ||
        typeof attachment.mimeType !== "string" ||
        typeof attachment.data !== "string"
      ) {
        throw new Error("Invalid image attachment");
      }

      if (!attachment.mimeType.startsWith("image/")) {
        throw new Error("Only image attachments can be sent to Gemini");
      }

      parts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }

    const ai = await getAIClient();

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: "user",
          parts,
        },
      ],
    });

    const generatedText = response.text;

    if (!generatedText) {
      throw new Error("Gemini returned an empty response");
    }

    return generatedText.trim();
  } catch (error) {
    console.error("Gemini API Error:", error.message);
    throw new Error("Failed to generate AI response: " + error.message);
  }
};

module.exports = {
  generateAIResponse,
};