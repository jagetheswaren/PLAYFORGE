import { GoogleGenAI } from "@google/genai";
import { validateGamePackage } from "@playforge/game-sdk";
import type { DeclarativeGamePackage, PackageValidationResult } from "@playforge/shared";
import type { AppEnv } from "../config/env.js";
import { logger } from "./logger.js";

export interface AiStatus {
  configured: boolean;
  provider: "gemini" | "unconfigured";
  model?: string;
  message: string;
}

export class AiCreatorService {
  constructor(private env: AppEnv) {}

  getStatus(): AiStatus {
    if (this.env.GEMINI_API_KEY && this.env.GEMINI_API_KEY.trim().length > 0) {
      return {
        configured: true,
        provider: "gemini",
        model: this.env.GEMINI_MODEL,
        message: "Gemini provider is configured and ready for structured draft generation.",
      };
    }
    return {
      configured: false,
      provider: "unconfigured",
      message:
        "GEMINI_API_KEY is not set on this server. Live AI generation is disabled (no fake AI responses). Use Game Studio templates to create, validate, preview, and publish games immediately.",
    };
  }

  async generateDraft(
    prompt: string,
    templateType: "story" | "trivia" | "hangman"
  ): Promise<{
    provider: "gemini";
    package: DeclarativeGamePackage;
    validation: PackageValidationResult;
  }> {
    if (!this.env.GEMINI_API_KEY) {
      const err = new Error(this.getStatus().message) as Error & { statusCode?: number; code?: string };
      err.statusCode = 503;
      err.code = "AI_UNCONFIGURED";
      throw err;
    }

    logger.metrics.aiRequestsTotal += 1;
    const ai = new GoogleGenAI({ apiKey: this.env.GEMINI_API_KEY });

    const schemaHint =
      templateType === "story"
        ? `{
  "templateType": "story",
  "title": "string",
  "tagline": "string",
  "description": "string",
  "startNodeId": "string",
  "startingHp": 100,
  "nodes": [
    {
      "id": "string",
      "title": "string",
      "location": "string",
      "body": "string",
      "isEnding": false,
      "endingType": "victory|secret|neutral|defeat (only when isEnding true)",
      "choices": [
        { "id": "string", "label": "string", "nextNodeId": "string", "scoreDelta": 20, "hpDelta": 0 }
      ]
    }
  ]
}`
        : templateType === "trivia"
        ? `{
  "templateType": "trivia",
  "title": "string",
  "tagline": "string",
  "description": "string",
  "questions": [
    { "id": "q1", "prompt": "string", "options": ["a","b","c","d"], "correctIndex": 0, "points": 100, "explanation": "string" }
  ]
}`
        : `{
  "templateType": "hangman",
  "title": "string",
  "tagline": "string",
  "description": "string",
  "words": [
    { "word": "UPPERCASEONLY", "hint": "string", "category": "string" }
  ]
}`;

    const systemInstruction = `You are PLAYFORGE's structured declarative game designer.
Return ONLY valid JSON matching the exact schema below. Never include markdown fences, comments, HTML, or executable code.
Every nextNodeId in a story MUST exist in nodes, and there must be at least one ending node.
Schema:
${schemaHint}`;

    const response = await ai.models.generateContent({
      model: this.env.GEMINI_MODEL,
      contents: `${systemInstruction}\n\nUser concept: ${prompt}`,
      config: { responseMimeType: "application/json" },
    });

    const text = response.text?.trim() ?? "";
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      const err = new Error("Gemini returned non-JSON output.") as Error & { statusCode?: number };
      err.statusCode = 502;
      throw err;
    }

    const validation = validateGamePackage(parsedJson);
    if (!validation.valid) {
      const err = new Error("Generated package failed strict PLAYFORGE schema validation.") as Error & {
        statusCode?: number;
        details?: unknown;
      };
      err.statusCode = 422;
      err.details = validation.issues;
      throw err;
    }

    return {
      provider: "gemini",
      package: parsedJson as DeclarativeGamePackage,
      validation,
    };
  }
}
