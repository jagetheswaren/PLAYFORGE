import { DeclarativeGamePackageSchema } from "@playforge/shared";
import type {
  DeclarativeGamePackage,
  HangmanPackage,
  PackageValidationResult,
  StoryPackage,
  TriviaPackage,
  ValidationIssue,
} from "@playforge/shared";

const FORBIDDEN_SCRIPT_PATTERN = /<\s*script|javascript:|onerror\s*=|onload\s*=/i;

function scanForUnsafeMarkup(value: unknown, path: string, issues: ValidationIssue[]): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SCRIPT_PATTERN.test(value)) {
      issues.push({
        path,
        message: "Executable script markup is strictly prohibited in declarative game packages.",
        severity: "error",
      });
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, idx) => scanForUnsafeMarkup(item, `${path}[${idx}]`, issues));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      scanForUnsafeMarkup(v, path ? `${path}.${k}` : k, issues);
    }
  }
}

export function validateGamePackage(raw: unknown): PackageValidationResult {
  const issues: ValidationIssue[] = [];
  const parsed = DeclarativeGamePackageSchema.safeParse(raw);

  if (!parsed.success) {
    for (const err of parsed.error.issues) {
      issues.push({
        path: err.path.join(".") || "root",
        message: err.message,
        severity: "error",
      });
    }
    return {
      valid: false,
      issues,
      stats: { itemCount: 0 },
    };
  }

  const pkg = parsed.data;
  scanForUnsafeMarkup(pkg, "", issues);

  if (pkg.templateType === "story") {
    const nodeIds = new Set<string>();
    const endings = pkg.nodes.filter((n) => n.isEnding);
    for (const node of pkg.nodes) {
      if (nodeIds.has(node.id)) {
        issues.push({ path: `nodes.${node.id}`, message: `Duplicate node ID "${node.id}".`, severity: "error" });
      }
      nodeIds.add(node.id);
    }
    if (!nodeIds.has(pkg.startNodeId)) {
      issues.push({ path: "startNodeId", message: `Start node "${pkg.startNodeId}" does not exist.`, severity: "error" });
    }
    if (endings.length === 0) {
      issues.push({ path: "nodes", message: "Story must define at least one ending node.", severity: "error" });
    }

    const adj = new Map<string, string[]>();
    for (const node of pkg.nodes) {
      const choiceIds = new Set<string>();
      const targets: string[] = [];
      for (const ch of node.choices) {
        if (choiceIds.has(ch.id)) {
          issues.push({ path: `nodes.${node.id}.choices.${ch.id}`, message: `Duplicate choice ID "${ch.id}".`, severity: "error" });
        }
        choiceIds.add(ch.id);
        if (!nodeIds.has(ch.nextNodeId)) {
          issues.push({
            path: `nodes.${node.id}.choices.${ch.id}.nextNodeId`,
            message: `Choice points to missing node "${ch.nextNodeId}".`,
            severity: "error",
          });
        } else {
          targets.push(ch.nextNodeId);
        }
      }
      if (!node.isEnding && node.choices.length === 0) {
        issues.push({
          path: `nodes.${node.id}`,
          message: `Non-ending node "${node.id}" has no outgoing choices (dead end).`,
          severity: "warning",
        });
      }
      adj.set(node.id, targets);
    }

    const visited = new Set<string>();
    if (nodeIds.has(pkg.startNodeId)) {
      const queue = [pkg.startNodeId];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        if (visited.has(cur)) continue;
        visited.add(cur);
        for (const next of adj.get(cur) ?? []) {
          if (!visited.has(next)) queue.push(next);
        }
      }
      for (const id of nodeIds) {
        if (!visited.has(id)) {
          issues.push({
            path: `nodes.${id}`,
            message: `Node "${id}" is unreachable from start node "${pkg.startNodeId}".`,
            severity: "warning",
          });
        }
      }
    }

    return {
      valid: !issues.some((i) => i.severity === "error"),
      issues,
      stats: {
        templateType: "story",
        itemCount: pkg.nodes.length,
        reachableNodes: visited.size,
        endings: endings.length,
      },
    };
  }

  if (pkg.templateType === "trivia") {
    const qIds = new Set<string>();
    for (const q of pkg.questions) {
      if (qIds.has(q.id)) {
        issues.push({ path: `questions.${q.id}`, message: `Duplicate question ID "${q.id}".`, severity: "error" });
      }
      qIds.add(q.id);
      if (q.correctIndex >= q.options.length) {
        issues.push({
          path: `questions.${q.id}.correctIndex`,
          message: `correctIndex (${q.correctIndex}) is out of bounds for ${q.options.length} options.`,
          severity: "error",
        });
      }
    }
    return {
      valid: !issues.some((i) => i.severity === "error"),
      issues,
      stats: {
        templateType: "trivia",
        itemCount: pkg.questions.length,
      },
    };
  }

  // hangman
  const seenWords = new Set<string>();
  for (const w of pkg.words) {
    const upper = w.word.toUpperCase();
    if (seenWords.has(upper)) {
      issues.push({ path: `words.${upper}`, message: `Duplicate word "${upper}".`, severity: "warning" });
    }
    seenWords.add(upper);
  }
  return {
    valid: !issues.some((i) => i.severity === "error"),
    issues,
    stats: {
      templateType: "hangman",
      itemCount: pkg.words.length,
    },
  };
}

