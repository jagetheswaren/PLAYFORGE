import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, MessageSquare, Play, Users, Wrench } from "lucide-react";
import type { GameManifestUI } from "../lib/api";

const COVER_SET = new Set([
  "storyverse",
  "mystery-grid",
  "word-wars",
  "classic-hangman",
  "brain-circuit",
  "timeloop",
  "code-dungeon",
  "pixel-quest",
  "kingdom-builder",
  "echo-detective",
  "escape-protocol",
  "infinite-cards",
  "quiz-arena",
  "fusion-2048",
  "nexus-arena",
  "nexus-frontier",
  "nexus-frontier-3d",
]);

export function getCoverUrl(artworkKey: string): string | null {
  return COVER_SET.has(artworkKey) ? `/covers/${artworkKey}.jpg` : null;
}

export function GameArtwork({
  artworkKey,
  accent,
  secondary,
  title,
  className = "",
}: {
  artworkKey: string;
  accent: string;
  secondary: string;
  title?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = getCoverUrl(artworkKey);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={title ? `${title} cover art` : artworkKey}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  // Fallback for custom Studio-created games without uploaded raster covers
  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(135deg, #13171D 0%, #1C212A 55%, ${accent}33 100%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-20 foundry-paper-dots"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-8 -right-8 h-32 w-32 rounded-full opacity-25"
        style={{ background: `radial-gradient(circle, ${secondary}, transparent 70%)` }}
        aria-hidden="true"
      />
      <div className="relative flex h-full items-end p-5">
        <span className="font-poster text-2xl font-bold uppercase tracking-wide text-white/80">
          {title ?? artworkKey.replace(/-/g, " ")}
        </span>
      </div>
    </div>
  );
}

export function GameCard({ game }: { game: GameManifestUI }) {
  return (
    <article className="foundry-card-interactive group flex flex-col overflow-hidden rounded-xl">
      <Link to={`/games/${game.slug}`} className="relative block aspect-[16/9] w-full overflow-hidden bg-foundry-bg">
        <GameArtwork
          artworkKey={game.artworkKey}
          accent={game.accentColor}
          secondary={game.secondaryColor}
          title={game.title}
          className="transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D10]/85 via-transparent to-transparent"
          aria-hidden="true"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span
            className="rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-950"
            style={{ backgroundColor: game.accentColor }}
          >
            {game.category}
          </span>
          {game.isPlugin && (
            <span className="inline-flex items-center gap-1 rounded bg-[#0B0D10]/85 px-1.5 py-0.5 font-mono text-[10px] text-amber-300 border border-amber-400/30">
              <Wrench className="h-2.5 w-2.5" /> Plugin
            </span>
          )}
          {game.isCustom && (
            <span className="rounded bg-[#0B0D10]/85 px-1.5 py-0.5 font-mono text-[10px] text-teal-300 border border-teal-400/30">
              Studio
            </span>
          )}
        </div>
        <span className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-foundry-amber px-2.5 py-1 text-[11px] font-bold text-foundry-bg opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0">
          <Play className="h-3 w-3 fill-current" /> Play
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/games/${game.slug}`}
            className="font-display text-[16px] font-bold text-foundry-ink leading-snug transition-colors group-hover:text-foundry-amber"
          >
            {game.title}
          </Link>
          <span className="shrink-0 font-mono text-[10px] text-foundry-dim mt-1">v{game.version}</span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-foundry-muted">
          {game.tagline}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] text-[11px] text-foundry-dim">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {game.estimatedMinutes}m
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {game.maxPlayers > 1 ? `1–${game.maxPlayers}` : "Solo"}
            </span>
            {game.capabilities.includes("sms-commands") && (
              <span className="inline-flex items-center gap-1 text-foundry-amber/90">
                <MessageSquare className="h-3 w-3" /> SMS
              </span>
            )}
          </div>
          <Link
            to={`/play/${game.slug}`}
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foundry-amber hover:underline"
          >
            Launch →
          </Link>
        </div>
      </div>
    </article>
  );
}
