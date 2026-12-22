import { RulesEngine } from "@playforge/game-engine";
import { defineGame } from "@playforge/game-sdk";
import type { Difficulty, GameManifest } from "@playforge/shared";

export interface DetectiveSuspect {
  id: string;
  name: string;
  role: string;
  alibiSummary: string;
}

export interface WitnessStatement {
  id: string;
  witnessName: string;
  role: string;
  text: string;
}

export interface EvidenceCard {
  id: string;
  title: string;
  category: "physical" | "digital" | "forensic" | "log";
  detail: string;
}

export interface TimelineEventPublic {
  id: string;
  title: string;
  description: string;
}

interface TimelineEventFull extends TimelineEventPublic {
  timestamp: string;
}

interface EchoDetectiveCase {
  id: string;
  title: string;
  briefing: string;
  difficulty: Difficulty;
  suspects: DetectiveSuspect[];
  statements: WitnessStatement[];
  evidence: EvidenceCard[];
  timelineEvents: TimelineEventFull[];
  initialTimelineOrder: string[];
  correctTimelineOrder: string[];
  contradictionStatementId: string;
  culpritId: string;
  explanation: string;
  hints: string[];
}

export interface RevealedCaseSolution {
  culpritId: string;
  culpritName: string;
  contradictionStatementId: string;
  correctTimelineOrder: string[];
  timelineTimestamps: Array<{ id: string; timestamp: string; title: string }>;
  explanation: string;
}

