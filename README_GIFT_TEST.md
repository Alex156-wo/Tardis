# Gift Locker — local-only development branch

The gift version was approved for a manual private preview deployment. The feature/gift-inventory and framework-kit branches have automatic Vercel Git deployments disabled. Main and self-hosted-live are unchanged. A future release requires explicit user approval.

## Run
1. Download the ZIP of the feature/gift-inventory branch, unzip, or clone the branch.
2. In the project folder run `npm install`, then `npm run dev`.
3. Open http://127.0.0.1:3000 (or the actual URL printed by Vite).
4. Open GIFT LOCKER on desktop, or Memory / Settings on mobile.
5. No API key is required for inventory tests. In development only, the simulated return-gift selector allows adding a chosen ordinary or rare item from a selected contact.
6. Send tea to the Doctor twice (second is disabled), receive custard, gift it to the Doctor for +3 (subject to the existing cap of 10), and refresh to verify stock and history persist.
7. Run `npm run test:gifts` for the Node unit tests; `npm run build` for the frontend bundle.

## Rules
12 ordinary items start at one each; six favorites start at zero. On an actual conversation with user and model transcripts and more than two history entries, the existing call affinity increment is preserved and the caller has a 40% chance of a return gift. Conditional rare probability is 20%; items are chosen from available stock capacity. One return at most per completed call. A rare item given to its matching core character adds three affinity points; other gifts add one. Actual points are capped at 10. The program, not the model, controls inventory. Gift history, inventory and affinity are written together to one browser-local storage key, migrating legacy scores. Local test data belongs to the local origin. No payment, backend database or additional model calls are required to test this UI.

Recent verified gifts enter each contact's next-call context. Gemini/OpenAI can receive a live text cue during a connected call (best effort); Qwen uses next-call context. No prerecorded voices or promised provider-specific response are included. Call and mobile UI need real-browser testing. Multiple browser tabs share storage but simultaneous cross-tab writes are not transactional; test using one tab.
