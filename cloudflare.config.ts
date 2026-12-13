import { bindings, defineConfig, exports } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'monopoly-party',
    entrypoint: 'src/worker/index.ts',
    compatibilityDate: '2025-07-18',
    compatibilityFlags: ['nodejs_compat'],
    exports: {
      GameRoomDO: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      ALLOWED_ORIGINS: bindings.text(
        'https://monopoly-party.vercel.app,http://localhost:5173,http://127.0.0.1:5173'
      ),
      GAME_ROOM: bindings.durableObject({
        worker: 'monopoly-party',
        exportName: 'GameRoomDO',
      }),
    },
  },
});