const CASES: EchoDetectiveCase[] = [
  {
    id: "case-glass-conservatory",
    title: "Case 01 — The Glass Conservatory",
    briefing:
      "A rare midnight orchid vanished from the locked Glass Conservatory. Cross-check witness statements against physical evidence, reconstruct the 4-event timeline, flag the lie, and name the culprit.",
    difficulty: "easy",
    suspects: [
      {
        id: "s-mira",
        name: "Mira Voss",
        role: "Botanist",
        alibiSummary: "Locked the vents at 20:50 and left the parking deck at 21:05.",
      },
      {
        id: "s-julian",
        name: "Julian Crane",
        role: "Curator",
        alibiSummary: "Claims he stayed in the East Wing tea lounge from 21:00 to 22:00.",
      },
      {
        id: "s-helena",
        name: "Helena Cho",
        role: "Security Chief",
        alibiSummary: "Reset the basement breaker when power flickered at 21:15.",
      },
    ],
    statements: [
      {
        id: "st-mira",
        witnessName: "Mira Voss",
        role: "Botanist",
        text: "I sealed the greenhouse vents at 20:50 and drove out of the parking deck by 21:05. The orchid dome was intact when I left.",
      },
      {
        id: "st-helena",
        witnessName: "Helena Cho",
        role: "Security Chief",
        text: "Power blinked at 21:15, knocking out Camera C2 for three minutes while I reset the basement breaker panel.",
      },
      {
        id: "st-julian",
        witnessName: "Julian Crane",
        role: "Curator",
        text: "I never left the East Wing tea lounge between 21:00 and 22:00, and my boots never touched wet conservatory soil.",
      },
      {
        id: "st-lin",
        witnessName: "Guard Lin",
        role: "Night Patrol",
        text: "When the emergency chime rang at 21:30, I rushed down the aisle and spotted muddy footprints leading away from the door.",
      },
    ],
    evidence: [
      {
        id: "ev-mud",
        title: "Red Clay Boot Print",
        category: "forensic",
        detail: "Wet conservatory clay on the orchid podium matches the exact tread of Julian Crane's leather loafers.",
      },
      {
        id: "ev-badge",
        title: "Door Access Log",
        category: "log",
        detail: "Keycard reader recorded badge #204 (Julian Crane) unlocking the Glass Conservatory at 21:18.",
      },
      {
        id: "ev-glass",
        title: "Shattered Terrarium",
        category: "physical",
        detail: "Glass shards landed outward onto the walkway, proving the latch was forced from inside after entry.",
      },
    ],
    timelineEvents: [
      {
        id: "ev-t1",
        title: "Vents Sealed",
        description: "Mira locks the greenhouse vents and departs the wing.",
        timestamp: "20:50",
      },
      {
        id: "ev-t2",
        title: "Power Flicker",
        description: "Basement breaker trips and Camera C2 goes offline briefly.",
        timestamp: "21:15",
      },
      {
        id: "ev-t3",
        title: "Badge #204 Entry",
        description: "The curator's keycard unlocks the Glass Conservatory door.",
        timestamp: "21:18",
      },
      {
        id: "ev-t4",
        title: "Emergency Chime",
        description: "Alarm triggers as Guard Lin finds muddy tracks heading out.",
        timestamp: "21:30",
      },
    ],
    initialTimelineOrder: ["ev-t3", "ev-t1", "ev-t4", "ev-t2"],
    correctTimelineOrder: ["ev-t1", "ev-t2", "ev-t3", "ev-t4"],
    contradictionStatementId: "st-julian",
    culpritId: "s-julian",
    explanation:
      "Julian claimed he never left the East Wing tea lounge or touched wet soil, directly contradicting badge log #204 (21:18) and the matching red clay loafer print on the podium.",
    hints: [
      "Compare Julian Crane's statement against the Door Access Log and Red Clay Boot Print.",
      "The timeline begins with Mira sealing the vents before the 21:15 power flicker.",
      "Badge #204 belongs to Julian Crane — he used the blackout window to enter and take the orchid.",
    ],
  },
  {
    id: "case-signal-under-ice",
    title: "Case 02 — Signal Under Ice",
    briefing:
      "An unauthorized encrypted burst beamed coordinates off Polar Station Vega. Uncover the falsified witness claim, order the 4 logged events, and accuse the mole.",
    difficulty: "medium",
    suspects: [
      {
        id: "s-sora",
        name: "Sora Takahashi",
        role: "Acoustic Engineer",
        alibiSummary: "Worked on ice-core logs then stayed in the mess hall from 22:20 to 23:05.",
      },
      {
        id: "s-devon",
        name: "Devon Brooks",
        role: "Radio Officer",
        alibiSummary: "Claims the HF transmitter was completely powered down after 22:00.",
      },
      {
        id: "s-petra",
        name: "Petra Novak",
        role: "Glaciologist",
        alibiSummary: "Joined Sora in the mess hall from 22:20 until the station alarm sounded.",
      },
      {
        id: "s-owen",
        name: "Owen Mercer",
        role: "Logistics Lead",
        alibiSummary: "Checked fuel drums in Hangar West during the transmission window.",
      },
    ],
    statements: [
      {
        id: "st-sora",
        witnessName: "Sora Takahashi",
        role: "Acoustic Engineer",
        text: "Petra and I entered the mess hall around 22:20 for late tea and never left until the satellite alarm woke the corridor.",
      },
      {
        id: "st-devon",
        witnessName: "Devon Brooks",
        role: "Radio Officer",
        text: "I posted the manual shutdown notice at 22:00. The HF transmitter was powered down all night — nobody could beam coordinates off-station.",
      },
      {
        id: "st-petra",
        witnessName: "Petra Novak",
        role: "Glaciologist",
        text: "I heard the auxiliary generator groan right before the alarm, though I was still sitting beside Sora in the mess hall.",
      },
      {
        id: "st-owen",
        witnessName: "Owen Mercer",
        role: "Logistics Lead",
        text: "Hangar West was sealed against the wind. The only thing moving outside was the relay dish twitching north.",
      },
    ],
    evidence: [
      {
        id: "ev-carrier",
        title: "Satellite Relay Burst",
        category: "digital",
        detail: "Automated relay telemetry recorded a 42-second burst on 14.2 MHz at 22:47 from Station Vega's HF antenna.",
      },
      {
        id: "ev-glove",
        title: "Copper Splice & Fibers",
        category: "physical",
        detail: "Insulated bypass wire and frost-burn fibers matching Devon's radio mitt were recovered behind the relay switch.",
      },
      {
        id: "ev-power",
        title: "Generator Load Chart",
        category: "log",
        detail: "Station power spiked by +1.8 kW between 22:45 and 22:49, matching HF transmission draw.",
      },
      {
        id: "ev-thermal",
        title: "Mess Hall Thermal Cam",
        category: "digital",
        detail: "Thermal footage confirms Sora and Petra remained seated continuously from 22:20 through 23:05.",
      },
    ],
    timelineEvents: [
      {
        id: "ev-s1",
        title: "Shutdown Notice Posted",
        description: "Devon logs the manual HF radio shutdown notice.",
        timestamp: "22:00",
      },
      {
        id: "ev-s2",
        title: "Mess Hall Gathering",
        description: "Sora and Petra arrive in the mess hall under thermal camera.",
        timestamp: "22:20",
      },
      {
        id: "ev-s3",
        title: "Generator Spike & Burst",
        description: "Power jumps +1.8 kW as the antenna beams an unauthorized packet.",
        timestamp: "22:45",
      },
      {
        id: "ev-s4",
        title: "Satellite Alarm",
        description: "Automated security flags the rogue relay transmission.",
        timestamp: "23:05",
      },
    ],
    initialTimelineOrder: ["ev-s4", "ev-s2", "ev-s1", "ev-s3"],
    correctTimelineOrder: ["ev-s1", "ev-s2", "ev-s3", "ev-s4"],
    contradictionStatementId: "st-devon",
    culpritId: "s-devon",
    explanation:
      "Devon insisted the HF transmitter stayed powered down after 22:00, yet the satellite relay logged a 14.2 MHz burst at 22:47 alongside a +1.8 kW power spike and fibers from his radio mitt.",
    hints: [
      "Check which witness claimed the HF transmitter could not have operated after 22:00.",
      "The manual shutdown notice came first, followed by the mess hall thermal log, the power spike, and finally the alarm.",
      "Devon's radio mitt left fibers right behind the bypassed relay switch.",
    ],
  },
  {
    id: "case-silent-vault",
    title: "Case 03 — The Silent Vault Auction",
    briefing:
      "During a televised gala, the Starlight Sapphire folio was swapped for a weighted decoy inside Sub-Level B. Isolate the impossible statement, reconstruct the exact sequence, and identify the inside thief.",
    difficulty: "hard",
    suspects: [
      {
        id: "s-claire",
        name: "Claire Beaumont",
        role: "Appraiser",
        alibiSummary: "Cleared airport customs with the printed catalog at 19:10.",
      },
      {
        id: "s-marcus",
        name: "Marcus Hale",
        role: "Auctioneer",
        alibiSummary: "Led live bidding on stage under continuous broadcast camera from 19:20 to 20:00.",
      },
      {
        id: "s-priya",
        name: "Priya Nair",
        role: "Vault Technician",
        alibiSummary: "Claims she handed her biometric override key to Marcus at 18:30.",
      },
      {
        id: "s-henrik",
        name: "Henrik Lind",
        role: "Buyer Proxy",
        alibiSummary: "Seated in the front row waiting for the final lot inspection.",
      },
    ],
    statements: [
      {
        id: "st-claire",
        witnessName: "Claire Beaumont",
        role: "Appraiser",
        text: "I left the auction hall before dusk and cleared customs with the spare catalog at 19:10; I never visited Sub-Level B.",
      },
      {
        id: "st-marcus",
        witnessName: "Marcus Hale",
        role: "Auctioneer",
        text: "Once bidding began at 19:20, I held the stage gavel nonstop for forty minutes until the guards halted Lot 9.",
      },
      {
        id: "st-priya",
        witnessName: "Priya Nair",
        role: "Vault Technician",
        text: "I handed my biometric override key to Marcus at 18:30 and never returned to Sub-Level B after dinner.",
      },
      {
        id: "st-henrik",
        witnessName: "Henrik Lind",
        role: "Buyer Proxy",
        text: "When the decoy crate rolled out right before 20:00, the lead seal smelled faintly of fresh solvent dust.",
      },
    ],
    evidence: [
      {
        id: "ev-biometric",
        title: "Biometric Override Audit",
        category: "log",
        detail: "Sub-Level B requires both live thumbprint and retina scan bound solely to Priya Nair. Access was granted at 19:42.",
      },
      {
        id: "ev-broadcast",
        title: "Main Stage Broadcast Feed",
        category: "digital",
        detail: "Uninterrupted HD footage shows Marcus Hale on stage holding the gavel from 19:20 to 20:00.",
      },
      {
        id: "ev-uv",
        title: "UV Transfer Dust",
        category: "forensic",
        detail: "Invisible UV marker dust from the decoy crate transfer dusted Priya Nair's left sleeve cuff.",
      },
      {
        id: "ev-customs",
        title: "Signed Courier Manifest",
        category: "log",
        detail: "Airport customs logged Claire Beaumont's physical signature at Terminal 2 at 19:10.",
      },
    ],
    timelineEvents: [
      {
        id: "ev-v1",
        title: "Vault Standby Mode",
        description: "Dinner bell rings and Sub-Level B enters standby guard protocol.",
        timestamp: "18:30",
      },
      {
        id: "ev-v2",
        title: "Live Bidding Opens",
        description: "Marcus steps onto the broadcast stage with the gavel.",
        timestamp: "19:20",
      },
      {
        id: "ev-v3",
        title: "Biometric Vault Entry",
        description: "Retina-and-thumbprint override unlocks Sub-Level B.",
        timestamp: "19:42",
      },
      {
        id: "ev-v4",
        title: "Decoy Crate Swapped",
        description: "Weighted decoy crate replaces the sapphire folio before inspection.",
        timestamp: "19:55",
      },
    ],
    initialTimelineOrder: ["ev-v2", "ev-v4", "ev-v1", "ev-v3"],
    correctTimelineOrder: ["ev-v1", "ev-v2", "ev-v3", "ev-v4"],
    contradictionStatementId: "st-priya",
    culpritId: "s-priya",
    explanation:
      "Priya claimed she handed her biometric override to Marcus at 18:30, which is impossible: Marcus was live on stage at 19:42, and the lock requires Priya's live retina and thumbprint. UV dust confirms she handled the decoy crate.",
    hints: [
      "Read the Biometric Override Audit carefully — can Priya's override really be handed off to someone else?",
      "Vault standby (dinner bell) comes before live bidding; the biometric unlock precedes the decoy crate swap.",
      "UV transfer dust places Priya Nair directly beside the swapped decoy crate.",
    ],
  },
];

