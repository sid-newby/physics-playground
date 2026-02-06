"use client";

import {
  useEffect,
  useRef,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import Matter from "matter-js";
import {
  createCircle,
  createRectangle,
  createPolygon,
  createStaticGround,
  createWalls,
  getBodySpeed,
  calculateLaunchVelocity,
  ACCENT_COLORS,
} from "@/lib/physics-utils";
import { getPresetById } from "./scene-presets";

// ============================================================================
// Types & Interfaces
// ============================================================================

export interface PhysicsCanvasProps {
  sceneId: string;
  gravity: { x: number; y: number };
  friction: number;
  restitution: number;
  airFriction: number;
  timeScale: number;
  isPaused: boolean;
  spawnMode: "circle" | "rectangle" | "polygon";
  showDebug?: boolean;
  showTrails?: boolean;
  onBodyCountChange?: (count: number) => void;
}

// ============================================================================
// Trail Position Type
// ============================================================================

interface TrailPosition {
  x: number;
  y: number;
}

// ============================================================================
// Spawn Animation Type
// ============================================================================

interface SpawnAnimation {
  startTime: number;
  x: number;
  y: number;
  color: string;
}

export interface PhysicsCanvasRef {
  clear: () => void;
  resetScene: () => void;
  addBody: (
    type: "circle" | "rectangle" | "polygon",
    x: number,
    y: number,
    velocity?: { x: number; y: number }
  ) => void;
  setTimeScale: (scale: number) => void;
}

// ============================================================================
// FPS Monitoring (Optimized)
// ============================================================================

interface FPSMonitor {
  samples: Float32Array;
  sampleIndex: number;
  sampleCount: number;
  lastTime: number;
  currentFPS: number;
  sum: number;
}

const FPS_SAMPLE_SIZE = 30;
const FPS_LOW_THRESHOLD = 30;
const FIXED_DELTA = 1000 / 60; // 16.67ms fixed timestep for physics stability
const MAX_BODIES = 200; // Maximum dynamic bodies before removing oldest
const TRAIL_HISTORY_DESKTOP = 15;
const TRAIL_HISTORY_MOBILE = 5;

function createFPSMonitor(): FPSMonitor {
  return {
    samples: new Float32Array(FPS_SAMPLE_SIZE),
    sampleIndex: 0,
    sampleCount: 0,
    lastTime: performance.now(),
    currentFPS: 60,
    sum: 0,
  };
}

function updateFPSMonitor(monitor: FPSMonitor): number {
  const now = performance.now();
  const delta = now - monitor.lastTime;
  monitor.lastTime = now;

  if (delta > 0) {
    const fps = 1000 / delta;

    // Subtract old value from sum, add new value
    monitor.sum -= monitor.samples[monitor.sampleIndex];
    monitor.samples[monitor.sampleIndex] = fps;
    monitor.sum += fps;

    // Update circular buffer index
    monitor.sampleIndex = (monitor.sampleIndex + 1) % FPS_SAMPLE_SIZE;
    if (monitor.sampleCount < FPS_SAMPLE_SIZE) {
      monitor.sampleCount++;
    }

    // Calculate average from running sum
    monitor.currentFPS = monitor.sum / monitor.sampleCount;
  }

  return monitor.currentFPS;
}

// ============================================================================
// Rendering Utilities
// ============================================================================

/**
 * Convert hex color to rgba
 */
function hexToRgba(hex: string, alpha: number): string {
  // Handle rgb/rgba formats
  if (hex.startsWith("rgb")) {
    const match = hex.match(/\d+/g);
    if (match && match.length >= 3) {
      return `rgba(${match[0]}, ${match[1]}, ${match[2]}, ${alpha})`;
    }
    return `rgba(0, 0, 0, ${alpha})`;
  }

  // Handle hex formats
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (result) {
    return `rgba(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}, ${alpha})`;
  }
  return `rgba(20, 184, 166, ${alpha})`; // Default teal
}

/**
 * Draw motion trails for bodies
 */
function drawTrails(
  ctx: CanvasRenderingContext2D,
  world: Matter.World,
  bodyTrails: Map<number, TrailPosition[]>
): void {
  for (const body of world.bodies) {
    const trail = bodyTrails.get(body.id);
    if (trail && trail.length > 1) {
      const color = body.render?.fillStyle || ACCENT_COLORS.teal;
      for (let i = 0; i < trail.length - 1; i++) {
        const opacity = ((i + 1) / trail.length) * 0.3;
        const size = 3 + (i / trail.length) * 5;
        ctx.beginPath();
        ctx.arc(trail[i].x, trail[i].y, size, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(color, opacity);
        ctx.fill();
      }
    }
  }
}

/**
 * Draw spawn animation ring
 */
function drawSpawnAnimation(
  ctx: CanvasRenderingContext2D,
  animation: SpawnAnimation,
  currentTime: number
): boolean {
  const elapsed = currentTime - animation.startTime;
  const duration = 300; // 0.3 seconds

  if (elapsed >= duration) {
    return false; // Animation complete
  }

  const progress = elapsed / duration;
  const maxRadius = 50;
  const radius = maxRadius * progress;
  const opacity = 1 - progress;

  ctx.beginPath();
  ctx.arc(animation.x, animation.y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = hexToRgba(animation.color, opacity * 0.8);
  ctx.lineWidth = 2 + (1 - progress) * 2;
  ctx.stroke();

  return true; // Animation still active
}

/**
 * Draw a single body based on its type
 */
function drawBody(
  ctx: CanvasRenderingContext2D,
  body: Matter.Body,
  showDebug: boolean,
  enableGlow: boolean = true
): void {
  const vertices = body.vertices;
  const fillStyle = body.render?.fillStyle || ACCENT_COLORS.teal;

  // Add glow effect for high-speed bodies (skip on mobile for performance)
  const speed = getBodySpeed(body);
  if (enableGlow && speed > 5 && !body.isStatic) {
    const glowIntensity = Math.min((speed - 5) / 20, 1) * 15;
    ctx.shadowColor = fillStyle;
    ctx.shadowBlur = glowIntensity;
  }

  ctx.beginPath();
  ctx.moveTo(vertices[0].x, vertices[0].y);
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i].x, vertices[i].y);
  }
  ctx.closePath();

  // Fill the body
  ctx.fillStyle = fillStyle;
  ctx.fill();

  // Add subtle stroke outline
  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Reset shadow after drawing
  ctx.shadowBlur = 0;

  // Debug mode: draw velocity vectors
  if (showDebug && !body.isStatic) {
    if (speed > 0.1) {
      const velocityScale = 10;
      ctx.beginPath();
      ctx.moveTo(body.position.x, body.position.y);
      ctx.lineTo(
        body.position.x + body.velocity.x * velocityScale,
        body.position.y + body.velocity.y * velocityScale
      );
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw arrowhead
      const angle = Math.atan2(body.velocity.y, body.velocity.x);
      const arrowLength = 6;
      const endX = body.position.x + body.velocity.x * velocityScale;
      const endY = body.position.y + body.velocity.y * velocityScale;

      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowLength * Math.cos(angle - Math.PI / 6),
        endY - arrowLength * Math.sin(angle - Math.PI / 6)
      );
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowLength * Math.cos(angle + Math.PI / 6),
        endY - arrowLength * Math.sin(angle + Math.PI / 6)
      );
      ctx.stroke();
    }
  }
}

