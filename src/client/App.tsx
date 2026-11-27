import { useEffect } from 'react';
import { GameCanvas } from './scene/GameCanvas';
import { useGameStore } from './store/gameStore';
import { AuctionModal } from './ui/AuctionModal';
import { GameOverModal } from './ui/GameOverModal';
import { HudOverlay } from './ui/HudOverlay';
import { LobbyScreen } from './ui/LobbyScreen';
import { OrientationGuard } from './ui/OrientationGuard';
import { PropertyDrawer } from './ui/PropertyDrawer';
import { TileActionModal } from './ui/TileActionModal';
import { TradeModal } from './ui/TradeModal';

export function App() {
  const {
    screen,
    gameState,
    cameraPreset,
    lowQuality,
    setInspectedTile,
    setPawnAnimating,
    tryRestoreOnlineSession,
  } = useGameStore();

  useEffect(() => {
    void tryRestoreOnlineSession();
  }, [tryRestoreOnlineSession]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <OrientationGuard />

      {screen === 'lobby' ? (
        <LobbyScreen />
      ) : (
        <>
          <GameCanvas
            gameState={gameState}
            cameraPreset={cameraPreset}
            lowQuality={lowQuality}
            onSelectTile={setInspectedTile}
            onPawnAnimatingChange={setPawnAnimating}
          />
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