export interface EchoDetectiveState {
  caseId: string;
  difficulty: Difficulty;
  timelineOrder: string[];
  flaggedContradictionId: string | null;
  accusedSuspectId: string | null;
  hintsUsed: number;
  revealedHints: string[];
  attempts: number;
  maxAttempts: number;
  solved: boolean;
  failed: boolean;
  lastFeedback: string;
}

export type EchoDetectiveAction =
  | { type: "flag_contradiction"; statementId: string }
  | { type: "move_timeline_event"; eventId: string; direction: "up" | "down" }
  | { type: "set_timeline"; order: string[] }
  | { type: "accuse"; suspectId: string }
  | { type: "hint" }
  | { type: "submit_case" };

export interface EchoDetectivePublicView {
  runtime: "echo-detective";
  caseId: string;
  title: string;
  briefing: string;
  suspects: DetectiveSuspect[];
  statements: WitnessStatement[];
  evidence: EvidenceCard[];
  timelineOrder: string[];
  timelineEvents: TimelineEventPublic[];
  flaggedContradictionId: string | null;
  accusedSuspectId: string | null;
  hintsUsed: number;
  revealedHints: string[];
  attempts: number;
  maxAttempts: number;
  solved: boolean;
  failed: boolean;
  revealedSolution?: RevealedCaseSolution;
  score: number;
  lastFeedback: string;
}

