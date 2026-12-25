<!--
  README.md — PERMITPACKET STANDARD · Cloud Dynasty
  Structured according to the README.md Design Architecture.
  Pure GitHub-Flavored Markdown (no custom CSS or JavaScript required).
-->

<!-- ========================= HERO / BRANDING ========================= -->
<div align="center">

<img src="./src/assets/images/cloud_dynasty_hero_1798172357838.jpg" alt="PERMITPACKET STANDARD — Cloud Dynasty celestial horizon banner" width="100%" />

<h1>⚡ PERMITPACKET STANDARD</h1>

<p><strong>A structured permit application packet layer that bridges scanned attachments and wet-signed forms to CEQ-compatible, machine-readable data.</strong></p>

<p><em>Cloud Dynasty · Beyond Boundaries, Beyond Time.</em></p>

<p>
  <a href="./API_DOCUMENTATION.md">📚 Documentation</a> ·
  <a href="https://github.com/Vedrathod21/permitpacket-standard/discussions">💬 Discussions</a> ·
  <a href="https://github.com/Vedrathod21/permitpacket-standard/issues">🐛 Report an Issue</a>
</p>

<p>
  <img src="https://img.shields.io/github/stars/Vedrathod21/permitpacket-standard?style=for-the-badge&logo=github&color=C8A96B&label=STARS" alt="GitHub stars" />
  <img src="https://img.shields.io/github/forks/Vedrathod21/permitpacket-standard?style=for-the-badge&logo=github&color=315D91&label=FORKS" alt="GitHub forks" />
  <img src="https://img.shields.io/github/issues/Vedrathod21/permitpacket-standard?style=for-the-badge&logo=github&color=6550A0&label=ISSUES" alt="Open issues" />
  <img src="https://img.shields.io/badge/license-MIT%20(file%20pending)-AAB7C8?style=for-the-badge" alt="Project license status" />
</p>

<p>
  <img src="https://img.shields.io/badge/status-active-C8A96B?style=flat-square" alt="Project status: active" />
  <img src="https://img.shields.io/badge/version-1.1.0-315D91?style=flat-square" alt="Project version: 1.1.0" />
  <img src="https://img.shields.io/badge/platform-Node.js%2022%20%7C%20Web%20%7C%20CLI%20%7C%20REST-6550A0?style=flat-square" alt="Supported platforms" />
</p>

Built on Vision, United by Purpose, Defined by Infinity — package, validate, seal, and exchange portable `.json`, `.ppk.zip`, `.geojson`, CSV, and PDF permit packets without breaking paper-based agency workflows.

</div>

---

## 🧭 Navigation