/**
 * Draw a constraint as a line between two points
 */
function drawConstraint(
  ctx: CanvasRenderingContext2D,
  constraint: Matter.Constraint
): void {
  const bodyA = constraint.bodyA;
  const bodyB = constraint.bodyB;
  const pointA = constraint.pointA;
  const pointB = constraint.pointB;

  // Calculate start point
  let startX: number, startY: number;
  if (bodyA) {
    startX = bodyA.position.x + (pointA?.x || 0);
    startY = bodyA.position.y + (pointA?.y || 0);
  } else if (pointA) {
    startX = pointA.x;
    startY = pointA.y;
  } else {
    return;
  }

  // Calculate end point
  let endX: number, endY: number;
  if (bodyB) {
    endX = bodyB.position.x + (pointB?.x || 0);
    endY = bodyB.position.y + (pointB?.y || 0);
  } else if (pointB) {
    endX = pointB.x;
    endY = pointB.y;
  } else {
    return;
  }

  // Draw the constraint line
  const renderOptions = constraint.render;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = renderOptions?.strokeStyle || "#64748b";
  ctx.lineWidth = renderOptions?.lineWidth || 2;
  ctx.stroke();
}

/**
 * Draw debug wireframes for collision bounds
 */
function drawDebugWireframe(
  ctx: CanvasRenderingContext2D,
  body: Matter.Body
): void {
  const vertices = body.vertices;

  ctx.beginPath();
  ctx.moveTo(vertices[0].x, vertices[0].y);
  for (let i = 1; i < vertices.length; i++) {
    ctx.lineTo(vertices[i].x, vertices[i].y);
  }
  ctx.closePath();

  ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw center point
  ctx.beginPath();
  ctx.arc(body.position.x, body.position.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#22d3ee";
  ctx.fill();
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * PhysicsCanvas Component
 *
 * Renders a Matter.js physics simulation with custom canvas rendering.
 * Features:
 * - Custom render loop using requestAnimationFrame
 * - Scene preset loading
 * - Configurable gravity, friction, and restitution
 * - Debug mode with velocity vectors and wireframes
 * - FPS monitoring
 * - Interactive body spawning
 */
export const PhysicsCanvas = forwardRef<PhysicsCanvasRef, PhysicsCanvasProps>(
  function PhysicsCanvas(
    {
      sceneId,
      gravity,
      friction,
      restitution,
      airFriction,
      timeScale,
      isPaused,
      spawnMode,
      showDebug = false,
      showTrails = false,
      onBodyCountChange,
    },
    ref
  ) {
    // Canvas refs
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

    // Matter.js engine refs
    const engineRef = useRef<Matter.Engine | null>(null);
    const worldRef = useRef<Matter.World | null>(null);

    // Animation refs
    const animationFrameRef = useRef<number>(0);
    const fpsMonitorRef = useRef<FPSMonitor | null>(null);
    const lastUpdateTimeRef = useRef<number>(0);

    // Visual effects refs
    const bodyTrailsRef = useRef<Map<number, TrailPosition[]>>(new Map());
    const spawnAnimationsRef = useRef<SpawnAnimation[]>([]);

    // Dimension refs
    const widthRef = useRef<number>(0);
    const heightRef = useRef<number>(0);

    // Mouse constraint refs
    const mouseRef = useRef<Matter.Mouse | null>(null);
    const mouseConstraintRef = useRef<Matter.MouseConstraint | null>(null);

    // Interaction state refs
    const isSpawningRef = useRef<boolean>(false);
    const isDraggingBodyRef = useRef<boolean>(false);
    const spawnStartRef = useRef<{ x: number; y: number } | null>(null);
    const currentMousePosRef = useRef<{ x: number; y: number } | null>(null);
    const touchIdentifierRef = useRef<number | null>(null);

    // Mobile detection ref (for performance optimization)
    const isMobileRef = useRef<boolean>(false);

    // Track body creation order for removal when exceeding MAX_BODIES
    const bodyCreationOrderRef = useRef<number[]>([]);

    // Params refs to avoid stale closures
    const paramsRef = useRef({
      sceneId,
      gravity,
      friction,
      restitution,
      airFriction,
      timeScale,
      isPaused,
      spawnMode,
      showDebug,
      showTrails,
    });

    // Update params ref when props change
    useEffect(() => {
      paramsRef.current = {
        sceneId,
        gravity,
        friction,
        restitution,
        airFriction,
        timeScale,
        isPaused,
        spawnMode,
        showDebug,
        showTrails,
      };

      // Update engine gravity when gravity prop changes
      if (engineRef.current) {
        engineRef.current.gravity.x = gravity.x;
        engineRef.current.gravity.y = gravity.y;
      }
    }, [
      sceneId,
      gravity,
      friction,
      restitution,
      airFriction,
      timeScale,
      isPaused,
      spawnMode,
      showDebug,
      showTrails,
    ]);

    /**
     * Count dynamic bodies (non-static, non-boundary)
     */
    const countDynamicBodies = useCallback((): number => {
      const world = worldRef.current;
      if (!world) return 0;

      return world.bodies.filter(
        (body) =>
          !body.isStatic &&
          body.label !== "ground" &&
          body.label !== "wall"
      ).length;
    }, []);

    /**
     * Clear all dynamic bodies from the world
     */
    const clearDynamicBodies = useCallback(() => {
      const world = worldRef.current;
      if (!world) return;

      const bodiesToRemove = world.bodies.filter(
        (body) =>
          !body.isStatic &&
          body.label !== "ground" &&
          body.label !== "wall"
      );

      Matter.World.remove(world, bodiesToRemove);

      // Also clear constraints
      const constraintsToRemove = [...world.constraints];
      Matter.World.remove(world, constraintsToRemove);

      // Clear trails, spawn animations, and body creation order
      bodyTrailsRef.current.clear();
      spawnAnimationsRef.current = [];
      bodyCreationOrderRef.current = [];

      onBodyCountChange?.(0);
    }, [onBodyCountChange]);

    /**
     * Load a scene preset
     */
    const loadScenePreset = useCallback(
      (presetId: string) => {
        const engine = engineRef.current;
        const world = worldRef.current;
        if (!engine || !world) return;

        const width = widthRef.current;
        const height = heightRef.current;

        // Clear existing bodies and constraints
        Matter.World.clear(world, false);

        // Clear trails, spawn animations, and body creation order
        bodyTrailsRef.current.clear();
        spawnAnimationsRef.current = [];
        bodyCreationOrderRef.current = [];

        // Get the preset
        const preset = getPresetById(presetId);
        if (!preset) {
          // Default to sandbox if preset not found
          const bodies = [
            ...createWalls(width, height),
            createStaticGround(width, height),
          ];
          Matter.World.add(world, bodies);
          onBodyCountChange?.(0);
          return;
        }

        // Setup the scene
        const { bodies, constraints } = preset.setup(engine, width, height);
        Matter.World.add(world, bodies);
        if (constraints.length > 0) {
          Matter.World.add(world, constraints);
        }

        onBodyCountChange?.(countDynamicBodies());
      },
      [countDynamicBodies, onBodyCountChange]
    );

    /**
     * Add a body to the world
     */
    const addBody = useCallback(
      (
        type: "circle" | "rectangle" | "polygon",
        x: number,
        y: number,
        velocity?: { x: number; y: number }
      ) => {
        const world = worldRef.current;
        if (!world) return;

        const params = paramsRef.current;
        const options = {
          friction: params.friction,
          restitution: params.restitution,
          frictionAir: params.airFriction,
        };

        // Enforce body limit - remove oldest bodies if at max
        const currentDynamicCount = countDynamicBodies();
        if (currentDynamicCount >= MAX_BODIES) {
          // Remove oldest bodies to make room
          const bodiesToRemove = Math.max(1, Math.floor(MAX_BODIES * 0.1)); // Remove 10% when at limit
          const creationOrder = bodyCreationOrderRef.current;

          for (let i = 0; i < bodiesToRemove && creationOrder.length > 0; i++) {
            const oldestBodyId = creationOrder.shift();
            if (oldestBodyId !== undefined) {
              const bodyToRemove = world.bodies.find(b => b.id === oldestBodyId);
              if (bodyToRemove) {
                Matter.World.remove(world, bodyToRemove);
                // Clean up trail for removed body
                bodyTrailsRef.current.delete(oldestBodyId);
              }
            }
          }
        }

        let body: Matter.Body;

        switch (type) {
          case "circle":
            body = createCircle(x, y, 20 + Math.random() * 20, options);
            break;
          case "rectangle":
            body = createRectangle(
              x,
              y,
              30 + Math.random() * 30,
              30 + Math.random() * 30,
              options
            );
            break;
          case "polygon":
            body = createPolygon(
              x,
              y,
              Math.floor(3 + Math.random() * 5),
              20 + Math.random() * 15,
              options
            );
            break;
          default:
            body = createCircle(x, y, 25, options);
        }

        if (velocity) {
          Matter.Body.setVelocity(body, velocity);
        }

        Matter.World.add(world, body);

        // Track body creation order for removal when at limit
        bodyCreationOrderRef.current.push(body.id);

        // Add spawn animation
        const bodyColor = body.render?.fillStyle || ACCENT_COLORS.teal;
        spawnAnimationsRef.current.push({
          startTime: performance.now(),
          x,
          y,
          color: bodyColor,
        });

        onBodyCountChange?.(countDynamicBodies());
      },
      [countDynamicBodies, onBodyCountChange]
    );

    /**
     * Set the time scale
     */
    const setTimeScale = useCallback((scale: number) => {
      paramsRef.current.timeScale = scale;
    }, []);

    /**
     * Reset the current scene
     */
    const resetScene = useCallback(() => {
      loadScenePreset(paramsRef.current.sceneId);
    }, [loadScenePreset]);

    /**
     * Render the physics world to canvas
     */
    const render = useCallback(() => {
      const ctx = ctxRef.current;
      const world = worldRef.current;
      if (!ctx || !world) return;

      const width = widthRef.current;
      const height = heightRef.current;
      const params = paramsRef.current;

      // Clear canvas with dark background
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, width, height);

      // Update trail positions if trails are enabled
      if (params.showTrails) {
        const trailHistoryLimit = isMobileRef.current ? TRAIL_HISTORY_MOBILE : TRAIL_HISTORY_DESKTOP;
        const currentBodyIds = new Set<number>();
        for (const body of world.bodies) {
          currentBodyIds.add(body.id);
          if (!body.isStatic && getBodySpeed(body) > 0.5) {
            const trail = bodyTrailsRef.current.get(body.id) || [];
            trail.push({ x: body.position.x, y: body.position.y });
            if (trail.length > trailHistoryLimit) trail.shift();
            bodyTrailsRef.current.set(body.id, trail);
          }
        }
        // Clean up trails for removed bodies
        for (const bodyId of bodyTrailsRef.current.keys()) {
          if (!currentBodyIds.has(bodyId)) {
            bodyTrailsRef.current.delete(bodyId);
          }
        }
      }

      // Draw trails before bodies (if enabled)
      if (params.showTrails) {
        drawTrails(ctx, world, bodyTrailsRef.current);
      }

      // Draw constraints (behind bodies)
      for (const constraint of world.constraints) {
        drawConstraint(ctx, constraint);
      }

      // Draw all bodies (disable glow on mobile for performance)
      const enableGlow = !isMobileRef.current;
      for (const body of world.bodies) {
        drawBody(ctx, body, params.showDebug, enableGlow);

        // Draw debug wireframes if enabled
        if (params.showDebug && !body.isStatic) {
          drawDebugWireframe(ctx, body);
        }
      }

      // Draw spawn animations
      const currentTime = performance.now();
      spawnAnimationsRef.current = spawnAnimationsRef.current.filter(
        (animation) => drawSpawnAnimation(ctx, animation, currentTime)
      );

      // Draw spawn preview line during drag-to-throw
      if (isSpawningRef.current && spawnStartRef.current && currentMousePosRef.current) {
        const start = spawnStartRef.current;
        const current = currentMousePosRef.current;

        ctx.save();

        // Draw launch direction line (from current position back to start, showing direction of throw)
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(current.x, current.y);
        ctx.strokeStyle = "rgba(217, 70, 239, 0.8)"; // pink
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw arrowhead at the start position (direction of throw)
        const angle = Math.atan2(start.y - current.y, start.x - current.x);
        const arrowLength = 12;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(
          start.x - arrowLength * Math.cos(angle - Math.PI / 6),
          start.y - arrowLength * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(
          start.x - arrowLength * Math.cos(angle + Math.PI / 6),
          start.y - arrowLength * Math.sin(angle + Math.PI / 6)
        );
        ctx.strokeStyle = "rgba(217, 70, 239, 1)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw preview circle at spawn position
        ctx.beginPath();
        ctx.arc(start.x, start.y, 25, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(20, 184, 166, 0.6)"; // teal
        ctx.lineWidth = 2;
        ctx.stroke();

        // Calculate and display velocity magnitude
        const velocity = calculateLaunchVelocity(start.x, start.y, current.x, current.y);
        const speed = Math.sqrt(velocity.x * velocity.x + velocity.y * velocity.y);
        if (speed > 0.5) {
          ctx.font = "12px monospace";
          ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
          ctx.fillText(`v: ${speed.toFixed(1)}`, start.x + 30, start.y - 10);
        }

        ctx.restore();
      }

      // Draw debug overlay if enabled
      if (params.showDebug && fpsMonitorRef.current) {
        const fps = fpsMonitorRef.current.currentFPS;
        const bodyCount = countDynamicBodies();
        const constraintCount = world.constraints.length;

        ctx.save();

        // Draw background
        ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
        ctx.fillRect(10, 10, 180, 120);

        // Draw text
        ctx.fillStyle = fps < FPS_LOW_THRESHOLD ? "#ef4444" : "#14b8a6";
        ctx.font = "14px monospace";
        ctx.fillText(`FPS: ${fps.toFixed(1)}`, 20, 30);

        ctx.fillStyle = "#ffffff";
        ctx.fillText(`Bodies: ${bodyCount}`, 20, 50);
        ctx.fillText(`Constraints: ${constraintCount}`, 20, 70);
        ctx.fillText(
          `Gravity: ${params.gravity.x.toFixed(1)}, ${params.gravity.y.toFixed(1)}`,
          20,
          90
        );

        // Show interaction state
        const interactionState = isDraggingBodyRef.current
          ? "Dragging"
          : isSpawningRef.current
            ? "Spawning"
            : "Idle";
        ctx.fillStyle = isDraggingBodyRef.current || isSpawningRef.current ? "#14b8a6" : "#666";
        ctx.fillText(`Mode: ${interactionState}`, 20, 110);

        ctx.restore();
      }
    }, [countDynamicBodies]);

    /**
     * Handle canvas resize
     */
    const handleResize = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const parent = canvas.parentElement;
      if (!parent) return;

      const { width, height } = parent.getBoundingClientRect();

      // Ensure minimum dimensions
      const finalWidth = Math.max(100, Math.floor(width));
      const finalHeight = Math.max(100, Math.floor(height));

      // Set canvas dimensions
      canvas.width = finalWidth;
      canvas.height = finalHeight;

      widthRef.current = finalWidth;
      heightRef.current = finalHeight;

      // Get context with performance hints
      const ctx = canvas.getContext("2d", {
        alpha: false, // No transparency needed, improves performance
        willReadFrequently: false, // We don't read pixels back
      });
      if (!ctx) return;
      ctxRef.current = ctx;

      // Update mouse element bounds if mouse exists
      if (mouseRef.current && canvas) {
        Matter.Mouse.setElement(mouseRef.current, canvas);
      }

      // Reload scene with new dimensions
      if (engineRef.current && worldRef.current) {
        loadScenePreset(paramsRef.current.sceneId);
      }
    }, [loadScenePreset]);

    // ========================================================================
    // Coordinate Conversion Utilities
    // ========================================================================

    /**
     * Convert client coordinates to canvas coordinates
     */
    const clientToCanvas = useCallback(
      (clientX: number, clientY: number): { x: number; y: number } | null => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        return {
          x: (clientX - rect.left) * scaleX,
          y: (clientY - rect.top) * scaleY,
        };
      },
      []
    );

    /**
     * Check if a point is on any dynamic body
     * Uses Matter.Query.point for efficient spatial query
     */
    const getBodyAtPoint = useCallback(
      (x: number, y: number): Matter.Body | null => {
        const world = worldRef.current;
        if (!world) return null;

        // Use Matter.Query.point for efficient spatial query
        const bodies = Matter.Query.point(world.bodies, { x, y });

        // Return first non-static body found
        for (const body of bodies) {
          if (!body.isStatic) {
            return body;
          }
        }

        return null;
      },
      []
    );

    // ========================================================================
    // Mouse Event Handlers
    // ========================================================================

    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvasPos = clientToCanvas(e.clientX, e.clientY);
        if (!canvasPos) return;

        // Check if we're clicking on an existing body
        const bodyAtPoint = getBodyAtPoint(canvasPos.x, canvasPos.y);

        if (bodyAtPoint) {
          // Let the mouse constraint handle dragging
          isDraggingBodyRef.current = true;
          isSpawningRef.current = false;
        } else {
          // Start spawning a new body
          isSpawningRef.current = true;
          isDraggingBodyRef.current = false;
          spawnStartRef.current = canvasPos;
          currentMousePosRef.current = canvasPos;
        }
      },
      [clientToCanvas, getBodyAtPoint]
    );

    const handleMouseMove = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvasPos = clientToCanvas(e.clientX, e.clientY);
        if (!canvasPos) return;

        currentMousePosRef.current = canvasPos;

        // Update cursor based on what's under it
        const canvas = canvasRef.current;
        if (canvas) {
          if (isDraggingBodyRef.current) {
            canvas.style.cursor = "grabbing";
          } else if (getBodyAtPoint(canvasPos.x, canvasPos.y)) {
            canvas.style.cursor = "grab";
          } else {
            canvas.style.cursor = "crosshair";
          }
        }
      },
      [clientToCanvas, getBodyAtPoint]
    );

    const handleMouseUp = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvasPos = clientToCanvas(e.clientX, e.clientY);

        if (isSpawningRef.current && spawnStartRef.current && canvasPos) {
          const start = spawnStartRef.current;

          // Calculate velocity from drag
          const velocity = calculateLaunchVelocity(
            start.x,
            start.y,
            canvasPos.x,
            canvasPos.y
          );

          // Spawn the body
          addBody(paramsRef.current.spawnMode, start.x, start.y, velocity);
        }

        // Reset interaction state
        isSpawningRef.current = false;
        isDraggingBodyRef.current = false;
        spawnStartRef.current = null;

        // Update cursor
        const canvas = canvasRef.current;
        if (canvas && canvasPos) {
          if (getBodyAtPoint(canvasPos.x, canvasPos.y)) {
            canvas.style.cursor = "grab";
          } else {
            canvas.style.cursor = "crosshair";
          }
        }
      },
      [clientToCanvas, addBody, getBodyAtPoint]
    );

    const handleMouseLeave = useCallback(() => {
      // Cancel spawning if mouse leaves canvas
      if (isSpawningRef.current) {
        isSpawningRef.current = false;
        spawnStartRef.current = null;
      }
      isDraggingBodyRef.current = false;
      currentMousePosRef.current = null;

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.cursor = "crosshair";
      }
    }, []);

    // ========================================================================
    // Touch Event Handlers
    // ========================================================================

    const handleTouchStart = useCallback(
      (e: React.TouchEvent<HTMLCanvasElement>) => {
        if (e.touches.length !== 1) return;

        const touch = e.touches[0];
        const canvasPos = clientToCanvas(touch.clientX, touch.clientY);
        if (!canvasPos) return;

        touchIdentifierRef.current = touch.identifier;

        // Check if we're touching an existing body
        const bodyAtPoint = getBodyAtPoint(canvasPos.x, canvasPos.y);

        if (bodyAtPoint) {
          // Let the mouse constraint handle dragging
          isDraggingBodyRef.current = true;
          isSpawningRef.current = false;

          // Simulate mouse position for Matter.MouseConstraint
          if (mouseRef.current) {
            Matter.Mouse.setOffset(mouseRef.current, { x: 0, y: 0 });
            mouseRef.current.position.x = canvasPos.x;
            mouseRef.current.position.y = canvasPos.y;
            mouseRef.current.button = 0;
          }
        } else {
          // Start spawning a new body
          isSpawningRef.current = true;
          isDraggingBodyRef.current = false;
          spawnStartRef.current = canvasPos;
          currentMousePosRef.current = canvasPos;
        }
      },
      [clientToCanvas, getBodyAtPoint]
    );

    const handleTouchMove = useCallback(
      (e: React.TouchEvent<HTMLCanvasElement>) => {
        // Prevent scrolling while interacting
        e.preventDefault();

        // Find our tracked touch
        let touch: React.Touch | undefined;
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === touchIdentifierRef.current) {
            touch = e.touches[i];
            break;
          }
        }
        if (!touch) return;

        const canvasPos = clientToCanvas(touch.clientX, touch.clientY);
        if (!canvasPos) return;

        currentMousePosRef.current = canvasPos;

        // Update mouse position for Matter.MouseConstraint
        if (isDraggingBodyRef.current && mouseRef.current) {
          mouseRef.current.position.x = canvasPos.x;
          mouseRef.current.position.y = canvasPos.y;
        }
      },
      [clientToCanvas]
    );

    const handleTouchEnd = useCallback(
      (e: React.TouchEvent<HTMLCanvasElement>) => {
        // Find if our tracked touch ended
        let touchEnded = true;
        for (let i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === touchIdentifierRef.current) {
            touchEnded = false;
            break;
          }
        }
        if (!touchEnded) return;

        if (isSpawningRef.current && spawnStartRef.current && currentMousePosRef.current) {
          const start = spawnStartRef.current;
          const end = currentMousePosRef.current;

          // Calculate velocity from drag
          const velocity = calculateLaunchVelocity(
            start.x,
            start.y,
            end.x,
            end.y
          );

          // Spawn the body
          addBody(paramsRef.current.spawnMode, start.x, start.y, velocity);
        }

        // Release mouse button for Matter.MouseConstraint
        if (mouseRef.current) {
          mouseRef.current.button = -1;
        }

        // Reset interaction state
        isSpawningRef.current = false;
        isDraggingBodyRef.current = false;
        spawnStartRef.current = null;
        currentMousePosRef.current = null;
        touchIdentifierRef.current = null;
      },
      [addBody]
    );

    // Expose ref methods
    useImperativeHandle(
      ref,
      () => ({
        clear: clearDynamicBodies,
        resetScene,
        addBody,
        setTimeScale,
      }),
      [clearDynamicBodies, resetScene, addBody, setTimeScale]
    );

    // Initialize engine and start animation
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // Detect mobile for performance optimizations
      isMobileRef.current =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent
        ) || window.innerWidth < 768;

      // Create Matter.js engine
      const engine = Matter.Engine.create({
        gravity: { x: gravity.x, y: gravity.y },
      });
      engineRef.current = engine;
      worldRef.current = engine.world;

      // Create Matter.Mouse for interaction
      const mouse = Matter.Mouse.create(canvas);
      mouseRef.current = mouse;

      // Scale mouse for HiDPI displays
      mouse.pixelRatio = window.devicePixelRatio || 1;

      // Create MouseConstraint for dragging bodies
      const mouseConstraint = Matter.MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: {
          stiffness: 0.2,
          render: {
            visible: false, // We render our own visual feedback
          },
        },
      });
      mouseConstraintRef.current = mouseConstraint;

      // Add mouse constraint to world
      Matter.World.add(engine.world, mouseConstraint);

      // Track when mouse constraint starts/stops dragging
      Matter.Events.on(mouseConstraint, "startdrag", () => {
        isDraggingBodyRef.current = true;
        isSpawningRef.current = false;
        spawnStartRef.current = null;
      });

      Matter.Events.on(mouseConstraint, "enddrag", () => {
        isDraggingBodyRef.current = false;
      });

      // Initial resize
      handleResize();

      // Load initial scene
      loadScenePreset(sceneId);

      // Reset timing
      lastUpdateTimeRef.current = performance.now();
      fpsMonitorRef.current = createFPSMonitor();

      /**
       * Main animation loop with fixed timestep physics
       */
      let accumulatedTime = 0;

      const animate = () => {
        const params = paramsRef.current;
        const now = performance.now();

        // Update FPS monitor
        if (fpsMonitorRef.current) {
          if (params.showDebug) {
            updateFPSMonitor(fpsMonitorRef.current);
          } else {
            fpsMonitorRef.current.lastTime = now;
          }
        }

        // Calculate delta time
        const delta = now - lastUpdateTimeRef.current;
        lastUpdateTimeRef.current = now;

        // Update physics if not paused using fixed timestep for stability
        if (!params.isPaused && engineRef.current) {
          // Accumulate time and step with fixed delta for consistent physics
          accumulatedTime += delta * params.timeScale;

          // Cap accumulated time to prevent spiral of death
          const maxAccumulatedTime = FIXED_DELTA * 5;
          if (accumulatedTime > maxAccumulatedTime) {
            accumulatedTime = maxAccumulatedTime;
          }

          // Step physics with fixed timestep
          while (accumulatedTime >= FIXED_DELTA) {
            Matter.Engine.update(engineRef.current, FIXED_DELTA);
            accumulatedTime -= FIXED_DELTA;
          }
        }

        // Render the scene
        render();

        // Continue animation loop
        animationFrameRef.current = requestAnimationFrame(animate);
      };

      // Start animation loop
      animationFrameRef.current = requestAnimationFrame(animate);

      // Set up resize observer
      const resizeObserver = new ResizeObserver(handleResize);
      if (canvas.parentElement) {
        resizeObserver.observe(canvas.parentElement);
      }

      // Capture refs for cleanup
      const bodyTrails = bodyTrailsRef.current;

      // Cleanup
      return () => {
        cancelAnimationFrame(animationFrameRef.current);
        resizeObserver.disconnect();

        // Clear mouse constraint events
        if (mouseConstraintRef.current) {
          Matter.Events.off(mouseConstraintRef.current, "startdrag");
          Matter.Events.off(mouseConstraintRef.current, "enddrag");
        }

        // Clear Matter.js engine
        if (engineRef.current) {
          Matter.Engine.clear(engineRef.current);
          engineRef.current = null;
        }
        worldRef.current = null;
        mouseRef.current = null;
        mouseConstraintRef.current = null;

        // Clear visual effects refs
        bodyTrails.clear();
        spawnAnimationsRef.current = [];
        bodyCreationOrderRef.current = [];

        // Clear refs
        ctxRef.current = null;
        fpsMonitorRef.current = null;
      };
    }, [handleResize, loadScenePreset, render, sceneId, gravity.x, gravity.y]);

    // Reload scene when sceneId changes
    useEffect(() => {
      if (engineRef.current && worldRef.current) {
        loadScenePreset(sceneId);
      }
    }, [sceneId, loadScenePreset]);

    return (
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          cursor: "crosshair",
          touchAction: "none", // Prevent default touch behaviors
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />
    );
  }
);

export default PhysicsCanvas;
