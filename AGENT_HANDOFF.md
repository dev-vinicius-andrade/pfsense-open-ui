# Agent handoff: where the project stands

Start here. Snapshot of 2026-12-29: `main` after pull request 115, release v1.14.4.

| Read next | For |
|-----------|-----|
| `CLAUDE.md` | architecture and conventions |
| `docs/PARITY.md` | what the pfSense web interface does that this UI does not |
| `HANDOFF.md` | detailed history; newest sections are at the bottom, older "next steps" may be stale |

## Goal

Replace pfSense's own web interface: everything possible there must be possible here, with easy on-box install and a
UI the user can customise.

## Done

- Canvas layouts, panels, themes, shapes, widgets, keybinds, `config.toml` includes, starter gallery, custom pages.
- One-line installer and tag-driven releases (`install.sh`, `.github/workflows/release.yml`).
- Companion PHP endpoints (`companion/`) for what the pfSense REST API does not offer.
- Parity waves one and two: interfaces and interface types, routing, DNS, DHCP and DHCPv6, VPN, system settings,
  recovery, updates, diagnostics, captive portal, packages (ACME, HAProxy, BIND, FreeRADIUS).
- v1.14.1: companion endpoints install again (v1.14.0 is broken, do not install it).
- v1.14.2: command prompt. v1.14.3: terminal stylesheet and graph views. v1.14.4: failed config writes are reported.
- v1.14.4 is installed on the lab firewall: 58 endpoints, `/ui/` answers, graph view save and delete checked.

## Left to do

Suggested order:

1. **Traffic shaper queues nested inside other queues are dropped on save** (the REST API keeps one level). Can lose
   settings. Not started.
2. User fields: expiry date, user certificates, authorized SSH keys, IPsec pre-shared key.
3. Updating bogons and URL tables, saved Wake-on-LAN devices, reordering watched services.
4. Section 2 of `docs/PARITY.md`, which needs companion endpoints (resolver advanced settings, shaper wizards,
   missing firewall rule options, limiter info, file editor).
5. Field-by-field comparison of the existing pages with the stock pages.

Never checked on a real firewall: PPPs and every form that needs a password or key, OpenVPN server and client,
IPsec phase 1/2 and mobile, wireless (no hardware), package pages (packages not installed there), captive portal
vouchers, files and HA sync, 6rd, interface DHCP/DHCPv6 modes, LDAP test, setup wizard, upgrade, configuration
restore, factory reset.

## How to work here

- Branch from `main`, open a pull request, merge it. No `Co-Authored-By` or other attribution lines.
- Before merging: `npx tsc -b`, `npm test`, `npm run lint` (warnings only), CI green.
- Delete a branch only after `gh pr view` says `MERGED`.

## Traps in the companion code

- A numbered list may be written only under a tag in `listtags()` (`/etc/inc/xmlparse.inc`); otherwise
  `config.xml` becomes invalid.
- Write the config only through `PfOpenUIConfigWrite.php` (a test enforces it).
- A file using a shared trait must `require_once` its `.php`: only `*.inc` autoloads. When checking class loading on
  a box, load each class alone in its own process, and search the install log for `WARNING`.

## Ask the owner first

- Publishing a tag or release (per release).
- Rebooting or shutting down the lab firewall, restoring a configuration on it, creating or changing VMs or snapshots.
- Anything that lifts an sshguard block. Repeated API requests without a valid session trigger that block.

Sign-ins to the firewall are the owner's: do not type the password, and do not run `npm run test:live` against the
box. A tab the owner signed in to may be used.
