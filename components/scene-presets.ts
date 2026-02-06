/**
 * Scene Presets for Physics Playground
 *
 * Pre-configured physics scenarios that users can load.
 */

import Matter from "matter-js";
import {
  createCircle,
  createRectangle,
  createStaticGround,
  createWalls,
  ACCENT_COLORS,
} from "@/lib/physics-utils";

export interface ScenePreset {
  id: string;
  name: string;
  shortName: string; // For button labels (max 6 chars)
  description: string;
  setup: (
    engine: Matter.Engine,
    width: number,
    height: number
  ) => {
    bodies: Matter.Body[];
    constraints: Matter.Constraint[];
  };
}

export const SCENE_PRESETS: ScenePreset[] = [
  // 1. Sandbox - empty playground with ground and walls
  {
    id: "sandbox",
    name: "Sandbox",
    shortName: "Sand",
    description: "Empty playground - spawn objects freely",
    setup: (_engine, width, height) => {
      const bodies = [...createWalls(width, height), createStaticGround(width, height)];
      return { bodies, constraints: [] };
    },
  },

  // 2. Newton's Cradle - pendulum balls
  {
    id: "cradle",
    name: "Newton's Cradle",
    shortName: "Cradle",
    description: "Classic momentum transfer demonstration",
    setup: (_engine, width, height) => {
      const bodies: Matter.Body[] = [];
      const constraints: Matter.Constraint[] = [];

      // Add ground and walls
      bodies.push(...createWalls(width, height));
      bodies.push(createStaticGround(width, height));

      // Cradle configuration
      const ballCount = 5;
      const ballRadius = 25;
      const stringLength = 200;
      const spacing = ballRadius * 2 + 2; // Slight gap for collision detection
      const startX = width / 2 - ((ballCount - 1) * spacing) / 2;
      const anchorY = height * 0.2; // Fixed points near top
      const ballY = anchorY + stringLength;

      // Create balls and their constraints
      for (let i = 0; i < ballCount; i++) {
        const x = startX + i * spacing;

        // Create ball with low friction for better momentum transfer
        const ball = createCircle(x, ballY, ballRadius, {
          friction: 0,
          frictionAir: 0.0001,
          restitution: 1, // Perfect elasticity for momentum transfer
          density: 0.004,
          label: `cradle-ball-${i}`,
        });

        // Pull the first ball to the left to start the demonstration
        if (i === 0) {
          Matter.Body.setPosition(ball, {
            x: x - stringLength * 0.6,
            y: anchorY + Math.sqrt(stringLength * stringLength - (stringLength * 0.6) ** 2),
          });
        }

        bodies.push(ball);

        // Create constraint from fixed anchor point to ball
        const constraint = Matter.Constraint.create({
          pointA: { x, y: anchorY },
          bodyB: ball,
          pointB: { x: 0, y: 0 },
          length: stringLength,
          stiffness: 1,
          damping: 0,
          render: {
            strokeStyle: "#64748b",
            lineWidth: 2,
          },
        });

        constraints.push(constraint);
      }

      return { bodies, constraints };
    },
  },

  // 3. Dominos - row of rectangles
  {
    id: "dominos",
    name: "Dominos",
    shortName: "Domino",
    description: "Row of dominos ready to topple",
    setup: (_engine, width, height) => {
      const bodies: Matter.Body[] = [];
      const constraints: Matter.Constraint[] = [];

      // Add ground and walls
      bodies.push(...createWalls(width, height));
      bodies.push(createStaticGround(width, height));

      // Domino configuration
      const dominoCount = 15;
      const dominoWidth = 15;
      const dominoHeight = 80;
      const spacing = 45; // Distance between dominos
      const startX = width * 0.15;
      const groundY = height - 25; // Account for ground thickness

      // Create dominos
      for (let i = 0; i < dominoCount; i++) {
        const x = startX + i * spacing;
        const y = groundY - dominoHeight / 2;

        // Slight lean on the first domino to trigger the chain
        const angle = i === 0 ? 0.15 : 0;

        const domino = createRectangle(x, y, dominoWidth, dominoHeight, {
          friction: 0.8,
          frictionAir: 0.01,
          restitution: 0.1,
          density: 0.002,
          angle,
          label: `domino-${i}`,
        });

        bodies.push(domino);
      }

      // Add a ball to knock over the first domino
      const triggerBall = createCircle(startX - 100, groundY - 40, 20, {
        friction: 0.5,
        restitution: 0.3,
        density: 0.005,
        label: "trigger-ball",
      });
      // Give initial velocity toward the dominos
      Matter.Body.setVelocity(triggerBall, { x: 8, y: 0 });
      bodies.push(triggerBall);

      return { bodies, constraints };
    },
  },

  // 4. Stack Tower - pyramid of boxes
  {
    id: "tower",
    name: "Stack Tower",
    shortName: "Tower",
    description: "Pyramid of boxes to knock down",
    setup: (_engine, width, height) => {
      const bodies: Matter.Body[] = [];
      const constraints: Matter.Constraint[] = [];

      // Add ground and walls
      bodies.push(...createWalls(width, height));
      bodies.push(createStaticGround(width, height));

      // Tower configuration
      const boxSize = 50;
      const gap = 2; // Small gap between boxes
      const layers = [5, 4, 3, 2, 1]; // Pyramid pattern
      const groundY = height - 25;
      const centerX = width / 2;

      // Build pyramid from bottom up
      let currentY = groundY - boxSize / 2;

      for (let layer = 0; layer < layers.length; layer++) {
        const boxCount = layers[layer];
        const layerWidth = boxCount * (boxSize + gap) - gap;
        const startX = centerX - layerWidth / 2 + boxSize / 2;

        for (let i = 0; i < boxCount; i++) {
          const x = startX + i * (boxSize + gap);

          const box = createRectangle(x, currentY, boxSize, boxSize, {
            friction: 0.8,
            frictionAir: 0.01,
            restitution: 0.1,
            density: 0.002,
            label: `tower-box-${layer}-${i}`,
          });

          bodies.push(box);
        }

        currentY -= boxSize + gap;
      }

      // Add a projectile ball on the left side
      const projectile = createCircle(width * 0.1, height * 0.5, 30, {
        friction: 0.3,
        restitution: 0.5,
        density: 0.008,
        label: "projectile",
      });
      bodies.push(projectile);

      return { bodies, constraints };
    },
  },

  // 5. Ragdoll - humanoid figure with constraints
  {
    id: "ragdoll",
    name: "Ragdoll",
    shortName: "Doll",
    description: "Humanoid figure you can drag around",
    setup: (_engine, width, height) => {
      const bodies: Matter.Body[] = [];
      const constraints: Matter.Constraint[] = [];

      // Add ground and walls
      bodies.push(...createWalls(width, height));
      bodies.push(createStaticGround(width, height));

      // Ragdoll configuration
      const centerX = width / 2;
      const startY = height * 0.35;
      const scale = 1.0;

      // Body part dimensions (scaled)
      const headRadius = 25 * scale;
      const torsoWidth = 40 * scale;
      const torsoHeight = 70 * scale;
      const upperArmWidth = 15 * scale;
      const upperArmHeight = 40 * scale;
      const lowerArmWidth = 12 * scale;
      const lowerArmHeight = 35 * scale;
      const upperLegWidth = 18 * scale;
      const upperLegHeight = 45 * scale;
      const lowerLegWidth = 14 * scale;
      const lowerLegHeight = 40 * scale;

      // Common body options
      const bodyOptions = {
        friction: 0.5,
        frictionAir: 0.02,
        restitution: 0.2,
        density: 0.002,
      };

      // Create head
      const head = createCircle(centerX, startY - torsoHeight / 2 - headRadius, headRadius, {
        ...bodyOptions,
        label: "ragdoll-head",
      });
      bodies.push(head);

      // Create torso
      const torso = createRectangle(centerX, startY, torsoWidth, torsoHeight, {
        ...bodyOptions,
        label: "ragdoll-torso",
      });
      bodies.push(torso);

      // Connect head to torso (neck)
      constraints.push(
        Matter.Constraint.create({
          bodyA: head,
          pointA: { x: 0, y: headRadius * 0.8 },
          bodyB: torso,
          pointB: { x: 0, y: -torsoHeight / 2 },
          stiffness: 0.6,
          damping: 0.3,
          length: 5,
          render: { strokeStyle: ACCENT_COLORS.teal, lineWidth: 2 },
        })
      );

      // Create arms
      const armOffsetY = -torsoHeight / 2 + 15 * scale;

      // Left upper arm
      const leftUpperArm = createRectangle(
        centerX - torsoWidth / 2 - upperArmHeight / 2,
        startY + armOffsetY,
        upperArmHeight,
        upperArmWidth,
        { ...bodyOptions, label: "ragdoll-left-upper-arm" }
      );
      bodies.push(leftUpperArm);

      // Left lower arm
      const leftLowerArm = createRectangle(
        centerX - torsoWidth / 2 - upperArmHeight - lowerArmHeight / 2,
        startY + armOffsetY,
        lowerArmHeight,
        lowerArmWidth,
        { ...bodyOptions, label: "ragdoll-left-lower-arm" }
      );
      bodies.push(leftLowerArm);

      // Right upper arm
      const rightUpperArm = createRectangle(
        centerX + torsoWidth / 2 + upperArmHeight / 2,
        startY + armOffsetY,
        upperArmHeight,
        upperArmWidth,
        { ...bodyOptions, label: "ragdoll-right-upper-arm" }
      );
      bodies.push(rightUpperArm);

      // Right lower arm
      const rightLowerArm = createRectangle(
        centerX + torsoWidth / 2 + upperArmHeight + lowerArmHeight / 2,
        startY + armOffsetY,
        lowerArmHeight,
        lowerArmWidth,
        { ...bodyOptions, label: "ragdoll-right-lower-arm" }
      );
      bodies.push(rightLowerArm);

      // Arm constraints - shoulders
      constraints.push(
        Matter.Constraint.create({
          bodyA: torso,
          pointA: { x: -torsoWidth / 2, y: armOffsetY },
          bodyB: leftUpperArm,
          pointB: { x: upperArmHeight / 2, y: 0 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.pink, lineWidth: 2 },
        })
      );
      constraints.push(
        Matter.Constraint.create({
          bodyA: torso,
          pointA: { x: torsoWidth / 2, y: armOffsetY },
          bodyB: rightUpperArm,
          pointB: { x: -upperArmHeight / 2, y: 0 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.pink, lineWidth: 2 },
        })
      );

      // Arm constraints - elbows
      constraints.push(
        Matter.Constraint.create({
          bodyA: leftUpperArm,
          pointA: { x: -upperArmHeight / 2, y: 0 },
          bodyB: leftLowerArm,
          pointB: { x: lowerArmHeight / 2, y: 0 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.blue, lineWidth: 2 },
        })
      );
      constraints.push(
        Matter.Constraint.create({
          bodyA: rightUpperArm,
          pointA: { x: upperArmHeight / 2, y: 0 },
          bodyB: rightLowerArm,
          pointB: { x: -lowerArmHeight / 2, y: 0 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.blue, lineWidth: 2 },
        })
      );

      // Create legs
      const legOffsetX = torsoWidth / 4;

      // Left upper leg
      const leftUpperLeg = createRectangle(
        centerX - legOffsetX,
        startY + torsoHeight / 2 + upperLegHeight / 2,
        upperLegWidth,
        upperLegHeight,
        { ...bodyOptions, label: "ragdoll-left-upper-leg" }
      );
      bodies.push(leftUpperLeg);

      // Left lower leg
      const leftLowerLeg = createRectangle(
        centerX - legOffsetX,
        startY + torsoHeight / 2 + upperLegHeight + lowerLegHeight / 2,
        lowerLegWidth,
        lowerLegHeight,
        { ...bodyOptions, label: "ragdoll-left-lower-leg" }
      );
      bodies.push(leftLowerLeg);

      // Right upper leg
      const rightUpperLeg = createRectangle(
        centerX + legOffsetX,
        startY + torsoHeight / 2 + upperLegHeight / 2,
        upperLegWidth,
        upperLegHeight,
        { ...bodyOptions, label: "ragdoll-right-upper-leg" }
      );
      bodies.push(rightUpperLeg);

      // Right lower leg
      const rightLowerLeg = createRectangle(
        centerX + legOffsetX,
        startY + torsoHeight / 2 + upperLegHeight + lowerLegHeight / 2,
        lowerLegWidth,
        lowerLegHeight,
        { ...bodyOptions, label: "ragdoll-right-lower-leg" }
      );
      bodies.push(rightLowerLeg);

      // Leg constraints - hips
      constraints.push(
        Matter.Constraint.create({
          bodyA: torso,
          pointA: { x: -legOffsetX, y: torsoHeight / 2 },
          bodyB: leftUpperLeg,
          pointB: { x: 0, y: -upperLegHeight / 2 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.pink, lineWidth: 2 },
        })
      );
      constraints.push(
        Matter.Constraint.create({
          bodyA: torso,
          pointA: { x: legOffsetX, y: torsoHeight / 2 },
          bodyB: rightUpperLeg,
          pointB: { x: 0, y: -upperLegHeight / 2 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.pink, lineWidth: 2 },
        })
      );

      // Leg constraints - knees
      constraints.push(
        Matter.Constraint.create({
          bodyA: leftUpperLeg,
          pointA: { x: 0, y: upperLegHeight / 2 },
          bodyB: leftLowerLeg,
          pointB: { x: 0, y: -lowerLegHeight / 2 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.blue, lineWidth: 2 },
        })
      );
      constraints.push(
        Matter.Constraint.create({
          bodyA: rightUpperLeg,
          pointA: { x: 0, y: upperLegHeight / 2 },
          bodyB: rightLowerLeg,
          pointB: { x: 0, y: -lowerLegHeight / 2 },
          stiffness: 0.6,
          damping: 0.3,
          length: 2,
          render: { strokeStyle: ACCENT_COLORS.blue, lineWidth: 2 },
        })
      );

      return { bodies, constraints };
    },
  },
];

export function getPresetById(id: string): ScenePreset | undefined {
  return SCENE_PRESETS.find((preset) => preset.id === id);
}
