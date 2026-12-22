/** Crisp cross-platform SVG tile & structure sprites for NEXUS ARENA and NEXUS FRONTIER. */
export function NexusSprite({
  kind,
  className = "h-6 w-6",
}: {
  kind: string;
  className?: string;
}) {
  switch (kind) {
    case "gem":
    case "crystal":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,2 20,9 12,22 4,9" fill="#4EC4B6" stroke="#A7F3D0" strokeWidth="1.2" />
          <polygon points="12,2 20,9 12,11" fill="#99F6E4" opacity="0.55" />
          <polygon points="12,11 4,9 12,22" fill="#0F766E" opacity="0.7" />
        </svg>
      );
    case "hazard":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 21,20 3,20" fill="#E05246" stroke="#FCA5A5" strokeWidth="1.2" />
          <rect x="11" y="9" width="2" height="5" rx="1" fill="#0B0D10" />
          <circle cx="12" cy="17" r="1.2" fill="#0B0D10" />
        </svg>
      );
    case "key":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="8" cy="12" r="4.5" fill="none" stroke="#E8A33D" strokeWidth="2.4" />
          <path d="M12.5 12H21M18 12v3.5M15.5 12v2.5" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "portal":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="#064E3B" stroke="#34D399" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#6EE7B7" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="2.2" fill="#A7F3D0" />
        </svg>
      );
    case "beacon":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 14.8,9.2 21.5,9.8 16.4,14.2 18,21 12,17.4 6,21 7.6,14.2 2.5,9.8 9.2,9.2" fill="#E8A33D" stroke="#FEF3C7" strokeWidth="1" />
        </svg>
      );
    case "forest":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="10.8" y="16" width="2.4" height="5" rx="0.8" fill="#78350F" />
          <polygon points="12,3 19,12 5,12" fill="#10B981" />
          <polygon points="12,8 20,17 4,17" fill="#059669" />
          <polygon points="12,3 12,12 5,12" fill="#34D399" opacity="0.45" />
        </svg>
      );
    case "quarry":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="4,18 9,8 15,10 20,18" fill="#64748B" stroke="#CBD5E1" strokeWidth="1" />
          <polygon points="9,8 13,18 4,18" fill="#94A3B8" opacity="0.55" />
          <path d="M11 12l4 3" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "ruin":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="5" width="16" height="3" rx="0.5" fill="#D97706" />
          <rect x="6" y="8" width="3" height="10" fill="#B45309" />
          <rect x="15" y="8" width="3" height="10" fill="#92400E" />
          <rect x="3" y="18" width="18" height="2.5" rx="0.5" fill="#78350F" />
        </svg>
      );
    case "relic_site":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,2 16,18 8,18" fill="#1E293B" stroke="#E8A33D" strokeWidth="1.3" />
          <circle cx="12" cy="11" r="2.2" fill="#FDE68A" />
          <rect x="6" y="18" width="12" height="3" rx="1" fill="#475569" />
        </svg>
      );
    case "outpost":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="12,3 21,10 3,10" fill="#E8A33D" stroke="#FEF3C7" strokeWidth="1" />
          <rect x="5" y="10" width="14" height="10" rx="1" fill="#334155" stroke="#94A3B8" strokeWidth="1" />
          <rect x="10" y="14" width="4" height="6" fill="#0B0D10" />
        </svg>
      );
    case "solar_relay":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="10.8" y="8" width="2.4" height="12" fill="#94A3B8" />
          <rect x="4" y="4" width="16" height="6" rx="1" fill="#0F766E" stroke="#5EEAD4" strokeWidth="1.2" />
          <path d="M9 4v6M15 4v6M4 7h16" stroke="#99F6E4" strokeWidth="0.9" />
          <circle cx="12" cy="20" r="2" fill="#E8A33D" />
        </svg>
      );
    case "dock":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="3" y="12" width="18" height="3" rx="0.8" fill="#B45309" stroke="#FCD34D" strokeWidth="0.8" />
          <rect x="6" y="8" width="2.5" height="11" fill="#78350F" />
          <rect x="15.5" y="8" width="2.5" height="11" fill="#78350F" />
          <path d="M2 19q3-2 6 0t6 0 6 0 2 0" fill="none" stroke="#38BDF8" strokeWidth="1.4" />
        </svg>
      );
    case "workshop":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="9" width="16" height="11" rx="1.2" fill="#374151" stroke="#9CA3AF" strokeWidth="1" />
          <path d="M4 9l4-4 4 4 4-4 4 4" fill="#D97706" />
          <circle cx="12" cy="14.5" r="2.8" fill="none" stroke="#FCD34D" strokeWidth="1.8" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3 10q3-2.5 6 0t6 0 6 0M3 15q3-2.5 6 0t6 0 6 0" fill="none" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        </svg>
      );
    default:
      return null;
  }
}
