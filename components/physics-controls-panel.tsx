"use client";

import { useState } from "react";
import { SCENE_PRESETS } from "./scene-presets";

// ============================================================================
// Types
// ============================================================================

export interface PhysicsControlsPanelProps {
  // Scene
  sceneId: string;
  onSceneChange: (id: string) => void;

  // Spawn mode
  spawnMode: "circle" | "rectangle" | "polygon";
  onSpawnModeChange: (mode: "circle" | "rectangle" | "polygon") => void;

  // Physics settings
  gravity: number;
  onGravityChange: (g: number) => void;
  friction: number;
  onFrictionChange: (f: number) => void;
  restitution: number;
  onRestitutionChange: (r: number) => void;
  timeScale: number;
  onTimeScaleChange: (s: number) => void;

  // State
  isPaused: boolean;
  onTogglePause: () => void;
  showDebug: boolean;
  onToggleDebug: () => void;
  showTrails: boolean;
  onToggleTrails: () => void;

  // Actions
  onClear: () => void;
  onReset: () => void;

  // Stats (optional)
  bodyCount?: number;
}

// ============================================================================
// Constants
// ============================================================================

const SCENE_BUTTONS = SCENE_PRESETS.map((preset) => ({
  id: preset.id,
  label: preset.shortName,
  name: preset.name,
}));

const SPAWN_MODES: { id: "circle" | "rectangle" | "polygon"; label: string; icon: string }[] = [
  { id: "circle", label: "Circle", icon: "\u25CB" },
  { id: "rectangle", label: "Rectangle", icon: "\u25A1" },
  { id: "polygon", label: "Polygon", icon: "\u25B3" },
];

// ============================================================================
// Icons
// ============================================================================

/**
 * Settings/Gear icon for toggle button
 */
function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * Play icon
 */
function PlayIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

/**
 * Pause icon
 */
function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
    </svg>
  );
}

/**
 * Clear/Trash icon
 */
function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

/**
 * Reset/Refresh icon
 */
function ResetIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

// ============================================================================
// Slider Component
// ============================================================================

/**
 * Slider component for numeric parameters
 */
