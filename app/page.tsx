"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  PhysicsCanvas,
  PhysicsControlsPanel,
  SCENE_PRESETS,
  type PhysicsCanvasRef,
} from "@/components";

const ONBOARDING_STORAGE_KEY = "physics-onboarding-dismissed";

/**
 * Physics Page Header
 *
 * Stacked "PHYSICS" header with multiple colored layers
 * Matches the sandbox page styling pattern
 */
function PhysicsHeader() {
  return (
    <section className="mt-8 mb-8 relative overflow-hidden">
      <div className="flex flex-col">
        {/* Stacked text layers - scale up on larger screens */}
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-teal opacity-30 select-none">
          PHYSICS
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-pink opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          PHYSICS
        </span>
        <h1 className="text-4xl md:text-6xl lg:text-7xl stack-text text-foreground -mt-3 md:-mt-5 lg:-mt-6 relative z-10">
          PHYSICS
        </h1>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-blue opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          PHYSICS
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-surface opacity-30 select-none -mt-3 md:-mt-5 lg:-mt-6">
          PHYSICS
        </span>
      </div>
      <p className="mt-6 text-sm md:text-base text-muted font-medium tracking-tight max-w-[300px] md:max-w-md">
        Matter.js physics simulations with interactive object manipulation.
      </p>
    </section>
  );
}

/**
 * Onboarding Overlay Component
 *
 * Displays a welcome overlay with instructions on first visit
 */
function OnboardingOverlay({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="max-w-md mx-4 p-6 bg-surface/90 border border-border rounded-xl backdrop-blur-xl">
        <h2 className="text-2xl font-bold text-foreground mb-3">
          Physics Playground
        </h2>
        <p className="text-muted mb-4">
          Explore 2D physics with Matter.js. Spawn objects, watch them interact,
          and experiment with different scenes.
        </p>
        <ul className="space-y-2 text-sm text-muted mb-6">
          <li className="flex items-center gap-2">
            <span className="text-accent-teal">→</span>
            Click & drag in empty space to throw objects
          </li>
          <li className="flex items-center gap-2">
            <span className="text-accent-pink">→</span>
            Drag existing objects to move them
          </li>
          <li className="flex items-center gap-2">
            <span className="text-accent-blue">→</span>
            Use Q/W/E to switch spawn modes
          </li>
          <li className="flex items-center gap-2">
            <span className="text-accent-teal">→</span>
            Press 1-5 to load different scenes
          </li>
        </ul>
        <div className="text-xs text-muted mb-4 p-3 bg-black/30 rounded-lg">
          <span className="text-foreground font-medium">More shortcuts:</span>{" "}
          Space to pause, R to reset, C to clear, D for debug, T for trails
        </div>
        <button
          onClick={onDismiss}
          className="w-full py-3 bg-accent-teal text-black font-medium rounded-lg hover:bg-accent-teal/90 transition-colors"
        >
          Start Playing
        </button>
      </div>
    </div>
  );
}

/**
 * Physics Playground Page
 *
 * Interactive physics simulation featuring Matter.js with
 * various shapes, constraints, and forces
 */
