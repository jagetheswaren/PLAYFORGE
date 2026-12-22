name: Bug Report
description: Report a bug in a PLAYFORGE game, engine, Studio, API, or Remix workflow.
title: "[Bug]: "
labels: ["bug"]
body:
  - type: input
    id: area
    attributes:
      label: Affected Area / Game Slug
      placeholder: e.g. fusion-2048, studio, api, multiplayer, remix
    validations:
      required: true
  - type: textarea
    id: description
    attributes:
      label: What happened?
      description: Clear description of the bug.
    validations:
      required: true
  - type: textarea
    id: repro
    attributes:
      label: Steps to reproduce
      placeholder: |
        1. Navigate to...
        2. Run action...
        3. Observe error...
    validations:
      required: true
  - type: input
    id: env
    attributes:
      label: Environment
      placeholder: e.g. Node 22.x / Windows / Chrome / SQLite or MongoDB
