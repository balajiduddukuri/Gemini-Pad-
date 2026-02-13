
import { GoogleGenAI, Type } from "@google/genai";

const getAIClient = () => {
  return new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
};

export const geminiService = {
  async analyzeCode(code: string, language: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze the following ${language} code and suggest 3 improvements or explain what it does briefly: \n\n${code}`,
      config: {
        temperature: 0.7,
      },
    });
    return response.text;
  },

  async generateRegex(description: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `User wants a regex for: "${description}". Provide ONLY the JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            regex: { type: Type.STRING },
            explanation: { type: Type.STRING }
          },
          required: ["regex", "explanation"]
        }
      }
    });
    return JSON.parse(response.text);
  },

  async transformText(text: string, instruction: string, language: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Act as a professional code editor. Apply the following transformation to the code/text below. 
      Instruction: ${instruction}
      Language: ${language}
      
      Text to transform:
      ${text}
      
      Return ONLY the transformed text without any backticks or conversational filler.`,
      config: {
        temperature: 0.1,
      }
    });
    return response.text;
  },

  async solveProblem(problem: string, language: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `You are an expert software engineer. Solve the following problem using ${language}.
      Problem: ${problem}
      
      Instructions:
      1. Provide a clean, efficient, and well-commented solution.
      2. Return ONLY the code for the solution. Do not include markdown backticks or extra explanation unless it is in comments within the code.`,
      config: {
        temperature: 0.2,
      }
    });
    return response.text;
  },

  async fetchDocumentation(query: string, language: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `Find and summarize professional documentation for: "${query}" in the context of ${language}. 
      Provide clear explanations, usage examples, and best practices.`,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.2,
      },
    });

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks
      ?.map((chunk: any) => chunk.web)
      .filter((web: any) => web && web.uri) || [];

    return {
      text: response.text,
      sources: sources
    };
  },

  async autocompleteCode(context: string, language: string) {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are an expert ${language} developer. Complete the next few lines of this code snippet: \n\n${context}`,
      config: {
        temperature: 0.2,
        maxOutputTokens: 200,
      }
    });
    return response.text;
  }
};
