$repos = @(
  "r4nd3l/Platformer",
  "abacchi00/elowen",
  "stellar-flame/browser-game",
  "mipearson/dungeondash",
  "TorresjDev/TS-Phaser-Game-Jumper",
  "mattiaa95/realmforge",
  "DarTGTtfd/NUVORA",
  "opd-ai/venture",
  "netnetdev/net-forge",
  "npmiaman/game-forge",
  "SihanXU/openworld",
  "phaserjs/phaser",
  "bobeff/open-source-games",
  "leereilly/games",
  "radek-sprta/awesome-game-remakes",
  "OpenSourceVideoGames/list",
  "digitsensitive/phaser3-typescript"
)
$results = @()
foreach ($r in $repos) {
  try {
    $raw = gh api "repos/$r" 2>$null
    if ($LASTEXITCODE -eq 0 -and $raw) {
      $j = $raw | ConvertFrom-Json
      $sha = ""
      try {
        $br = $j.default_branch
        $cRaw = gh api "repos/$r/commits/$br" --jq '.sha' 2>$null
        if ($LASTEXITCODE -eq 0 -and $cRaw) { $sha = $cRaw.Trim() }
      } catch {}
      $results += [PSCustomObject]@{
        repo = $j.full_name
        status = "OK"
        license = if ($j.license -and $j.license.spdx_id) { $j.license.spdx_id } else { "NONE" }
        language = if ($j.language) { $j.language } else { "Docs/Mixed" }
        stars = $j.stargazers_count
        forks = $j.forks_count
        sizeKb = $j.size
        pushedAt = $j.pushed_at
        defaultBranch = $j.default_branch
        pinnedSha = $sha
        archived = $j.archived
        description = $j.description
      }
    } else {
      $results += [PSCustomObject]@{ repo = $r; status = "NOT_FOUND_OR_PRIVATE"; license = "UNKNOWN" }
    }
  } catch {
    $results += [PSCustomObject]@{ repo = $r; status = "ERROR"; license = "UNKNOWN" }
  }
}
$results | ConvertTo-Json -Depth 4
