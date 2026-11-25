
const env = require("../config/env");

let aiClient = null;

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

const generateAIResponse = async (prompt) => {
    try {
        if (typeof prompt !== "string" || !prompt.trim()) {
            throw new Error("A valid prompt is required");
        }

        const ai = await getAIClient();

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt.trim(),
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
