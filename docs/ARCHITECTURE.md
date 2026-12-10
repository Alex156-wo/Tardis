# Architecture — framework preview

Default world: worlds/doctor-who/data.mjs + story.ts (original character and story content retained). Original sample: worlds/template/data.mjs. Select a pack in worlds/active-data.mjs; worlds/active-story.ts bridges the selected data to the existing app and provides generic prompts for custom worlds.

```
worlds/
  active-data.mjs          selected pack + world-scoped browser storage
  active-story.ts          legacy Doctor story or generic world story adapter
  doctor-who/
    data.mjs               core IDs, labels, default 18-item gift catalog
    story.ts               existing caller definitions, adventures, prompts
  template/
    data.mjs               original Night Station sample
engine/
  world.mjs                world validation, namespaced keys, generic caller selection
  inventory.mjs            reusable gift ledger factory
services/
  gifts.mjs                binds ledger to selected pack
  voiceProviders.ts        provider metadata / voice mapping
  liveAuth.ts              Gemini temporary-token client
  rtcVoice.ts              OpenAI/Qwen WebRTC adapter
api/                       per-deployer protected server-side token/SDP routes
components/                UI including GiftPanel and PixelAvatar
App.tsx                    call lifecycle, memory, UI and reward orchestration
constants.ts               compatibility facade for existing imports
tests/                     default gift regression + both-world checks
```

The default Doctor Who world retains its original prompt builder, special random caller distribution, relationship rules, selectors and visuals. New packs share the generic random-call path and prompt generator. The default storage adapter returns existing keys unchanged; all alternative worlds prefix keys with their world IDs. Gift data and affinity are committed together in one local record. Browser local storage is not a multi-user database and simultaneous cross-tab mutations are not transactional.

The framework is a source-level extension kit, not a hot-loaded plugin marketplace or a completely separated game engine. App.tsx still contains legacy view and call lifecycle code; custom themes may require editing the UI. Runtime voice verification and visual testing are distinct from build checks. All users self-host and supply their own authorized model credentials. No shared developer keys, central registration, or automatic production deployment.

Rights: third-party fan content is not licensed by this project. No formal source license has been selected; avoid describing the framework as OSI-licensed until a license is actually granted.
