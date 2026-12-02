# 📦 NaN•Web Ecosystem Packages (`packages/*`)

> [🇺🇦 Українська](./README.md) · 🇬🇧 English

Catalog of all `@nan0web/*` core modules. To verify any package locally, run `pnpm --filter @nan0web/<pkg> run test:all`. Development rules — in [packages/AGENTS.md](./AGENTS.md).

## 🧭 Contents

- [🧠 Core, Types & Formats (`core`)](#core-types-formats-core) (12)
- [💾 Databases, VFS & Sync (`data`)](#databases-vfs-sync-data) (9)
- [🔐 Identity, Security & Network (`auth-comm`)](#identity-security-network-auth-comm) (11)
- [🎨 Universal UI (OLMUI) & Adapters (`ui`)](#universal-ui-olmui-adapters-ui) (18)
- [🤖 AI, Inspection, Testing & Releases (`devtools`)](#ai-inspection-testing-releases-devtools) (7)
- [💼 Domain Modules & Content (`domain`)](#domain-modules-content-domain) (3)

**Status legend:** `🟢 active` — production-ready package · `🟡 wip` — work in progress · `⚪ draft` — draft / specification · `📝 content` — content module

## 🧠 Core, Types & Formats (`core`)

Fundamental contracts, typing, data models, and parsers with zero UI dependencies.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[co](./co)** | `3.6.0` | 🟢 active | — | Communication starts here with a simple Message. |
| **[core](./core)** | `3.5.1` | 🟢 active | — | Core application framework for nan0web with database handling, internationalization, and interface connectivity |
| **[csv0](./csv0)** | `3.6.0` | 🟢 active | — | CSV with FrontMatter (nan0/yaml) parser |
| **[event](./event)** | `3.4.0` | 🟢 active | — | Agnostic extendable Event System |
| **[html](./html)** | `3.4.0` | 🟢 active | — | HTML transformer and utilities. |
| **[logos](./logos)** | `3.4.0` | 🟢 active | — | Sovereign Logic Hub: Intent, Observer, and Identity models. |
| **[markdown](./markdown)** | `3.5.0` | 🟢 active | — | Markdown parser for nan0web |
| **[parser](./parser)** | — | ⚪ draft | — | Заготовка під універсальний пакет парсингу (наразі лише next.md). |
| **[pipeline](./pipeline)** | `3.4.0` | 🟡 wip | — | Abstract Node-based Pipeline Architecture for NanoWeb |
| **[transformer](./transformer)** | `3.4.0` | 🟢 active | — | Basic and agnostic transformer. |
| **[types](./types)** | `3.4.1` | 🟢 active | — | Universal system for managing data structures and types in JavaScript applications based on the nan0 philosophy where zero represents the universe. |
| **[xml](./xml)** | `3.4.0` | 🟢 active | — | A tiny XML encoder and decoder. |

## 💾 Databases, VFS & Sync (`data`)

Agnostic document DB, storage providers, catalogs, and differential deployment.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[catalog](./catalog)** | `3.4.0` | 🟡 wip | — | Universal catalog engine for NaN0Web — filtering, search, and data thinkers |
| **[catalog-watch](./catalog-watch)** | `3.4.0` | 🟡 wip | — | Lightweight catalog subscription watcher via HTTP HEAD + ETag. Zero-State Server. |
| **[db](./db)** | `3.6.1` | 🟢 active | — | Every data becomes a database. Agnostic document database and data manipulation utilities. |
| **[db-browser](./db-browser)** | `3.5.1` | 🟢 active | — | Browser Database client as extension of @nan0web/db |
| **[db-fs](./db-fs)** | `3.6.4` | 🟢 active | — | Database provider for nan•web with node:fs |
| **[db-redis](./db-redis)** | — | ⚪ draft | — | Запланований Redis-провайдер для @nan0web/db (поки що лише специфікація в next.md). |
| **[db-server](./db-server)** | `3.4.0` | 🟢 active | `nan0db` | HTTP server that exposes @nan0web/db via REST API |
| **[store](./store)** | `3.4.0` | 🟡 wip | `nan0store` | Global App Store & Registry for NaN0Web ecosystem |
| **[sync](./sync)** | `3.4.0` | 🟢 active | `nan0sync`, `nan0-sync` | High-performance site synchronization engine with remote manifests and atomic locks. |

## 🔐 Identity, Security & Network (`auth-comm`)

Authentication, cryptography, secret vault, HTTP, mail, and communications.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[auth](./auth)** | `3.4.0` | 🟡 wip | — | Sovereign Identity and Authorization Protocol for nan•web Matrix |
| **[auth-browser](./auth-browser)** | `3.4.0` | 🟢 active | — | Authentication client with password and social sign-in support. |
| **[auth-core](./auth-core)** | `3.4.0` | 🟢 active | — | Core auth primitives: User, Role, Membership, AccessControl, Password, Session |
| **[auth-node](./auth-node)** | `3.4.0` | 🟢 active | `nan0auth` | Authorization node.js server for nan0web |
| **[comment](./comment)** | `3.4.0` | 🟡 wip | — | Universal comment & feedback overlay for QA auditing and page annotation. Activate via URL param, hotkey, or nav toggle. |
| **[http](./http)** | `3.4.0` | 🟢 active | — | HTTP classes for nan0web |
| **[http-node](./http-node)** | `3.4.0` | 🟢 active | — | Node.js HTTP client and server built on native modules with minimal dependencies. |
| **[mail](./mail)** | `3.4.0` | 🟢 active | — | Mailing with the nodemailer and nano format and many channels to deliver nicely formatted messages |
| **[news](./news)** | `3.4.0` | 🟡 wip | `nan0news` | CnAI News Collector - Aggregates latest CnAI news from popular internet sources (HackerNews, Reddit, Twitter) with no API keys required |
| **[rss](./rss)** | `3.4.0` | ⚪ draft | — | Заготовка пакета RSS-стрічок (наразі лише package.json і next.md). |
| **[vault](./vault)** | `0.2.0` | 🟢 active | `nan0vault`, `skarb`, `vault` | Autonomous Steganographic Password & Secret Vault on NaN0Web Model-as-App architecture |

## 🎨 Universal UI (OLMUI) & Adapters (`ui`)

UI core, adapters for CLI, Web, Chat, Voice, icons, and localization.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[editor](./editor)** | `3.4.0` | 🟢 active | — | Pure logic Core for nan0web editors with optional UI adapters |
| **[i18n](./i18n)** | `3.4.1` | 🟢 active | `i18n`, `nan0i18n` | A tiny, zero-dependency i18n helper for Java•Script |
| **[icons](./icons)** | `3.4.0` | 🟢 active | — | Framework-agnostic SVG icons from react-icons sets — zero React dependency |
| **[ui](./ui)** | `3.5.0` | 🟢 active | — | NaN•Web UI. One application logic (algorithm) and many UI. |
| **[ui-cgi](./ui-cgi)** | — | ⚪ draft | — | Експериментальний CGI-адаптер вводу (src/InputAdapter.js, next.md). |
| **[ui-chat](./ui-chat)** | `3.4.0` | ⚪ draft | — | Conversation Visualization Adapter — OLMUI |
| **[ui-cli](./ui-cli)** | `3.5.2` | 🟢 active | `nan0cli0`, `nan0cli`, `nan0gallery` | NaN•Web UI CLI. Command line interface for One application logic (algorithm) and many UI. |
| **[ui-lit](./ui-lit)** | `3.4.0` | 🟢 active | — | Universal Web Components UI Kit on Lit — zero-dependency, data-driven, OLMUI-ready |
| **[ui-next](./ui-next)** | `3.4.0` | 🟡 wip | — | Next.js App Router Adapter for the NaN0Web OLMUI ecosystem |
| **[ui-payload](./ui-payload)** | `3.5.1` | 🟢 active | — | NaN0Web Universal Payload CMS UI Components Package (ImageCell, MapCell, BooleanCell, richtext) |
| **[ui-react](./ui-react)** | `3.4.0` | 🟢 active | `nan0play` | React UI components for nan0web with SSG and SSR support |
| **[ui-react-bootstrap](./ui-react-bootstrap)** | `3.4.0` | 🟢 active | — | Bootstrap integration for @nan0web/ui-react – declarative UI with React Bootstrap components and themes. |
| **[ui-robo](./ui-robo)** | `3.4.0` | ⚪ draft | — | Robotics Action Verification Adapter — OLMUI |
| **[ui-swift](./ui-swift)** | — | ⚪ draft | — | Запланований нативний Swift UI-адаптер (лише next.md і seed.md). |
| **[ui-telegram](./ui-telegram)** | — | ⚪ draft | — | Заготовка Telegram UI-адаптера (src/Adapter.js, next.md). |
| **[ui-tui](./ui-tui)** | — | ⚪ draft | — | Резервна директорія під Terminal UI (TUI) адаптер (порожня заготовка). |
| **[ui-voice](./ui-voice)** | `3.4.0` | ⚪ draft | — | Voice Prompt Verification Adapter — OLMUI |
| **[ui-web](./ui-web)** | `3.4.0` | 🟡 wip | — | Base web UI utilities for NaN0Web. |

## 🤖 AI, Inspection, Testing & Releases (`devtools`)

LLM abstractions, architecture auditing, TDD tools, PM-as-Code, and telemetry.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[ai](./ai)** | `3.7.1` | 🟢 active | `nan0ai` | Unified AI Kernel for the NaN0Web ecosystem (LLM provider abstraction) |
| **[changelog](./changelog)** | `3.4.0` | 🟢 active | — | A simple, typed, and tested API for working with CHANGELOG.md files |
| **[inspect](./inspect)** | `3.11.1` | 🟢 active | `nan0inspect` | Engineering inspection and quality control for the NaN0Web ecosystem. |
| **[log](./log)** | `3.4.0` | 🟢 active | — | A cross-platform Logger class that wraps console methods for both Node.js and browsers with consistent interface and streaming support. |
| **[release](./release)** | `3.9.1` | 🟢 active | `nan0release`, `release`, `serve` | Project Management as Code, Git-Native, GPG-Signed, Test-Driven |
| **[telemetry](./telemetry)** | `3.4.0` | 🟢 active | — | Observability layer for nan0web ecosystem. Collects, aggregates, and reports metrics from @nan0web/db. |
| **[test](./test)** | `3.4.0` | 🟢 active | `nan0test` | A test package with simple utilities for testing in node.js runtime |

## 💼 Domain Modules & Content (`domain`)

Applied packages for finance, education, and media content.

| Module | Version | Status | CLI | Description |
| :--- | :--- | :--- | :--- | :--- |
| **[finance](./finance)** | `3.4.0` | 🟢 active | — | Financial logic, formatting, and calculations for nan0web apps. |
| **[learn](./learn)** | — | ⚪ draft | — | Заготовка освітнього модуля (містить лише next.md та seed.md). |
| **[vlog](./vlog)** | — | 📝 content | — | Контент-репозиторій серій NaN•Web Vlog: сценарії, слайди та роадмапи випусків. |

---
> Auto-generated by [bin/indexator.js](../bin/indexator.js) (`pnpm run test:index`) · Modules in catalog: **60**
