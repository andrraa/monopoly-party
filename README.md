# Monopoly Party!

Monopoly Party! is a full 3D Monopoly web game set on a 40-tile Indonesian map, built with React Three Fiber, Tailwind CSS, and Cloudflare Workers. It implements official Global Monopoly rules for 2 to 4 players across Solo vs Bot, local Pass & Play, and online room-code multiplayer on the Cloudflare Workers Free Plan.

## Features

- Play on a 40-tile Indonesian map using Global Monopoly pricing and rent ratios in compact `Rp` units (starting cash `Rp 2.000K`, pass MULAI `+Rp 300K`).
- Follow official Global Monopoly rules, including mandatory auctions, even building and selling, limited bank stock (32 houses and 12 hotels), 10% mortgage interest, property trading, jail rules, 32 Nusantara cards, bankruptcy resolution, and an optional 25-round Fast Mode.
- Choose between 6 chubby Indonesian 3D pawns (Komodo, Ondel-Ondel, Gerobak Bakso, Becak, Garuda, and Orangutan) around a Nusantara island diorama with Monas, Borobudur, a Balinese Pura gate, and animated dice-tray pets.
- Toss 3D dice with a hold-to-charge power bar, view the floating 3D roll total, watch smooth tile-by-tile pawn hops with diorama auto-follow camera, and let turns finish automatically via a progress bar timer.
- Compete against 3 Bot AI difficulty levels (`santai`, `pintar`, and `taipan`) or play online using 6-character room codes backed by SQLite Durable Objects and WebSocket Hibernation.
- Designed for mobile landscape screens with 4-corner player cards, safe-area padding, and a unified settings and action-log popover.

## Prerequisites and quick start

- Node.js 20 or newer
- npm 10 or newer
- A Cloudflare account (only needed when deploying online multiplayer to Cloudflare Workers)

Install dependencies and start the frontend dev server for Solo vs Bot and local Pass & Play:

```bash
npm install
npm run dev
```

To test online multiplayer locally with Cloudflare Workers Static Assets and Durable Objects:

```bash
npm run build
npm run dev:worker
```

## Usage and deployment

### Game modes

1. Solo vs Bot: play on one device against 1 to 3 AI bots (`santai`, `pintar`, or `taipan`).
2. Pass & Play: play locally with 2 to 4 players sharing one screen.
3. Online Room: create a 6-character room code, optionally add bots, share the code with friends, and play in real time.

### Deploying to Cloudflare Workers Free Plan

This project uses the Cloudflare CLI (`cf`) with [cloudflare.config.ts](cloudflare.config.ts) and SQLite-backed Durable Objects (`storage: 'sqlite'`) with the WebSocket Hibernation API so it runs within the Cloudflare Workers Free Plan limits.

```bash
cf auth login
npm run deploy
```

| Binding or setting | Value in `cloudflare.config.ts` | Purpose |
| :--- | :--- | :--- |
| `ALLOWED_ORIGINS` | `bindings.text(...)` | Allowed CORS origins for frontend requests |
| `GAME_ROOM` | `bindings.durableObject({ worker: 'monopoly-party', exportName: 'GameRoomDO' })` | Authoritative game state, SQLite storage, and WebSockets |
| `exports.GameRoomDO` | `exports.durableObject({ storage: 'sqlite' })` | Enables free-plan SQLite Durable Object storage |

<details>
<summary>Project structure</summary>

```text
monopoly-party/
├── public/                 # PWA manifest and optional Draco .glb models
├── src/
│   ├── shared/
│   │   ├── data/           # 40 Indonesia tiles and 32 Chance/Community cards
│   │   ├── engine/         # Pure reducer, rules helpers, seeded PRNG, Bot AI
│   │   ├── protocol/       # Zod validation schemas for HTTP and WebSockets
│   │   └── types/          # Shared TypeScript game state and intent types
│   ├── client/
│   │   ├── assets/         # Hybrid GLB loader with procedural fallback
│   │   ├── scene/          # Three.js / R3F 3D board, island, dice, pawns, pets
│   │   ├── store/          # Zustand game store, WebSocket client, Web Audio SFX
│   │   └── ui/             # Mobile landscape HUD, lobby, and action modals
│   └── worker/             # Cloudflare Worker router and GameRoomDO
├── tests/                  # Rules unit tests and 50-game Bot stress simulation
└── cloudflare.config.ts    # Cloudflare Workers + Durable Objects configuration (cf CLI)
```

</details>

<details>
<summary>Hybrid 3D asset pipeline (.glb overrides)</summary>

All 6 pawns and the 3 center landmarks render procedurally out of the box. To replace any model with a custom Blender or 3D-generated `.glb` asset without changing game logic:

1. Normalize the model pivot to `(0, 0, 0)` at the bottom center and height to `1.0` unit.
2. Compress the file with Draco and WebP textures:

```bash
npx @gltf-transform/cli optimize input.glb output.glb --compress draco --texture-compress webp --texture-size 512
```

3. Place the file under `public/assets/models/` and set its `glbUrl` path in `src/client/assets/manifest.ts`.

</details>

## Development and testing

```bash
npm run typecheck   # Typecheck client and Cloudflare Worker configs
npm run test        # Run Global Rules unit tests (Vitest)
npm run test:sim    # Run 50 full 2-4 Bot stress-test simulations
npm run test:all    # Run all Vitest suites
npm run build       # Build production frontend assets to dist/client
```

## Contributing

Contributions are welcome. Fork the repository, create a feature branch, run `npm run typecheck`, `npm run build`, and `npm run test:all` before opening a pull request, and keep commits focused on one logical change.

## License

No `LICENSE` file is currently included in this repository. All rights remain with the repository owner until a license is added.
