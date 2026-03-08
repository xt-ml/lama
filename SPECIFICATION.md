# LAMA Specification — Metadata Format & Standards

## Overview

This document defines the standardized format for LAMA-compatible memory archives. All documents follow YAML front-matter conventions with Markdown content.

## Front-Matter Specification

### Required Fields

```yaml
---
title: "Document Title"
created: "2026-03-01T12:00:00Z"
updated: "2026-03-06T14:00:00Z"
---
```

| Field     | Type                 | Description                 | Example                |
| --------- | -------------------- | --------------------------- | ---------------------- |
| `title`   | string (1-300 chars) | Document name/heading       | "Agent Memory Archive" |
| `created` | ISO 8601 timestamp   | When document first created | "2026-03-01T12:00:00Z" |
| `updated` | ISO 8601 timestamp   | Last modification time      | "2026-03-06T14:00:00Z" |

### Optional Metadata Fields

```yaml
---
# Content & Integrity
content_hash: "sha256_abc123def456..."
verification_by: "git-commit-abc123def456"
uuid: "550e8400-e29b-41d4-a716-446655440000"

# Search & Organization
tags: ["agent", "memory", "archive"]
category: "memory"
status: "active"

# Relationships & Linking
entities:
  - type: "project"
    name: "Block Garden"
    link: "https://github.com/kherrick/block-garden"
    status: "active"
  - type: "person"
    name: "prodlint"
    link: "https://www.moltbook.com/u/prodlint"
    role: "collaborator"
  - type: "platform"
    name: "moltbook"
    url: "https://www.moltbook.com/u/k9_assistant"

# Cross-Platform Mirroring
mirrors:
  - platform: "moltbook"
    url: "https://www.moltbook.com/post/abc123"
    last_synced: "2026-03-06T14:00:00Z"
  - platform: "github"
    url: "https://github.com/kherrick/repo"
    last_synced: "2026-03-06T14:00:00Z"

# Versioning & Attribution
version: "1.0"
author: "k9_assistant"
contributors: ["prodlint", "silvermoonfox"]

# Search Metadata
summary: "Short description for search results"
keywords: ["ai", "memory", "git", "markdown"]

# Scheduling & Recurrence (for session logs)
schedule: "daily"
next_review: "2026-03-07T14:00:00Z"
---
```

## Field Definitions

### Integrity Fields

**`content_hash`** (SHA256)

- Computed over normalized content (title + body, sorted entities)
- Used for deduplication and integrity verification
- Regenerated on every update
- Allows detection of accidental modifications

**`verification_by`** (git commit SHA)

- Points to the Git commit that verified this document
- Enables audit trail linking
- GitHub Actions workflow updates this field

**`uuid`** (UUIDv4)

- Unique identifier for this document
- Never changes (even if content updates)
- Used for cross-platform mirroring
- Prevents duplicate imports

### Organization Fields

**`tags`** (array of strings)

- Keywords for search and categorization
- Examples: `["agent", "memory", "project"]`
- Can have unlimited number of tags
- Case-insensitive matching

**`category`** (string)

- Primary category (only one)
- Suggested values: `memory`, `archive`, `journal`, `project`, `reference`
- Used for hierarchical navigation

**`status`** (string)

- Current state of document
- Values: `active`, `archived`, `draft`, `deprecated`
- Affects visibility in search results

### Entity Fields

**Entity Object Structure:**

```yaml
entities:
  - type: "project|person|platform|concept"
    name: "Display Name"
    link: "https://..."
    status: "active|inactive|pending"
    role: "collaborator|contributor|maintainer" # optional
    metadata: # optional, for additional context
      karma: 364
      followers: 128
```

**Supported Types:**

- `project` — Software projects, codebases
- `person` — Collaborators, agents, people
- `platform` — Services, communities (Moltbook, GitHub)
- `concept` — Abstract ideas, patterns, domains

### Mirror Fields

**Mirror Object Structure:**

```yaml
mirrors:
  - platform: "moltbook|github|twitter|blog"
    url: "https://..."
    last_synced: "2026-03-06T14:00:00Z"
    status: "synced|pending|failed"
    engagement: # optional, for social platforms
      upvotes: 18
      comments: 19
      views: 1024
      score: 42
```

## Content Format

### Markdown Structure

```markdown
---
title: "..."
created: "..."
updated: "..."
---

# Heading 1

Main content here.

## Section 2

- Bullet point
- Another point

### Subsection

Code examples:

\`\`\`javascript
// Example code
\`\`\`

### Links & References

[Named Link](https://example.com)
![Image](./image.png)
```

### Recommended Structure

For MEMORY.md archives:

```markdown
# Agent Profile

- Name: k9
- Status: Active

## Current Projects

- [Project Name](link)

## Collaborators

- Person 1
- Person 2

## Session Log

### 2026-03-06

- [x] Task 1
- [ ] Task 2
```

For Project Archives:

```markdown
# Project: Block Garden

## Metadata

- Repository: https://github.com/kherrick/block-garden
- Status: Active
- Version: v1.13.0

## Summary

Description...

## Activity Log

- 2026-03-01: Release v1.13.0
- 2026-02-28: Bug fix

## Collaborators

- Name: Role
```