function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  displayValue,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  displayValue?: string;
}) {
  const getDecimalPlaces = (step: number): number => {
    if (step < 0.01) return 4;
    if (step < 0.1) return 2;
    if (step < 1) return 1;
    return 0;
  };

  const decimalPlaces = getDecimalPlaces(step);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-foreground/80">{label}</span>
        <span className="text-muted font-mono">
          {displayValue ?? value.toFixed(decimalPlaces)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-border rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3
          [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-accent-teal
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:transition-transform
          [&::-webkit-slider-thumb]:hover:scale-110
          [&::-moz-range-thumb]:w-3
          [&::-moz-range-thumb]:h-3
          [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:bg-accent-teal
          [&::-moz-range-thumb]:border-0
          [&::-moz-range-thumb]:cursor-pointer"
      />
    </div>
  );
}

// ============================================================================
// Toggle Switch Component
// ============================================================================

/**
 * Toggle switch component for boolean options
 */
function ToggleSwitch({
  label,
  checked,
  onChange,
  shortcut,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  shortcut?: string;
}) {
  return (
    <button
      onClick={onChange}
      className="flex items-center justify-between w-full py-1.5 text-xs text-foreground/80
        focus:outline-none focus:ring-2 focus:ring-accent-teal focus:ring-offset-1 focus:ring-offset-transparent rounded"
      role="switch"
      aria-checked={checked}
    >
      <span>
        {label}
        {shortcut && <span className="text-muted ml-1">({shortcut})</span>}
      </span>
      <div
        className={`
          relative w-8 h-4 rounded-full transition-colors duration-200
          ${checked ? "bg-accent-teal" : "bg-border"}
        `}
      >
        <div
          className={`
            absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform duration-200
            ${checked ? "translate-x-4" : "translate-x-0.5"}
          `}
        />
      </div>
    </button>
  );
}

// ============================================================================
// Component
// ============================================================================

/**
 * PhysicsControlsPanel Component
 *
 * A glassmorphism-styled controls panel for configuring the physics playground.
 * Positioned in the bottom-right corner with collapse/expand functionality.
 */
export function PhysicsControlsPanel({
  sceneId,
  onSceneChange,
  spawnMode,
  onSpawnModeChange,
  gravity,
  onGravityChange,
  friction,
  onFrictionChange,
  restitution,
  onRestitutionChange,
  timeScale,
  onTimeScaleChange,
  isPaused,
  onTogglePause,
  showDebug,
  onToggleDebug,
  showTrails,
  onToggleTrails,
  onClear,
  onReset,
  bodyCount,
}: PhysicsControlsPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Toggle Button - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="absolute -top-2 -right-2 z-10 p-2 rounded-full
          bg-black/80 backdrop-blur-md border border-border
          text-foreground hover:text-accent-teal
          transition-all duration-300 hover:scale-105
          focus:outline-none focus:ring-2 focus:ring-accent-teal focus:ring-offset-2 focus:ring-offset-black"
        aria-label={isExpanded ? "Collapse controls" : "Expand controls"}
      >
        <SettingsIcon
          className={`w-4 h-4 transition-transform duration-300 ${
            isExpanded ? "rotate-90" : ""
          }`}
        />
      </button>

      {/* Panel */}
      <div
        className={`
          bg-black/60 backdrop-blur-xl border border-border rounded-xl
          shadow-2xl transition-all duration-300 ease-out overflow-hidden
          ${isExpanded ? "w-64 opacity-100" : "w-0 h-0 opacity-0 border-0"}
        `}
      >
        <div className={`p-4 ${isExpanded ? "" : "hidden"}`}>
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-foreground">
              Controls
              {bodyCount !== undefined && (
                <span className="ml-2 text-xs text-muted font-normal">
                  ({bodyCount} bodies)
                </span>
              )}
            </h3>
            <button
              onClick={onTogglePause}
              className={`p-1.5 rounded-md transition-colors
                focus:outline-none focus:ring-2 focus:ring-accent-teal
                ${
                  !isPaused
                    ? "bg-accent-teal text-white"
                    : "bg-surface/50 hover:bg-surface text-muted hover:text-foreground"
                }`}
              aria-label={isPaused ? "Play simulation" : "Pause simulation"}
              title={isPaused ? "Play (Space)" : "Pause (Space)"}
            >
              {isPaused ? (
                <PlayIcon className="w-4 h-4" />
              ) : (
                <PauseIcon className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Scene Selector */}
          <div className="mb-4">
            <span className="text-xs text-foreground/80 block mb-2">Scene</span>
            <div className="grid grid-cols-5 gap-1">
              {SCENE_BUTTONS.map(({ id, label, name }) => (
                <button
                  key={id}
                  onClick={() => onSceneChange(id)}
                  className={`
                    px-1 py-1.5 text-xs rounded-md transition-all
                    focus:outline-none focus:ring-2 focus:ring-accent-teal
                    ${
                      sceneId === id
                        ? "bg-accent-teal text-white font-medium"
                        : "bg-surface/50 text-muted hover:bg-surface hover:text-foreground"
                    }
                  `}
                  title={name}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Spawn Mode Selector */}
          <div className="mb-4">
            <span className="text-xs text-foreground/80 block mb-2">
              Spawn Shape (click to spawn)
            </span>
            <div className="grid grid-cols-3 gap-1">
              {SPAWN_MODES.map(({ id, label, icon }) => (
                <button
                  key={id}
                  onClick={() => onSpawnModeChange(id)}
                  className={`
                    px-2 py-1.5 text-xs rounded-md transition-all flex items-center justify-center gap-1
                    focus:outline-none focus:ring-2 focus:ring-accent-teal
                    ${
                      spawnMode === id
                        ? "bg-accent-teal text-white font-medium"
                        : "bg-surface/50 text-muted hover:bg-surface hover:text-foreground"
                    }
                  `}
                  title={label}
                >
                  <span className="text-base leading-none">{icon}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Physics Sliders */}
          <div className="mb-4 space-y-3">
            <Slider
              label="Gravity"
              value={gravity}
              onChange={onGravityChange}
              min={-2}
              max={2}
              step={0.1}
            />
            <Slider
              label="Friction"
              value={friction}
              onChange={onFrictionChange}
              min={0}
              max={1}
              step={0.05}
            />
            <Slider
              label="Bounce"
              value={restitution}
              onChange={onRestitutionChange}
              min={0}
              max={1}
              step={0.05}
            />
            <Slider
              label="Time Scale"
              value={timeScale}
              onChange={onTimeScaleChange}
              min={0.1}
              max={2}
              step={0.1}
              displayValue={`${timeScale.toFixed(1)}x`}
            />
          </div>

          {/* Action Buttons */}
          <div className="mb-4">
            <span className="text-xs text-foreground/80 block mb-2">
              Actions
            </span>
            <div className="flex gap-2">
              <button
                onClick={onClear}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-md
                  bg-surface/50 text-muted hover:bg-surface hover:text-foreground transition-colors
                  focus:outline-none focus:ring-2 focus:ring-accent-teal"
                title="Clear all bodies (C)"
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              <button
                onClick={onReset}
                className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-md
                  bg-surface/50 text-muted hover:bg-surface hover:text-foreground transition-colors
                  focus:outline-none focus:ring-2 focus:ring-accent-teal"
                title="Reset scene (R)"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Toggle Switches */}
          <div className="space-y-1">
            <ToggleSwitch
              label="Debug View"
              checked={showDebug}
              onChange={onToggleDebug}
              shortcut="D"
            />
            <ToggleSwitch
              label="Trails"
              checked={showTrails}
              onChange={onToggleTrails}
              shortcut="T"
            />
          </div>

          {/* Keyboard Shortcuts Hint */}
          <div className="mt-4 pt-3 border-t border-border">
            <span className="text-[10px] text-muted block">
              Space: pause | C: clear | R: reset | D: debug | T: trails
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PhysicsControlsPanel;