- [🧑‍🔬 Introduction](#-introduction--who-i-am)
- [🎁 What You Build](#-what-you-build)
- [📌 Project Overview](#-what-is-this-project)
- [🎯 Problem Statement](#-problem-statement)
- [✨ Features](#-features)
- [🛠️ Tech Stack](#️-tech-stack)
- [📥 Installation](#-installation)
- [🚀 How to Use](#-how-to-use)
- [🏗️ Project Architecture](#️-project-architecture)
- [📊 Experiments & Benchmarks](#-engineering-experiments--benchmarks)
- [💡 Why Use This Project?](#-why-use-this-project)
- [🗺️ Roadmap](#️-roadmap)
- [❓ FAQ](#-frequently-asked-questions-faq)
- [🤝 Contributing](#-contributing)
- [🐛 Issues & Feedback](#-issues-and-feedback)
- [📄 License](#-license)
- [⭐ Support](#-support)
- [👤 Author](#-author--credits)

---

## 🧑‍🔬 Introduction — Who I Am

Hello! I'm **Rathod Ved Manishkumar**, an independent technology enthusiast passionate about innovation, programming, artificial intelligence, and building useful digital solutions. I enjoy exploring emerging technologies, learning new concepts, experimenting with ideas, and developing projects that can solve real-world problems.

My mission is to explore the possibilities of technology and contribute to the open-source community by building meaningful, practical, and innovative projects.

### Areas of Interest

- Artificial Intelligence (AI), Generative AI, and Large Language Models (LLMs)
- Agentic AI, AI agents, and intelligent systems
- Software development, automation, and productivity
- Open-source technology and developer tools
- Research, innovation, and emerging technologies
- Human emotional systems

### What I Do

- Explore modern technologies and AI innovations.
- Build and experiment with software projects.
- Research AI-powered tools and applications.
- Explore automation and intelligent systems.
- Learn through practical implementation.
- Share knowledge and contribute to open-source projects.

### My Technology Perspective

I am particularly interested in understanding how AI, intelligent agents, automation, and modern software technologies can work together to create useful solutions.

### Open-Source Vision

I believe open-source technology makes innovation accessible to everyone. My vision is to build, improve, and share projects that developers, learners, and technology enthusiasts can explore and benefit from.

### Collaboration

I welcome opportunities to connect with developers, researchers, innovators, and open-source enthusiasts. I am always interested in learning, exchanging ideas, and exploring meaningful collaborations.

### Personal Philosophy

> Keep learning. Think creatively. Build practically. Experiment continuously. Share knowledge. Innovate responsibly. Quality over quantity. Faith over time. Trust beyond time. Beyond boundaries. Beyond time.

*Exploring Technology. Building Ideas. Creating Possibilities.*

---

## 🎁 What You Build

- **Core domain:** Civic/environmental permitting infrastructure, structured document intelligence, compliance validation, and portable archive standards.
- **Primary capability:** Bridges scanned PDFs, raw text, and wet-signed forms into validated, CEQ-compatible PermitPacket containers (`.json`, `.ppk.zip`, `.geojson`, CSV, and PDF reports) with cryptographic integrity seals.
- **Target audience:** Permitting agencies, environmental reviewers, infrastructure applicants, compliance engineers, and civic-tech developers.
- **Main outcome:** Reduces manual re-keying and review rework while respecting real-world paper attachments and wet-signature evidence.
- **Project type:** Full-stack web workbench, TypeScript domain library, REST API (`/api` & `/api/v1`), and CLI tool (`npm run cli`).

---

## 🚀 What Is This Project?

**PERMITPACKET STANDARD** (branded under **Cloud Dynasty**) is a structured permit application packet layer built on **Node.js 22, TypeScript, Express, Vite, and React**. It helps applicants and agencies collect, inspect, validate, transition, sign, and exchange permit application records compatible with the **CEQ NEPA & Permitting Data and Technology Standard (v1.2)** while keeping original scanned attachments verifiable inside portable `.ppk.zip` containers.

### At a Glance

| Item | Details |
| :--- | :--- |
| **Project** | PERMITPACKET STANDARD — Cloud Dynasty |
| **Category** | Permitting Data Standard, Compliance Workbench & API |
| **Main purpose** | Bridge scanned paper attachments to structured, machine-readable permit packets |
| **Audience** | Agencies, applicants, environmental reviewers, and developers |
| **Current version** | `1.1.0` (backward-compatible with v1.0.0 packets via `migratePacket()`) |
| **Status** | Active |
| **License** | MIT stated in documentation (no standalone `LICENSE` file in root yet) |
| **Documentation** | [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md) · [`FEATURE_GUIDE.md`](./FEATURE_GUIDE.md) |

---

## 🎯 Problem Statement

Many permitting teams, environmental reviewers, and applicants face persistent challenges:

- Paper-oriented application packets, scanned PDFs, and wet-signed edge cases still arrive alongside digital submissions.
- Inconsistent form layouts across local, state, and federal jurisdictions slow intake and cause repeated back-and-forth rework.
- Unstructured attachments lack machine-readable metadata, cross-document validation, checksums, and auditable transition history.
- Proprietary portals lock permit records into vendor silos instead of portable, standards-aligned archives.

### Our Approach

PERMITPACKET STANDARD introduces a portable, validated packet container (`manifest.json` + `ceq_view.json` + verified `attachments/` + `README.txt` inside `.ppk.zip`) paired with deterministic form parsing, pure-JS PDF text-layer extraction, pluggable OCR/validation rules, canonical SHA-256 integrity seals, X.509 certificate inspection, RBAC-checked workflow transitions, and optional server-side Gemini advisory checks (`GEMINI_API_KEY`).

---

## ✨ Features

| Feature | Description |
| :--- | :--- |
| ⚡ **Cloud Dynasty Brand & 11-Tab Workbench** | Celestial Sovereignty design system with the Seven Pillars showcase (including The Light Realm) wired directly into the live 11-tab PermitPacket workbench. |
| 🧠 **Scan Bridge & Pluggable OCR** | Parses pasted/uploaded form text and extracts embedded text layers from FlateDecode PDFs locally (`server/ocr.ts`), with optional SSRF-checked external OCR webhooks and optional Gemini advisory extraction. |
| 🛡️ **Validation Engine & Plugin Registry** | Jurisdiction-configurable rule profiles and extensible `ValidationRulePlugin` hooks (`src/permitpacket/plugins.ts`) returning structured errors, warnings, and completeness scores. |
| 🔐 **Cryptographic Integrity, PKI & Auth** | Canonical manifest SHA-256 seals, local `node:crypto` X.509 PEM & detached RSA/ECDSA/Ed25519 verification (`pending_pki_verification` when unchained), plus per-user salted `scrypt` auth & HMAC-SHA256 Bearer RBAC. |
| 🔌 **Standards, CLI, Webhooks & Reports** | Versioned `/api/v1/*` REST API, OpenAPI 3.1 (`/api/openapi.json`), Draft 2020-12 JSON Schema (`/api/schema/json`), SSRF-safe HMAC-signed outbound webhooks, RFC 7946 GeoJSON export, CSV/PDF portfolio reports, and `npm run cli`. |

### Feature Showcase

<p align="center">
  <img src="./src/assets/images/cloud_dynasty_light_realm_1798172357051.jpg" alt="Cloud Dynasty — The Light Realm architectural pavilion featured inside the PermitPacket Standard showcase" width="85%" />
</p>

*Caption: The Light Realm (`05 · The Vision`) — high-contrast Eternal Ivory (`#F4F3EF`) architectural section within the Cloud Dynasty experience introducing clarity-first permitting workflows.*

---

## 🛠️ Tech Stack

Technologies verified directly from `package.json` and source modules:

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Language** | TypeScript `^5.7.2` | End-to-end typed domain library, server, CLI, and React UI |
| **Runtime** | Node.js `22` / `tsx` `^4.19.2` | Full-stack ESM execution (`server.ts`, CLI, tests, doc generator) |
| **Frontend** | React `^18.3.1`, Vite `^6.0.5`, Tailwind CSS `^4.3.5`, `lucide-react` | Cloud Dynasty showcase and 11-tab interactive workbench |
| **Backend** | Express `^4.21.2`, `multer` `^1.4.5-lts.2` | REST API (`/api` & `/api/v1`), file upload handling, Vite dev middleware |
| **Packaging & Docs** | `jszip` `^3.10.1`, `pdfkit` `^0.21.0`, `docx` `^9.21.0` | `.ppk.zip` containers, live Portfolio PDF reports, v1.1.0 DOCX/PDF deliverables |
| **Optional AI** | `@google/genai` `^3.12.0` | Server-side Gemini advisory analysis (`gemini-helium`, returns HTTP 503 if unset) |
| **Persistence** | Local atomic JSON + filesystem (`server/store.ts`) | Durable `data/packets.json`, `data/users.json`, `data/webhooks.json`, `data/attachments/` via `PacketRepository` adapter |
| **Testing** | `tsx` test scripts (`tests/*.test.ts`) | Unit, live HTTP integration, security/PKI/OCR/auth, and enterprise extension checks |

### Technical Expertise — Verified Technologies

<p align="left">
  <img src="https://skillicons.dev/icons?i=ts,nodejs,express,react,vite,tailwind&theme=dark" alt="Technologies verified in this repository: TypeScript, Node.js, Express, React, Vite, Tailwind CSS" />
</p>

*Verification note: Icons reflect only tools confirmed in `package.json` and application source files.*

---

## 📥 Installation

### Prerequisites

- **Node.js** `22.x` (or compatible modern Node with `node:crypto` X.509 support)
- **npm** (or Bun, matching `bun.lock`)
- Optional external providers (only if enabling advisory AI, external OCR webhooks, or CA chain verification)

### Clone the Repository

```bash
git clone https://github.com/Vedrathod21/permitpacket-standard.git
cd permitpacket-standard
```

### Install Dependencies

```bash
npm install
```

### Configure Environment

```bash
cp .env.example .env
```

All variables in `.env.example` are optional for local operation:

```env
# Optional server-side Gemini API key (returns HTTP 503 on /api/ai/* if unset)
GEMINI_API_KEY=

# Optional runtime configuration
PORT=3000
DATA_DIR=
MAX_UPLOAD_MB=20
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=120

# Optional authentication & RBAC enforcement
REQUIRE_AUTH=false
ADMIN_PASSCODE=

# Optional external OCR webhook (SSRF-checked)
OCR_PROVIDER_URL=
OCR_PROVIDER_API_KEY=

# Optional trusted root CA PEM for X.509 chain trust
PKI_TRUSTED_CA_PEM=

# Optional future cloud repository adapter references (see server/repository.ts)
DATABASE_URL=
STORAGE_BUCKET=
```

Never commit secrets, access tokens, passwords, or private keys.

---

## 🚀 How to Use

### Quick Start

```bash
npm run dev
```

Open `http://localhost:3000` in your browser. Click **Enter Workbench** from the Cloud Dynasty entrance to access all 11 tabs, or click any Ecosystem division or live packet row directly.

### Production Build & Type Check

```bash
npm run lint
npm run build
npm start
```

### CLI Tool Example

```bash
npm run cli -- demo
npm run cli -- validate path/to/packet.json
npm run cli -- seal path/to/packet.json
npm run cli -- schema
```

Available CLI commands: `validate`, `info`, `ceq`, `geojson`, `seal`, `schema`, `demo`, `help`.

### API Usage

All endpoints are served under both `/api/*` and `/api/v1/*`. Live specification: `GET /api/openapi.json`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, version (`1.1.0`), persistence mode, AI flag |
| `GET` | `/api/capabilities` | Honest runtime capability flags (auth, OCR, PKI, AI, storage) |
| `GET` / `POST` | `/api/packets` | List or create PermitPacket records |
| `GET` / `PUT` / `DELETE` | `/api/packets/:id` | Read, update (re-validate & audit), or delete a packet |
| `GET` | `/api/packets/:id/integrity` | Compute canonical manifest SHA-256 integrity seal |
| `POST` | `/api/pki/verify-signature` | Inspect X.509 PEM cert and verify detached RSA/ECDSA/Ed25519 signature |
| `POST` | `/api/packets/:id/transition` | State-machine status transition with RBAC guard |
| `POST` | `/api/packets/:id/attachments` | Upload verified file, compute SHA-256, run text/PDF extraction |
| `GET` | `/api/packets/:id/export/{json,zip,geojson}` | Download portable JSON, `.ppk.zip`, or RFC 7946 GeoJSON |
| `GET` | `/api/analytics/export/{csv,pdf}` | Live portfolio CSV export or `pdfkit` PDF report |
| `GET` / `POST` / `DELETE` | `/api/webhooks` | Manage SSRF-safe HMAC-SHA256 outbound webhooks |
| `GET` | `/api/schema/json` | Draft 2020-12 JSON Schema for PermitPacket |
| `GET` | `/api/plugins` | List registered validation plugins |
| `GET` | `/api/admin/backup` | Download full JSON snapshot of stored packets |
| `POST` | `/api/ai/analyze-document` | Optional server-side Gemini advisory doc analysis (HTTP 503 if unset) |

Example request:

```bash
curl -s http://localhost:3000/api/v1/health
```

---

## 🏗️ Project Architecture

PERMITPACKET STANDARD uses a **layered full-stack client–server architecture** with a portable domain library shared across the browser UI, Express API, and CLI.

### Architecture Layers

| Layer | Responsibility | Actual Implementation |
| :--- | :--- | :--- |
| **Input Layer** | Receives user actions, uploads, form text, CLI args, and REST requests | React UI (`src/App.tsx`), Express routes (`server.ts`), CLI (`src/cli.ts`), `multer` |
| **Processing Layer** | Verifies file magic bytes, extracts PDF text layers, parses forms, runs SSRF checks | `src/permitpacket/{extractor,parser,intelligence}.ts`, `server/ocr.ts` |
| **Logic Layer** | Enforces schemas, validation plugins, RBAC state machine, PKI verification, canonical seals | `src/permitpacket/{models,builder,validator,plugins,workflow,security}.ts`, `server/{auth,pki,gemini}.ts` |
| **Output Layer** | Persists atomically, dispatches HMAC webhooks, generates `.ppk.zip`, GeoJSON, CSV, DOCX & PDF | `server/{store,repository,webhooks,reports,openapi}.ts`, `src/permitpacket/{serializer,geo,analytics,schema}.ts` |

### System Workflow

```mermaid
flowchart TD
    A["⌨️ Input Layer\nUI · REST /api/v1 · CLI · Uploads"] --> B["⚙️ Processing Layer\nMagic Bytes · PDF/OCR · Parser"]
    B --> C["🧠 Logic Layer\nValidator · Plugins · RBAC · PKI"]
    C --> D["📤 Output Layer\nJSON · .ppk.zip · GeoJSON · PDF · Webhooks"]
    D -. "Audit log & next review transition" .-> A

    style A fill:#080F1D,stroke:#C8A96B,color:#F4F3EF
    style B fill:#101827,stroke:#315D91,color:#F4F3EF
    style C fill:#0F1224,stroke:#6550A0,color:#F4F3EF
    style D fill:#080F1D,stroke:#D9E0E8,color:#F4F3EF
```

### Repository Structure

```text
permitpacket-standard/
├── docs/
│   ├── generate_docs.js
│   ├── generate_docs_v1_1.ts
│   ├── PERMITPACKET_STANDARD_CloudDynasty_v1.{docx,pdf}
│   └── PERMITPACKET_STANDARD_CloudDynasty_v1_1.{docx,pdf}
├── server/
│   ├── auth.ts              # Local scrypt accounts & HMAC-SHA256 Bearer RBAC
│   ├── gemini.ts            # Optional server-side Gemini advisory routes
│   ├── ocr.ts               # Local FlateDecode PDF text extractor + SSRF-safe OCR hook
│   ├── openapi.ts           # OpenAPI 3.1 specification generator
│   ├── pki.ts               # X.509 inspection, detached signatures & SHA-256 seals
│   ├── reports.ts           # Live pdfkit Portfolio PDF report generator
│   ├── repository.ts        # Pluggable PacketRepository adapter
│   ├── store.ts             # Atomic local JSON & path-confined attachment store
│   └── webhooks.ts          # SSRF-safe HMAC-SHA256 outbound webhooks
├── src/
│   ├── assets/images/       # Cloud Dynasty visual assets
│   ├── components/
│   │   ├── AnalyticsPanel.tsx
│   │   ├── CloudDynastyEmblem.tsx
│   │   ├── CloudDynastyFooter.tsx
│   │   ├── CloudDynastyShowcase.tsx
│   │   ├── SecurityTrustPanel.tsx
│   │   └── WorkflowPanel.tsx
│   ├── data/
│   │   └── demoPacket.ts
│   ├── permitpacket/        # Core domain library (14 modules)
│   │   ├── analytics.ts     ├── builder.ts       ├── extractor.ts
│   │   ├── geo.ts           ├── index.ts         ├── intelligence.ts
│   │   ├── models.ts        ├── parser.ts        ├── plugins.ts
│   │   ├── schema.ts        ├── security.ts      ├── serializer.ts
│   │   ├── validator.ts     └── workflow.ts
│   ├── App.tsx
│   ├── cli.ts
│   ├── index.css            # Cloud Dynasty permanent design tokens
│   ├── main.tsx
│   └── vite-env.d.ts
├── tests/
│   ├── api.integration.test.ts
│   ├── enterprise_extensions.test.ts
│   ├── permitpacket.test.ts
│   └── security_and_ocr.test.ts
├── data/                    # Runtime local JSON persistence (auto-created)
├── .env.example
├── API_DOCUMENTATION.md
├── ARCHITECTURE.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── FEATURE_GUIDE.md
├── INSTALLATION.md
├── MASTER_REPORT.md
├── MIGRATION_GUIDE.md
├── SECURITY.md
├── index.html
├── metadata.json
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 📊 Engineering Experiments & Benchmarks

Verified test runs and checks executed directly in this environment (Node.js 22 / TypeScript 5.7):

| Check / Suite | Command | Scope | Result |
| :--- | :--- | :--- | :--- |
| **Core Unit Tests** | `npm test` (`npx tsx tests/permitpacket.test.ts`) | Models, builder, validation, extraction, workflow, geo, serializer | **PASS — 15/15** |
| **API Integration** | `npm run test:api` (`npx tsx tests/api.integration.test.ts`) | Live Express endpoints, CRUD, attachments, exports, persistence | **PASS — 10/10** |
| **Security, PKI, OCR & Auth** | `npm run test:security` (`npx tsx tests/security_and_ocr.test.ts`) | OpenSSL CA + RSA-SHA256 verification, FlateDecode PDF extraction, SSRF block, `scrypt` auth | **PASS — 7/7** |
| **Enterprise Extensions** | `npm run test:enterprise` (`npx tsx tests/enterprise_extensions.test.ts`) | Plugin registry, JSON Schema, webhook SSRF/HMAC, PDF report (`%PDF-`), CLI | **PASS — 5/5** |
| **Dependency Audit** | `bun audit` | 312 checked packages | **0 vulnerabilities** |
| **Type Check & Build** | `npm run lint && npm run build` | `tsc --noEmit` + Vite production bundle | **0 errors** |

*Reproducibility note: Run the API integration suite against a running server on port 3000 (`npm run dev`). No unverified throughput or latency benchmark numbers are claimed.*

---

## 💡 Why Use This Project?

- **Practical purpose:** Keeps real-world scanned PDFs and wet-signed evidence attached to structured, machine-readable permit records.
- **Developer experience:** Typed TypeScript library, interactive workbench, CLI, OpenAPI 3.1, and Draft 2020-12 JSON Schema in one repository.
- **Extensibility:** Add custom validation rules via `registerValidationPlugin`, swap persistence backends in `server/repository.ts`, or wire an external OCR endpoint via `OCR_PROVIDER_URL`.
- **Transparency:** Honest status signaling (`pending_pki_verification` for unchained certs, HTTP 503 when `GEMINI_API_KEY` is unset, live server-computed analytics only).
- **Use-case fit:** Ideal for civic-tech prototypes, permitting standards work, environmental review tooling, and reference implementations for hybrid paper-to-data workflows.

---

## 🗺️ Roadmap

- [x] Migrate core Python v1.0.0 library to Node.js 22 / TypeScript / Express / React (`v1.1.0`)
- [x] Add Cloud Dynasty brand architecture, Seven Pillars showcase, and 11-tab workbench
- [x] Implement atomic local file persistence, `scrypt` RBAC auth, local FlateDecode PDF text extraction, and X.509/detached signature verification
- [x] Add plugin registry, Draft 2020-12 JSON Schema, CLI, `/api/v1/*`, HMAC-signed outbound webhooks, and live PDF portfolio reports
- [ ] Add a standalone `LICENSE` file (MIT) at the repository root
- [ ] Provide reference managed database & object storage adapter (`DATABASE_URL` / `STORAGE_BUCKET`) in `server/repository.ts`
- [ ] Add optional enterprise OIDC/SSO federation adapter

*Roadmap items represent intentions, not guaranteed delivery dates.*

---

## ❓ Frequently Asked Questions (FAQ)

**What is PERMITPACKET STANDARD?**  
A structured permit application packet layer that keeps scanned attachments and wet-signed evidence verifiable while exposing standardized, CEQ-compatible JSON, GeoJSON, CSV, and PDF outputs.

**Is this project free?**  
It is designed as an open repository using open-source packages (MIT noted in project docs; add a root `LICENSE` file to formally publish licensing terms). Optional external services like Gemini API or hosted OCR carry their own provider costs.

**How can I install it?**  
Follow the [Installation](#-installation) section (`npm install`, optional `cp .env.example .env`, then `npm run dev`).

**Can developers contribute?**  
Yes. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the workflow and testing checklist.

**Is it suitable for beginners?**  
Yes for exploring the web workbench and CLI demo (`npm run cli -- demo`). Extending backend adapters or security rules benefits from familiarity with TypeScript, Express, and REST APIs.

**Does it support external AI, OCR, and PKI integrations?**  
Yes, optionally via server-side environment variables: `GEMINI_API_KEY` (advisory AI; returns HTTP 503 if unset), `OCR_PROVIDER_URL` (SSRF-checked webhook for raster OCR), and `PKI_TRUSTED_CA_PEM` (trusted CA chain validation).

---

## 🤝 Contributing

Contributions, documentation improvements, and reproducible bug reports are welcome:

1. Read [`CONTRIBUTING.md`](./CONTRIBUTING.md).
2. Search existing issues and discussions.
3. Fork the repository and create a focused branch.
4. Make changes and add or update tests in `tests/`.
5. Run `npm run lint`, `npm run build`, and relevant test scripts.
6. Open a pull request with a clear summary.

---

## 🐛 Issues and Feedback

- Search existing issues before opening a new one.
- Include steps to reproduce, expected vs. actual behavior, Node/OS version, and sanitized logs.
- **Never post API keys, credentials, personal data, or private certificates in public issues.**
- For security disclosures, review [`SECURITY.md`](./SECURITY.md).

---

## 📄 License

Project documentation designates **MIT**. However, a standalone `LICENSE` file is not currently present in the repository root — add an explicit `LICENSE` file before publishing or assuming reuse permissions.

---

## ⭐ Support

If this project is useful to you:

- ⭐ Star the repository
- 🍴 Fork it and experiment
- 🐛 Report reproducible issues
- 💡 Suggest standards or validation improvements
- 📣 Share it with developers and civic-tech teams

<div align="center">

**BUILD · EXPERIMENT · ITERATE · SHARE**

<sub>PERMITPACKET STANDARD — Cloud Dynasty · Beyond Boundaries, Beyond Time.</sub>

<p>
  <a href="#-permitpacket-standard">⬆ Back to top</a>
</p>

</div>

---

## 👤 Author & Credits

**Rathod Ved Manishkumar**  
Independent technology enthusiast exploring AI, software development, automation, and open-source innovation.

- GitHub: [https://github.com/Vedrathod21](https://github.com/Vedrathod21)
- LinkedIn: [https://www.linkedin.com/in/ved-rathod-583b6b37a/](https://www.linkedin.com/in/ved-rathod-583b6b37a/)
- Email: [vedrathod2003@gmail.com](mailto:vedrathod2003@gmail.com)
- Blog: [https://vedrathod2003.blogspot.com](https://vedrathod2003.blogspot.com)
- Instagram: [https://www.instagram.com/vx_dyncarch_21/](https://www.instagram.com/vx_dyncarch_21/)

### Acknowledgements

- **CEQ NEPA & Permitting Data and Technology Standard (v1.2)** — domain alignment reference for `ceq_view.json`
- Core open-source packages: React, Vite, Tailwind CSS, Express, JSZip, PDFKit, `docx`, `lucide-react`, `multer`, and TypeScript

<!-- ========================= SEO & PUBLISHING CHECKLIST =========================
Primary keyword: permit packet standard
Secondary keywords: CEQ NEPA permitting data, structured permit application packet
Technology keywords: TypeScript, Node.js, Express, React, Vite, OpenAPI 3.1
Use-case keywords: scanned attachment OCR, permit validation workbench, cryptographic packet seal
SEO note: Repository descriptions, topics, and accurate README content improve clarity and discoverability without guaranteeing search ranking.
End of README -->
