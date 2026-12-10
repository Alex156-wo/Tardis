# AGENTS.md — TARDIS Talk framework

This repository is a personal, self-hosted voice roleplay framework with a default Doctor Who fan world. Preserve the default fan experience unless the user expressly asks to change it. Do not replace the default world just to create a fork or sample.

## Start here
Read README.md, docs/ARCHITECTURE.md and docs/WORLD_CREATION.md. The current release-ready website version may be on another branch; never assume main contains the framework. Use the framework-kit branch for new world development.

## World customization
- Copy worlds/template/data.mjs into worlds/<new-world>/data.mjs. Assign a unique world ID, stable character/item IDs, original or appropriately authorized content, core contacts, personas, plots, gift favorites, and language. Select that pack in worlds/active-data.mjs. The sample uses generic prompts and random caller selection; the default Doctor Who world keeps its original story logic in worlds/doctor-who/story.ts.
- Do not put IP-specific character lore in the inventory engine or voice adapter. Use the world pack and optional story adapters. UI labels and some legacy aesthetic assets remain in App.tsx, index.html and components; adapt those for a full reskin.
- The default world's original save keys are preserved. Alternative worlds use a world-prefixed storage adapter. Never delete or silently reset existing data. Keep stable IDs when updating an existing pack. The default world ID doctor-who is reserved.
- The gift ledger is deterministic apart from its explicit random reward selection. The model cannot directly award or consume arbitrary inventory. Preserve nonnegative inventory, one committed gift per transaction, favorite +3 vs other +1, cap 10, legacy score migration, and locally persisted history.

## Voice and privacy
Keep the three provider adapters separate from world content. Never put long-lived API keys in browser storage, frontend bundles, screenshots, public logs, or Git. Use the deployer's own server environment and personal access secret. Do not add author-operated accounts or payments. No model costs are needed for unit tests or Vite builds.

## Development workflow
Run npm install, npm run test:gifts, npm run test:worlds, npm run build. Test local UI, gift persistence and real voice independently. CI also builds the original sample world. Do not claim audio or visual behavior is verified solely by build success. Use a feature branch; no automatic Vercel deployment, merge to main, production release or domain change without explicit authorization.

## Rights and assets
The default world is unofficial and noncommercial. Preserve its fan notice and avoid official logos, original audio, actor voice clones and unlicensed material. The original template contains fictional characters. There is no formal open-source license grant yet; do not assume third-party content or any source code has been relicensed. Keep rights notices and seek permission where needed.