export const STUDIO_TEMPLATES: Record<"story" | "trivia" | "hangman", {
  id: "story" | "trivia" | "hangman";
  name: string;
  description: string;
  defaultContent: DeclarativeGamePackage;
}> = {
  story: {
    id: "story",
    name: "Branching Story Graph",
    description: "Create interactive adventures with flags, inventory items, health, and multiple endings.",
    defaultContent: {
      templateType: "story",
      title: "Station Zero Echo",
      tagline: "Answer a distress beacon aboard an abandoned orbital relay.",
      description: "A starter interactive story built with the PLAYFORGE declarative Story Template.",
      startNodeId: "dock",
      startingHp: 100,
      nodes: [
        {
          id: "dock",
          title: "Airlock Bay 4",
          location: "Orbital Ring",
          body: "Frost coats the viewport. Two corridors branch ahead: the dark power spine and the flickering comms lounge.",
          choices: [
            { id: "go-power", label: "Restore auxiliary power", nextNodeId: "reactor", grantsFlag: "power-on", scoreDelta: 25, hpDelta: 0 },
            { id: "go-comms", label: "Inspect the comms lounge", nextNodeId: "comms", grantsItem: "Cipher Key", scoreDelta: 20, hpDelta: 0 },
          ],
        },
        {
          id: "reactor",
          title: "Auxiliary Spine",
          location: "Deck B",
          body: "Emergency lights roar to life as coolant hisses across the floor. The relay console is unlocked.",
          choices: [
            { id: "to-comms", label: "Head to the comms console", nextNodeId: "comms", scoreDelta: 20, hpDelta: -10 },
          ],
        },
        {
          id: "comms",
          title: "Comms Lounge",
          location: "Deck A",
          body: "A beacon loop repeats coordinates to a rescue vessel waiting beyond the debris field.",
          choices: [
            { id: "broadcast", label: "Transmit rescue signal", nextNodeId: "win", scoreDelta: 100, hpDelta: 0 },
            { id: "secret-decrypt", label: "Use Cipher Key to decode the hidden archive", nextNodeId: "secret", requiresItem: "Cipher Key", scoreDelta: 200, hpDelta: 0 },
          ],
        },
        {
          id: "win",
          title: "Signal Acquired",
          location: "Evacuation Orbit",
          body: "The shuttle locks onto your beacon. You leave Station Zero intact with telemetry logged.",
          isEnding: true,
          endingType: "victory",
          choices: [],
        },
        {
          id: "secret",
          title: "The Hidden Archive",
          location: "Core Vault",
          body: "You uncovered the station's lost experiment logs before rescue arrived. Secret ending unlocked!",
          isEnding: true,
          endingType: "secret",
          choices: [],
        },
      ],
    } satisfies StoryPackage,
  },
  trivia: {
    id: "trivia",
    name: "Trivia Arena Deck",
    description: "Build custom timed trivia packs with explanations and point weights.",
    defaultContent: {
      templateType: "trivia",
      title: "Cyber Systems Sprint",
      tagline: "Test your knowledge of protocols, cryptography, and game engines.",
      description: "A starter declarative trivia deck executable in browser and Messaging Bridge.",
      questions: [
        {
          id: "q1",
          prompt: "Which pattern separates core game rules from HTTP and WebSocket transport layers?",
          options: ["Tight coupling", "Hexagonal / Engine Contract", "Inline SQL triggers", "Global DOM state"],
          correctIndex: 1,
          points: 100,
          explanation: "An independent engine contract lets web, multiplayer, and SMS share one ruleset.",
        },
        {
          id: "q2",
          prompt: "Why should server-side games implement getPublicView(state, playerId)?",
          options: ["To shrink CSS bundles", "To mask secret state from players", "To skip validation", "To disable databases"],
          correctIndex: 1,
          points: 120,
          explanation: "Hidden truths such as puzzle solutions or secret words must never leave the server.",
        },
        {
          id: "q3",
          prompt: "Which hashing algorithm is built into Node.js crypto for password hashing?",
          options: ["MD5", "Base64", "scrypt", "CRC32"],
          correctIndex: 2,
          points: 100,
          explanation: "scrypt is memory-hard and built into Node's crypto module.",
        },
      ],
    } satisfies TriviaPackage,
  },
  hangman: {
    id: "hangman",
    name: "Classic Word Guess (SMS-Ready)",
    description: "Create themed word packs playable via browser and SMS/WhatsApp commands.",
    defaultContent: {
      templateType: "hangman",
      title: "Lab Lexicon",
      tagline: "Guess the hidden laboratory term before your attempts run out.",
      description: "A declarative Hangman pack honoring the original sms-gaming heritage.",
      words: [
        { word: "PROTOCOL", hint: "Rules governing communication between systems", category: "Engineering" },
        { word: "CIPHER", hint: "Algorithm for encoding secrets", category: "Security" },
        { word: "REACTOR", hint: "High-energy core of a sci-fi station", category: "Lab" },
      ],
    } satisfies HangmanPackage,
  },
};