const rules = new RulesEngine();

function getCase(id: string): EchoDetectiveCase {
  return CASES.find((c) => c.id === id) ?? CASES[0]!;
}

function computeScore(state: EchoDetectiveState): number {
  if (!state.solved) return 0;
  const mult = rules.difficultyMultiplier(state.difficulty);
  const base = 300;
  const hintPenalty = state.hintsUsed * 35;
  const attemptPenalty = Math.max(0, state.attempts - 1) * 40;
  return Math.max(50, Math.round((base - hintPenalty - attemptPenalty) * mult));
}

function isExactOrder(actual: string[], expected: string[]): boolean {
  if (actual.length !== expected.length) return false;
  return actual.every((id, idx) => id === expected[idx]);
}

function isValidPermutation(candidate: string[], expected: string[]): boolean {
  if (candidate.length !== expected.length) return false;
  const set = new Set(candidate);
  if (set.size !== expected.length) return false;
  return expected.every((id) => set.has(id));
}

export const echoDetectiveManifest: GameManifest = {
  id: "builtin-echo-detective",
  slug: "echo-detective",
  version: "1.0.0",
  title: "Echo Detective",
  tagline: "Spot the contradiction, rebuild the timeline, unmask the culprit.",
  description:
    "A forensic mystery investigation game with three handcrafted cases. Cross-examine witness statements against physical evidence, reorder 4 chronological events, and submit your indictment. Secret solutions stay strictly hidden server-side until closed.",
  category: "mystery",
  modes: ["single-player"],
  capabilities: ["timeline-evidence", "save-resume"],
  difficulties: ["easy", "medium", "hard"],
  minPlayers: 1,
  maxPlayers: 1,
  estimatedMinutes: 7,
  accentColor: "#A78BFA",
  secondaryColor: "#22D3EE",
  artworkKey: "echo-detective",
  instructions: [
    "Review every Evidence Card and compare them against the Witness Statements.",
    "Flag the single witness statement that contradicts the physical evidence.",
    "Reorder the 4 Timeline Events from earliest to latest.",
    "Select your accused culprit and click Submit Case. Request hints anytime for -35 pts.",
  ],
  tags: ["mystery", "detective", "timeline", "forensics", "evidence"],
  author: "PLAYFORGE Core",
};

