import crypto from "node:crypto";
import type { PlayforgeEngine } from "@playforge/game-engine";
import type { MessagingOutbound } from "@playforge/shared";
import type { AppEnv } from "../config/env.js";
import type { DatabaseRepositories } from "../db/types.js";
import { logger } from "./logger.js";

export interface MessagingStatus {
  twilioConfigured: boolean;
  sandboxEnabled: boolean;
  message: string;
}

export function verifyTwilioSignature(
  authToken: string,
  webhookUrl: string,
  params: Record<string, string>,
  signatureHeader: string | undefined
): boolean {
  if (!signatureHeader) return false;
  const sortedKeys = Object.keys(params).sort();
  let data = webhookUrl;
  for (const k of sortedKeys) {
    data += k + (params[k] ?? "");
  }
  const expected = crypto.createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64");
  const a = Buffer.from(expected, "utf-8");
  const b = Buffer.from(signatureHeader, "utf-8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function formatTwiml(text: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(text)}</Message></Response>`;
}

export class MessagingService {
  constructor(
    private engine: PlayforgeEngine,
    private db: DatabaseRepositories,
    private env: AppEnv
  ) {}

  getStatus(): MessagingStatus {
    const twilioConfigured = Boolean(
      this.env.TWILIO_ACCOUNT_SID && this.env.TWILIO_AUTH_TOKEN && this.env.TWILIO_WEBHOOK_URL
    );
    return {
      twilioConfigured,
      sandboxEnabled: this.env.ENABLE_MESSAGING_SANDBOX || this.env.NODE_ENV !== "production",
      message: twilioConfigured
        ? "Twilio webhook signature verification is active."
        : "Twilio credentials are not set (explicitly unconfigured). Use the dev-only Messaging Bridge Sandbox to drive the exact same engine pipeline.",
    };
  }

  private summarizeSnapshot(slug: string, view: any, score: number, outcomeStatus: string): string {
    if (view?.runtime === "hangman") {
      const header = `[${slug}] ${view.maskedWord}\nHint: ${view.hint}\nWrong (${view.wrongCount}/${view.maxWrong}): ${view.wrong.join(", ") || "none"}`;
      if (outcomeStatus !== "ongoing") return `${header}\n${view.lastFeedback}\nScore: ${score}. Reply PLAY ${slug} to play again.`;
      return `${header}\nScore: ${score}. Reply a letter, GUESS <L>, or SOLVE <word>.`;
    }
    if (view?.runtime === "story") {
      const lines = [`[${view.node.location}] ${view.node.title}`, view.node.body];
      if (!view.node.isEnding) {
        view.choices.forEach((c: any, i: number) => {
          lines.push(`${i + 1}. ${c.label}${c.locked ? ` [Locked: ${c.requirement}]` : ""}`);
        });
      } else {
        lines.push(`Ending reached! Final Score: ${score}. Reply PLAY ${slug} to replay.`);
      }
      lines.push(`HP: ${view.hp}/${view.maxHp} | Score: ${score}`);
      return lines.join("\n");
    }
    if (view?.runtime === "trivia") {
      if (!view.currentQuestion) {
        return `Quiz finished! Correct: ${view.correctCount}/${view.totalQuestions} | Score: ${score}`;
      }
      const opts = view.currentQuestion.options.map((o: string, i: number) => `${i + 1}. ${o}`).join("\n");
      return `Q${view.questionIndex + 1}/${view.totalQuestions}: ${view.currentQuestion.prompt}\n${opts}\nReply 1-${view.currentQuestion.options.length}.`;
    }
    return `[${slug}] Status: ${outcomeStatus} | Score: ${score}`;
  }

  async handleInbound(
    channel: "sms" | "whatsapp" | "sandbox",
    senderId: string,
    rawBody: string
  ): Promise<MessagingOutbound> {
    logger.metrics.messagingCommandsTotal += 1;
    const text = rawBody.trim();
    const upper = text.toUpperCase();
    const actorId = `${channel}:${senderId}`;

    if (upper === "HELP" || upper === "MENU") {
      const smsGames = this.engine.registry
        .listManifests({ capability: "sms-commands" })
        .map((g) => `- ${g.slug} (${g.title})`)
        .join("\n");
      return {
        channel,
        recipientId: senderId,
        text: `PLAYFORGE Messaging Bridge\nCommands:\nHELP - This menu\nGAMES - List SMS-ready games\nPLAY <slug> - Start a game\nSTATUS - Show current game\nQUIT - End current game\n\nSMS-ready games:\n${smsGames}`,
        commands: [
          { command: "GAMES", description: "List SMS-ready games" },
          { command: "PLAY classic-hangman", description: "Start Classic Hangman" },
          { command: "PLAY storyverse", description: "Start StoryVerse" },
        ],
      };
    }

    if (upper === "GAMES") {
      const games = this.engine.registry.listManifests({ capability: "sms-commands" });
      return {
        channel,
        recipientId: senderId,
        text: `SMS-ready games:\n${games.map((g) => `• ${g.slug}: ${g.tagline}`).join("\n")}\n\nReply: PLAY <slug>`,
        commands: games.map((g) => ({ command: `PLAY ${g.slug}`, description: g.title })),
      };
    }

    const playMatch = text.match(/^PLAY\s+([a-z0-9-]+)(?:\s+(easy|medium|hard))?$/i);
    if (playMatch) {
      const slug = playMatch[1]!.toLowerCase();
      const difficulty = (playMatch[2]?.toLowerCase() ?? "medium") as "easy" | "medium" | "hard";
      const def = this.engine.registry.get(slug);
      if (!def) {
        return { channel, recipientId: senderId, text: `Game "${slug}" not found. Reply GAMES to list options.` };
      }
      if (!def.parseTextCommand) {
        return { channel, recipientId: senderId, text: `"${def.manifest.title}" does not support text commands.` };
      }
      const session = this.engine.sessions.createSession({
        gameSlug: slug,
        playerIds: [actorId],
        difficulty,
        mode: "messaging",
      });
      await this.db.upsertMessagingSession({
        channel,
        senderId,
        sessionId: session.sessionId,
        gameSlug: slug,
        updatedAt: session.updatedAt,
      });
      const snap = this.engine.sessions.toSnapshot(session, actorId);
      return {
        channel,
        recipientId: senderId,
        sessionId: snap.sessionId,
        gameSlug: slug,
        text: this.summarizeSnapshot(slug, snap.view, snap.scores[actorId] ?? 0, snap.outcome.status),
        commands: snap.availableCommands,
      };
    }

    const active = await this.db.findMessagingSession(channel, senderId);
    if (!active) {
      return {
        channel,
        recipientId: senderId,
        text: `No active game. Reply "PLAY classic-hangman" or "PLAY storyverse" to start, or HELP for commands.`,
        commands: [
          { command: "PLAY classic-hangman", description: "Start Hangman" },
          { command: "PLAY storyverse", description: "Start StoryVerse" },
        ],
      };
    }

    if (upper === "QUIT" || upper === "STOP") {
      await this.db.deleteMessagingSession(channel, senderId);
      return { channel, recipientId: senderId, text: `Ended session for ${active.gameSlug}. Reply GAMES to play another.` };
    }

    const snapExisting = this.engine.sessions.getSnapshot(active.sessionId, actorId);
    if (!snapExisting) {
      await this.db.deleteMessagingSession(channel, senderId);
      return { channel, recipientId: senderId, text: `Session expired. Reply PLAY ${active.gameSlug} to restart.` };
    }

    if (upper === "STATUS") {
      return {
        channel,
        recipientId: senderId,
        sessionId: snapExisting.sessionId,
        gameSlug: snapExisting.gameSlug,
        text: this.summarizeSnapshot(
          snapExisting.gameSlug,
          snapExisting.view,
          snapExisting.scores[actorId] ?? 0,
          snapExisting.outcome.status
        ),
        commands: snapExisting.availableCommands,
      };
    }

    if (upper === "RESTART") {
      const restarted = this.engine.sessions.restartSession(active.sessionId);
      return {
        channel,
        recipientId: senderId,
        sessionId: restarted.sessionId,
        gameSlug: restarted.gameSlug,
        text: this.summarizeSnapshot(
          restarted.gameSlug,
          restarted.view,
          restarted.scores[actorId] ?? 0,
          restarted.outcome.status
        ),
        commands: restarted.availableCommands,
      };
    }

    const res = this.engine.sessions.applyTextCommand(active.sessionId, actorId, text);
    const snap = res.snapshot;
    const prefix = res.ok ? (res.feedback ? `${res.feedback}\n` : "") : `⚠ ${res.reason}\n`;
    return {
      channel,
      recipientId: senderId,
      sessionId: snap.sessionId,
      gameSlug: snap.gameSlug,
      text: prefix + this.summarizeSnapshot(snap.gameSlug, snap.view, snap.scores[actorId] ?? 0, snap.outcome.status),
      commands: snap.availableCommands,
    };
  }
}