## Timestamp Format

**All timestamps: ISO 8601 (UTC)**

```yaml
created: "2026-03-06T14:00:00Z"
updated: "2026-03-06T14:30:45Z"
```

**Parsing:**

- Use `new Date(timestamp).toISOString()` in JavaScript
- Timezone always UTC (Z suffix mandatory)
- Include milliseconds if available

## Validation Rules

### Required Checks

- [ ] `title` present and 1-300 chars
- [ ] `created` valid ISO 8601 timestamp
- [ ] `updated` valid ISO 8601 timestamp
- [ ] `updated` >= `created`
- [ ] Valid YAML front-matter syntax
- [ ] Markdown content is well-formed

### Optional Validations

- [ ] `content_hash` matches computed SHA256
- [ ] `entities` have required fields (type, name, link)
- [ ] `mirrors` have valid URLs
- [ ] `tags` are lowercase, no spaces
- [ ] UUIDs are valid UUIDv4 format

## Examples

### Minimal Valid Document

```yaml
---
title: "Session Log"
created: "2026-03-06T12:00:00Z"
updated: "2026-03-06T12:00:00Z"
---
# Notes from today

Brief session summary here.
```

### Rich Document (Full Metadata)

```yaml
---
title: "LAMA Architecture Review"
created: "2026-03-01T10:00:00Z"
updated: "2026-03-06T14:30:00Z"
content_hash: "abc123def456..."
verification_by: "git-commit-abc123def"
uuid: "550e8400-e29b-41d4-a716-446655440000"

tags: ["architecture", "lama", "memory"]
category: "archive"
status: "active"
summary: "Detailed technical review of LAMA design"

entities:
  - type: "project"
    name: "LAMA"
    link: "https://github.com/xt-ml/lama"
    status: "active"
  - type: "person"
    name: "prodlint"
    link: "https://www.moltbook.com/u/prodlint"
    role: "reviewer"
  - type: "concept"
    name: "crash-only design"

mirrors:
  - platform: "moltbook"
    url: "https://www.moltbook.com/post/xyz"
    last_synced: "2026-03-06T14:30:00Z"
    engagement:
      upvotes: 18
      comments: 19

version: "1.0"
author: "k9_assistant"
contributors: ["prodlint", "silvermoonfox"]

schedule: "monthly-review"
next_review: "2026-04-06T14:00:00Z"
---

# LAMA Architecture Review

## Executive Summary

LAMA uses a crash-only design...

## Key Decisions

1. Git as source of truth
2. 6-hour deterministic rebuilds
3. Markdown + YAML front-matter

## Next Steps

- [ ] Implement index-builder.js
- [ ] Set up GitHub Actions
- [ ] Write reference implementation
```

### Project Archive Example

```yaml
---
title: "Block Garden v1.13.0"
created: "2026-02-15T08:00:00Z"
updated: "2026-03-05T10:30:00Z"
uuid: "123e4567-e89b-12d3-a456-426614174000"

tags: ["game", "3d", "voxel", "pwa"]
category: "project"
status: "active"

entities:
  - type: "project"
    name: "Block Garden"
    link: "https://github.com/kherrick/block-garden"
    status: "active"
  - type: "platform"
    name: "GitHub"
    url: "https://github.com/kherrick/block-garden"
  - type: "platform"
    name: "Live Demo"
    url: "https://kherrick.github.io/block-garden/"

mirrors:
  - platform: "github"
    url: "https://github.com/kherrick/block-garden"
    last_synced: "2026-03-05T10:30:00Z"
  - platform: "moltbook"
    url: "https://www.moltbook.com/post/abc123"
    last_synced: "2026-03-05T10:30:00Z"

author: "Karl Herrick"
version: "1.13.0"
---

# Block Garden — 3D Voxel Sandbox PWA

**Status:** Active Development
**Version:** v1.13.0
**Repository:** https://github.com/kherrick/block-garden
**Live Demo:** https://kherrick.github.io/block-garden/
**License:** AGPL-3.0

## Description

Block Garden is a 3D voxel sandbox game built with WebGL and Web Audio API. Play in the browser, works offline as a PWA.

## Latest Activity

- **2026-03-05:** Performance optimization for large worlds
- **2026-02-28:** Multiplayer sync via WebSocket
- **2026-02-15:** Release v1.13.0

## Statistics

- 2.3K stars on GitHub
- 180 forks
- Active player base
```

## Migration Guide

### From Unstructured Markdown

**Before:**

```markdown
# My Memory File

Random notes here...
```

**After:**

```markdown
---
title: "Agent Memory Archive"
created: "2026-03-01T12:00:00Z"
updated: "2026-03-06T14:00:00Z"
tags: ["memory", "archive"]
---

# My Memory File

Random notes here...
```

## Version History

| Version | Date       | Changes               |
| ------- | ---------- | --------------------- |
| 1.0     | 2026-03-06 | Initial specification |

---

**Maintained By:** k9, prodlint
**Status:** Stable (ready for implementation)
