# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users: homelab community / open-source users — self-hosters and pfSense CE administrators who install this UI as a modern replacement for the stock pfSense 2.9.0 web interface. They manage their own firewall daily: checking status, editing firewall rules and NAT, managing interfaces, VPNs and services. Sessions happen from both desktop browsers and phones.

## Product Purpose

A modern web UI for pfSense firewalls, consuming the pfSense REST API v2 (`pfSense-pkg-RESTAPI`). Long-term success: a full daily-driver replacement for the stock web interface — feature parity plus modern UX. Today it ships a complete panel framework (canvas LayoutBuilder with drag/resize, per-panel style and component configuration) over status, firewall, NAT, interfaces, VPN, services, system and monitoring surfaces.

## Positioning

The only pfSense UI where every panel is a draggable, resizable canvas widget with per-instance style and component configuration, persisted per user — stock pfSense offers fixed tabbed pages.

## Operating Context

- Served by pfSense nginx on an alternate port against a live appliance, and as a GitHub Pages demo (`https://dev-vinicius-andrade/pfsense-open-ui/`, `VITE_DEMO_MODE=true`) with mock data — the demo is the public face of the project and must stay convincing.
- Demo login: `admin` / `pfsense`.
- Admins configure once, then check in regularly: monitoring glances, occasional rule/config edits.

## Capabilities and Constraints

- Stack: React 19 + TypeScript + MUI + Vite + TanStack Query v5 + Zustand + React Router v7 + Recharts (established; see repo CLAUDE.md).
- All pages use the canvas LayoutBuilder: panels are draggable, resizable, and per-instance configurable; layouts persist in localStorage.
- Auth flows through the pfSense REST API; demo mode uses a client-side mock.
- Live and demo modes must unwrap identical `ApiResponse<T>` shapes.

## Brand Commitments

- pfSense terminology parity: labels and concepts (interfaces, NAT, aliases, gateways, tunables) match stock pfSense CE so firewall admins feel at home.
- "pfSense UI" name; demo branded "pfSense UI (Dev)".

## Evidence on Hand

- Working implementation: 9 page surfaces, ~29 panels, canvas edit mode with panel style editor.
- Playwright screenshot infrastructure and trace viewer exist for visual verification.
- No marketing content, testimonials or press: none may be fabricated.

## Product Principles

1. Firewall admin first: dense, scannable operational data; zero decorative fluff on Operate surfaces.
2. Terminology parity over novelty: an experienced pfSense admin must never have to relearn a name.
3. Customization is the differentiator: every panel honors its configuration; dead config keys are bugs.
4. Both themes first-class: dark and light equally supported.
5. Phone is a real client: layouts work at phone width.

## Accessibility & Inclusion

Standard web accessibility (semantic markup, keyboard support, contrast in both themes); no specific standard mandated yet.