export const echoDetectiveGame = defineGame<
  EchoDetectiveState,
  EchoDetectiveAction,
  Record<string, unknown>,
  EchoDetectivePublicView
>({
  manifest: echoDetectiveManifest,
  createInitialState(ctx) {
    const chosen = CASES.find((c) => c.difficulty === ctx.difficulty) ?? CASES[0]!;
    const maxAttempts = ctx.difficulty === "hard" ? 2 : ctx.difficulty === "medium" ? 3 : 4;
    return {
      caseId: chosen.id,
      difficulty: ctx.difficulty,
      timelineOrder: [...chosen.initialTimelineOrder],
      flaggedContradictionId: null,
      accusedSuspectId: null,
      hintsUsed: 0,
      revealedHints: [],
      attempts: 0,
      maxAttempts,
      solved: false,
      failed: false,
      lastFeedback: "Dossier opened. Flag the contradicted statement, order the timeline, and accuse the culprit.",
    };
  },
  validateAction(state, action) {
    if (state.solved || state.failed) {
      return { ok: false, reason: "Case is already closed. Restart to investigate again." };
    }
    if (!action || typeof action !== "object") {
      return { ok: false, reason: "Invalid action." };
    }
    const chosen = getCase(state.caseId);

    if (action.type === "flag_contradiction") {
      if (!chosen.statements.some((s) => s.id === action.statementId)) {
        return { ok: false, reason: "Unknown witness statement ID." };
      }
      return { ok: true };
    }
    if (action.type === "move_timeline_event") {
      const idx = state.timelineOrder.indexOf(action.eventId);
      if (idx === -1) {
        return { ok: false, reason: "Unknown timeline event ID." };
      }
      if (action.direction !== "up" && action.direction !== "down") {
        return { ok: false, reason: "Direction must be 'up' or 'down'." };
      }
      if (action.direction === "up" && idx === 0) {
        return { ok: false, reason: "Event is already first on the timeline." };
      }
      if (action.direction === "down" && idx === state.timelineOrder.length - 1) {
        return { ok: false, reason: "Event is already last on the timeline." };
      }
      return { ok: true };
    }
    if (action.type === "set_timeline") {
      if (!Array.isArray(action.order) || !isValidPermutation(action.order, chosen.correctTimelineOrder)) {
        return { ok: false, reason: "Timeline order must contain every case event exactly once." };
      }
      return { ok: true };
    }
    if (action.type === "accuse") {
      if (!chosen.suspects.some((s) => s.id === action.suspectId)) {
        return { ok: false, reason: "Unknown suspect ID." };
      }
      return { ok: true };
    }
    if (action.type === "hint") {
      if (state.hintsUsed >= chosen.hints.length) {
        return { ok: false, reason: "All case hints have already been revealed." };
      }
      return { ok: true };
    }
    if (action.type === "submit_case") {
      if (!state.flaggedContradictionId) {
        return { ok: false, reason: "Flag a contradicted witness statement before submitting." };
      }
      if (!state.accusedSuspectId) {
        return { ok: false, reason: "Accuse a suspect before submitting." };
      }
      return { ok: true };
    }
    return { ok: false, reason: "Unknown action type." };
  },
  reduce(state, action) {
    const chosen = getCase(state.caseId);

    if (action.type === "flag_contradiction") {
      const st = chosen.statements.find((s) => s.id === action.statementId)!;
      return {
        state: {
          ...state,
          flaggedContradictionId: action.statementId,
          lastFeedback: `Flagged ${st.witnessName}'s statement as contradicted.`,
        },
      };
    }

    if (action.type === "move_timeline_event") {
      const order = [...state.timelineOrder];
      const idx = order.indexOf(action.eventId);
      const swapIdx = action.direction === "up" ? idx - 1 : idx + 1;
      const tmp = order[idx]!;
      order[idx] = order[swapIdx]!;
      order[swapIdx] = tmp;
      const ev = chosen.timelineEvents.find((e) => e.id === action.eventId)!;
      return {
        state: {
          ...state,
          timelineOrder: order,
          lastFeedback: `Moved "${ev.title}" ${action.direction} on the timeline.`,
        },
      };
    }

    if (action.type === "set_timeline") {
      return {
        state: {
          ...state,
          timelineOrder: [...action.order],
          lastFeedback: "Timeline sequence updated.",
        },
      };
    }

    if (action.type === "accuse") {
      const suspect = chosen.suspects.find((s) => s.id === action.suspectId)!;
      return {
        state: {
          ...state,
          accusedSuspectId: action.suspectId,
          lastFeedback: `Selected ${suspect.name} as prime suspect.`,
        },
      };
    }

    if (action.type === "hint") {
      const hintText = chosen.hints[state.hintsUsed]!;
      return {
        state: {
          ...state,
          hintsUsed: state.hintsUsed + 1,
          revealedHints: [...state.revealedHints, hintText],
          lastFeedback: `Lead unlocked (-35 pts): ${hintText}`,
        },
        feedback: `Lead unlocked: ${hintText}`,
      };
    }

    // submit_case
    const contradictionOk = state.flaggedContradictionId === chosen.contradictionStatementId;
    const timelineOk = isExactOrder(state.timelineOrder, chosen.correctTimelineOrder);
    const suspectOk = state.accusedSuspectId === chosen.culpritId;
    const verifiedCount = (contradictionOk ? 1 : 0) + (timelineOk ? 1 : 0) + (suspectOk ? 1 : 0);
    const attempts = state.attempts + 1;

    if (verifiedCount === 3) {
      return {
        state: {
          ...state,
          attempts,
          solved: true,
          lastFeedback: `Case Closed! Contradiction, timeline, and culprit all verified (3/3).`,
        },
        feedback: "Case Closed! Every lead checked out.",
      };
    }

    const failed = attempts >= state.maxAttempts;
    const summaryParts = [
      `Contradiction: ${contradictionOk ? "OK" : "Mismatch"}`,
      `Timeline: ${timelineOk ? "OK" : "Mismatch"}`,
      `Suspect: ${suspectOk ? "OK" : "Mismatch"}`,
    ].join(" · ");

    return {
      state: {
        ...state,
        attempts,
        failed,
        lastFeedback: failed
          ? `Case cold — out of indictments. (${verifiedCount}/3 verified: ${summaryParts})`
          : `Indictment rejected (${verifiedCount}/3 verified: ${summaryParts}). ${state.maxAttempts - attempts} attempt(s) left.`,
      },
      feedback: `${verifiedCount}/3 verified.`,
    };
  },
  getPublicView(state) {
    const chosen = getCase(state.caseId);
    const reveal = state.solved || state.failed;
    const culprit = chosen.suspects.find((s) => s.id === chosen.culpritId);

    return {
      runtime: "echo-detective",
      caseId: chosen.id,
      title: chosen.title,
      briefing: chosen.briefing,
      suspects: chosen.suspects.map((s) => ({ ...s })),
      statements: chosen.statements.map((s) => ({ ...s })),
      evidence: chosen.evidence.map((e) => ({ ...e })),
      timelineOrder: [...state.timelineOrder],
      timelineEvents: chosen.timelineEvents.map(({ id, title, description }) => ({
        id,
        title,
        description,
      })),
      flaggedContradictionId: state.flaggedContradictionId,
      accusedSuspectId: state.accusedSuspectId,
      hintsUsed: state.hintsUsed,
      revealedHints: [...state.revealedHints],
      attempts: state.attempts,
      maxAttempts: state.maxAttempts,
      solved: state.solved,
      failed: state.failed,
      revealedSolution: reveal
        ? {
            culpritId: chosen.culpritId,
            culpritName: culprit?.name ?? chosen.culpritId,
            contradictionStatementId: chosen.contradictionStatementId,
            correctTimelineOrder: [...chosen.correctTimelineOrder],
            timelineTimestamps: chosen.correctTimelineOrder.map((id) => {
              const ev = chosen.timelineEvents.find((e) => e.id === id)!;
              return { id: ev.id, timestamp: ev.timestamp, title: ev.title };
            }),
            explanation: chosen.explanation,
          }
        : undefined,
      score: computeScore(state),
      lastFeedback: state.lastFeedback,
    };
  },
  scorePlayer(state) {
    return computeScore(state);
  },
  evaluateOutcome(state) {
    if (state.solved) {
      return {
        status: "won",
        summary: `Solved ${getCase(state.caseId).title} in ${state.attempts} indictment(s).`,
      };
    }
    if (state.failed) {
      return {
        status: "lost",
        summary: `Out of indictments on ${getCase(state.caseId).title}.`,
      };
    }
    return { status: "ongoing" };
  },
});
