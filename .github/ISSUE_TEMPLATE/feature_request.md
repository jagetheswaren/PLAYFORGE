name: Feature / Game Remix Request
description: Propose a new engine capability, Studio tool, or permissively-licensed GitHub game remix.
title: "[Feature]: "
labels: ["enhancement"]
body:
  - type: textarea
    id: summary
    attributes:
      label: Summary
      description: What would you like to add or improve?
    validations:
      required: true
  - type: input
    id: upstream
    attributes:
      label: Upstream GitHub Repo & License (if remix request)
      placeholder: e.g. https://github.com/owner/repo (MIT)
  - type: textarea
    id: details
    attributes:
      label: Acceptance Criteria / Design Notes
    validations:
      required: false