export default function PhysicsPage() {
  // Canvas ref for imperative methods
  const canvasRef = useRef<PhysicsCanvasRef>(null);

  // Onboarding overlay state
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingLoaded, setOnboardingLoaded] = useState(false);

  // Scene and mode state
  const [sceneId, setSceneId] = useState("sandbox");
  const [spawnMode, setSpawnMode] = useState<"circle" | "rectangle" | "polygon">(
    "circle"
  );

  // Physics settings
  const [gravity, setGravity] = useState(1);
  const [friction, setFriction] = useState(0.3);
  const [restitution, setRestitution] = useState(0.6);
  const [timeScale, setTimeScale] = useState(1);

  // UI state
  const [isPaused, setIsPaused] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [showTrails, setShowTrails] = useState(false);

  // Stats from canvas
  const [bodyCount, setBodyCount] = useState(0);

  /**
   * Load onboarding state from localStorage
   */
  useEffect(() => {
    const dismissed = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    setShowOnboarding(!dismissed);
    setOnboardingLoaded(true);
  }, []);

  /**
   * Dismiss onboarding and persist to localStorage
   */
  const handleDismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
  }, []);

  /**
   * Toggle pause/play
   */
  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  /**
   * Toggle debug mode
   */
  const toggleDebug = useCallback(() => {
    setShowDebug((prev) => !prev);
  }, []);

  /**
   * Toggle trails mode
   */
  const toggleTrails = useCallback(() => {
    setShowTrails((prev) => !prev);
  }, []);

  /**
   * Clear all dynamic bodies
   */
  const handleClear = useCallback(() => {
    canvasRef.current?.clear();
  }, []);

  /**
   * Reset the current scene
   */
  const handleReset = useCallback(() => {
    canvasRef.current?.resetScene();
  }, []);

  /**
   * Handle keyboard shortcuts
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (e.code) {
        case "Space":
          e.preventDefault();
          togglePause();
          break;
        case "KeyR":
          handleReset();
          break;
        case "KeyC":
          handleClear();
          break;
        case "KeyD":
          toggleDebug();
          break;
        case "KeyT":
          toggleTrails();
          break;
        // Scene presets (1-5)
        case "Digit1":
          if (SCENE_PRESETS[0]) setSceneId(SCENE_PRESETS[0].id);
          break;
        case "Digit2":
          if (SCENE_PRESETS[1]) setSceneId(SCENE_PRESETS[1].id);
          break;
        case "Digit3":
          if (SCENE_PRESETS[2]) setSceneId(SCENE_PRESETS[2].id);
          break;
        case "Digit4":
          if (SCENE_PRESETS[3]) setSceneId(SCENE_PRESETS[3].id);
          break;
        case "Digit5":
          if (SCENE_PRESETS[4]) setSceneId(SCENE_PRESETS[4].id);
          break;
        // Spawn mode (Q/W/E)
        case "KeyQ":
          setSpawnMode("circle");
          break;
        case "KeyW":
          setSpawnMode("rectangle");
          break;
        case "KeyE":
          setSpawnMode("polygon");
          break;
        // Time scale ([ / ])
        case "BracketLeft":
          setTimeScale((prev) => Math.max(0.1, prev - 0.1));
          break;
        case "BracketRight":
          setTimeScale((prev) => Math.min(2, prev + 0.1));
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePause, handleReset, handleClear, toggleDebug, toggleTrails]);

  /**
   * Update canvas time scale when timeScale state changes
   */
  useEffect(() => {
    canvasRef.current?.setTimeScale(timeScale);
  }, [timeScale]);

  return (
    <div className="max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-6 pb-24">
      {/* Onboarding overlay - shows on first visit */}
      {onboardingLoaded && showOnboarding && (
        <OnboardingOverlay onDismiss={handleDismissOnboarding} />
      )}

      {/* Stacked header */}
      <PhysicsHeader />

      {/* Canvas container */}
      <section className="relative">
        <div
          id="canvas-container"
          className="w-full aspect-[4/3] md:aspect-[16/9] bg-black rounded-lg border border-border overflow-hidden relative"
        >
          <PhysicsCanvas
            ref={canvasRef}
            sceneId={sceneId}
            gravity={{ x: 0, y: gravity }}
            friction={friction}
            restitution={restitution}
            airFriction={0.01}
            timeScale={timeScale}
            isPaused={isPaused}
            spawnMode={spawnMode}
            showDebug={showDebug}
            showTrails={showTrails}
            onBodyCountChange={setBodyCount}
          />
        </div>

        {/* Controls Panel */}
        <PhysicsControlsPanel
          sceneId={sceneId}
          onSceneChange={setSceneId}
          spawnMode={spawnMode}
          onSpawnModeChange={setSpawnMode}
          gravity={gravity}
          onGravityChange={setGravity}
          friction={friction}
          onFrictionChange={setFriction}
          restitution={restitution}
          onRestitutionChange={setRestitution}
          timeScale={timeScale}
          onTimeScaleChange={setTimeScale}
          isPaused={isPaused}
          onTogglePause={togglePause}
          showDebug={showDebug}
          onToggleDebug={toggleDebug}
          showTrails={showTrails}
          onToggleTrails={toggleTrails}
          onClear={handleClear}
          onReset={handleReset}
          bodyCount={bodyCount}
        />

        {/* Keyboard shortcuts hint */}
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              Space
            </kbd>{" "}
            Pause/Resume
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              R
            </kbd>{" "}
            Reset
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              C
            </kbd>{" "}
            Clear
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              1-5
            </kbd>{" "}
            Scenes
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              Q/W/E
            </kbd>{" "}
            Shapes
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              D
            </kbd>{" "}
            Debug
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              T
            </kbd>{" "}
            Trails
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              [ ]
            </kbd>{" "}
            Time Scale
          </span>
        </div>
      </section>

      {/* Description section */}
      <section className="mt-12 pt-8 border-t border-border">
        <p className="text-xs text-muted font-medium uppercase tracking-widest mb-2">
          About This Experiment
        </p>
        <p className="text-sm text-muted font-medium max-w-prose">
          Physics simulations powered by Matter.js demonstrate realistic rigid
          body dynamics including gravity, collisions, friction, and
          constraints. Click to spawn objects, drag to manipulate them, and
          explore different presets to see various physical behaviors in action.
        </p>
      </section>
    </div>
  );
}
