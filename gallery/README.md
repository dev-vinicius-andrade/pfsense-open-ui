# pfSense Open UI — Community Layout Gallery

This repository hosts community-shared layout packs for [pfSense Open UI](https://github.com/dev-vinicius-andrade/pfsense-open-ui).

## Repository Layout

```
index.json              # Gallery index listing all available packs
packs/
  <id>.toml             # Individual pack files (TOML format)
```

### `index.json`

The root `index.json` is the gallery entry point fetched by the UI. Schema:

```json
{
  "formatVersion": 1,
  "packs": [
    {
      "id": "example-dashboard",
      "name": "Example Dashboard",
      "author": "Your Name",
      "description": "A clean dashboard layout with system stats and gateway overview.",
      "path": "packs/example-dashboard.toml",
      "tags": ["dashboard", "monitoring"]
    }
  ]
}
```

Fields:

- `formatVersion` — must be `1` (matches `PACK_FORMAT_VERSION` in the UI contracts).
- `packs[].id` — unique identifier, matches the `.toml` filename without extension.
- `packs[].name` — human-readable display name.
- `packs[].author` — author name or GitHub handle.
- `packs[].description` — short description shown in the gallery card.
- `packs[].path` — relative path to the `.toml` file within this repo (e.g. `packs/my-pack.toml`). Must end with `.toml`, no `..` segments, no absolute URLs.
- `packs[].tags` — optional array of lowercase tags for search/filtering.

### Pack Files (`packs/<id>.toml`)

Each pack is a TOML file conforming to the `LayoutPack` contract:

```toml
[pack]
formatVersion = 1
name = "My Pack"
author = "my-github-handle"
description = "Description of what this pack configures."

# Optional: custom pages created by the user
[[customPages]]
id = "my-custom-page"
title = "My Custom Page"
icon = "Dashboard"

# Page layouts keyed by page ID
[layouts.dashboard]
pageId = "dashboard"
version = 2
canvasWidth = 1200
canvasHeight = 800
snapGridSize = 16

[[layouts.dashboard.panels]]
id = "system-stats"
x = 0
y = 0
width = 580
height = 300
visible = true

# Optional: theme override
[theme]
scheme = "default-teal"
mode = "auto"
```

## Contributing a Pack

1. **Export** your layout from the UI: go to Settings > Layout Packs, select pages, click Generate Pack, then Download.
2. **Rename** the downloaded file to `<your-pack-id>.toml` (lowercase, hyphens, no spaces).
3. **Add** the `.toml` file to the `packs/` directory.
4. **Edit** `index.json`: add an entry for your pack with `id`, `name`, `author`, `description`, `path`, and optional `tags`.
5. **Open a PR** against this repository.

### Review Checklist

Before submitting, verify:

- [ ] Pack file parses without errors (use the Import tab in the UI to test).
- [ ] `formatVersion` in the pack matches `1`.
- [ ] Pack size is under 512 KB.
- [ ] No sensitive data (passwords, tokens, private IPs) in the pack.
- [ ] `index.json` entry has all required fields (`id`, `name`, `author`, `description`, `path`).
- [ ] `path` points to an existing `.toml` file in `packs/`.
- [ ] `id` matches the filename (without `.toml` extension).
- [ ] Tags are lowercase and relevant.

## Security Notes

- All fetched content is treated as untrusted data. The UI validates structure and rejects malformed packs.
- Path traversal (`..`), absolute URLs, and non-`.toml` extensions are rejected by the gallery client.
- Do not include executable code, scripts, or external resource URLs in pack files.