# CONTRIBUTING — PERMITPACKET STANDARD

Thank you for contributing to PERMITPACKET STANDARD (Cloud Dynasty).

## Development Workflow

1. Create a focused branch from the default branch.
2. Keep changes minimal, typed, and aligned with the modular architecture in `src/permitpacket/`, `server/`, and `src/components/`.
3. Preserve backward compatibility with v1.0.0 packet payloads; any schema additions must be handled cleanly in `migratePacket()` (`src/permitpacket/models.ts`).
4. Never hardcode secrets, API keys, or mock fallback responses for unavailable AI services.

## Required Checks Before Opening a Pull Request

Run all checks locally:

```bash
npm run lint
npm run build
npx tsx tests/permitpacket.test.ts
```

If you modify `server.ts` or API behavior, start the server and run:

```bash
npx tsx tests/api.integration.test.ts
```

## Coding & Design Standards

- **TypeScript**: Strict mode enabled (`tsconfig.json`); avoid `any` and keep imports at module top level.
- **Security**: Route all file uploads through `sanitizeFilename()` and `verifyFileBuffer()`, and all ZIP extraction through `loadPacketFromZip()`.
- **AI Integration**: Server-side only in `server/gemini.ts` via `@google/genai` Interactions API; clearly label outputs as advisory and return HTTP 503 when `GEMINI_API_KEY` is missing.
- **UI**: Follow the Cloud Dynasty design system (palette tokens, `Cormorant Garamond` / `Manrope` / `IBM Plex Mono`, single-elevation surfaces, tabular numerals, accessible contrast and focus rings).
- **Documentation**: Update `API_DOCUMENTATION.md`, `FEATURE_GUIDE.md`, `CHANGELOG.md`, and `server/openapi.ts` when adding or changing endpoints or schema fields.

## License

Contributions are licensed under the project's MIT License.
