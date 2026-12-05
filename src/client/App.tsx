import { Suspense, lazy, useEffect, useRef } from 'react';
import { useGameStore } from './store/gameStore';
import { AuctionModal } from './ui/AuctionModal';
import { DiceRollControl } from './ui/DiceRollControl';
import { GameOverModal } from './ui/GameOverModal';
import { HudOverlay } from './ui/HudOverlay';
import { LobbyScreen } from './ui/LobbyScreen';
import { OrientationGuard } from './ui/OrientationGuard';
import { PropertyDrawer } from './ui/PropertyDrawer';
import { TileActionModal } from './ui/TileActionModal';
import { TradeModal } from './ui/TradeModal';

const GameCanvas = lazy(() =>
  import('./scene/GameCanvas').then((m) => ({ default: m.GameCanvas }))
);

export function App() {
  const rollAnchorRef = useRef<HTMLDivElement>(null);
  const {
    screen,
    gameState,
    cameraPreset,
    lowQuality,
    rollSeq,
    lastRollPower,
    diceAnimating,
    pawnAnimating,
    setInspectedTile,
    setDiceAnimating,
    setPawnAnimating,
    tryRestoreOnlineSession,
  } = useGameStore();

  useEffect(() => {
    void tryRestoreOnlineSession();
  }, [tryRestoreOnlineSession]);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden">
      <OrientationGuard />

      {screen === 'lobby' ? (
        <LobbyScreen />
      ) : (
        <>
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center bg-sky-300">
                <div className="chubby-card rounded-3xl px-6 py-4 font-display font-bold text-slate-800 text-base">
                  Memuat Pulau Nusantara 3D...
                </div>
              </div>
            }
          >
            <GameCanvas
              gameState={gameState}
              cameraPreset={cameraPreset}
              lowQuality={lowQuality}
              rollSeq={rollSeq}
              rollPower={lastRollPower}
              diceAnimating={diceAnimating}
              pawnAnimating={pawnAnimating}
              rollAnchorRef={rollAnchorRef}
              onSelectTile={setInspectedTile}
              onDiceComplete={() => setDiceAnimating(false)}
              onPawnAnimatingChange={setPawnAnimating}
            />
          </Suspense>
          <div className="pointer-events-none fixed inset-0 z-[25] overflow-hidden">
            <div
              ref={rollAnchorRef}
              className="absolute top-0 left-0"
              style={{ transform: 'translate3d(50vw, 66dvh, 0) translate(-50%, -50%)' }}
            >
              <DiceRollControl />
            </div>
          </div>
          <HudOverlay />
          <TileActionModal />
          <AuctionModal />
          <PropertyDrawer />
          <TradeModal />
          <GameOverModal />
        </>
      )}
    </div>
  );
}
