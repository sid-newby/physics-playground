# Physics Playground
![sidnewby.com](sidnewby.com.png)

An interactive Matter.js physics simulation experiment built with Next.js.

![Physics Playground](screenshot.png)

## Features

- **Interactive Physics Simulation** — Real-time 2D rigid body physics powered by Matter.js
- **Multiple Scene Presets** — Sandbox, Newton's Cradle, Dominos, Stack Tower, and Ragdoll
- **Dynamic Object Spawning** — Click and drag to throw circles, rectangles, and polygons
- **Object Manipulation** — Drag existing bodies to move them around the scene
- **Physics Controls** — Adjust gravity, friction, bounce, and time scale in real-time
- **Visual Effects** — Motion trails, spawn animations, and velocity-based glow effects
- **Debug Mode** — Visualize velocity vectors, collision bounds, and FPS metrics
- **Keyboard Shortcuts** — Fast access to scenes, spawn modes, and controls
- **Responsive Design** — Optimized for desktop and mobile devices

## Tech Stack

- [Next.js 16](https://nextjs.org/) — React framework with App Router
- [React 19](https://react.dev/) — UI library
- [Matter.js](https://brm.io/matter-js/) — 2D physics engine
- [Tailwind CSS v4](https://tailwindcss.com/) — Styling
- [TypeScript](https://www.typescriptlang.org/) — Type safety

## Getting Started

```bash
# Install dependencies
npm install
# or
bun install

# Run development server
npm run dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) to view the experiment.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| **Space** | Pause/Resume simulation |
| **R** | Reset current scene |
| **C** | Clear all dynamic bodies |
| **D** | Toggle debug mode |
| **T** | Toggle motion trails |
| **1-5** | Load scene presets |
| **Q/W/E** | Switch spawn shape (Circle/Rectangle/Polygon) |
| **[ / ]** | Decrease/Increase time scale |

## Scene Presets

1. **Sandbox** — Empty playground for free experimentation
2. **Newton's Cradle** — Classic momentum transfer demonstration
3. **Dominos** — Chain reaction with falling dominos
4. **Stack Tower** — Pyramid of boxes to knock down
5. **Ragdoll** — Articulated humanoid figure with constraints

## How to Use

1. **Spawn Objects** — Click and drag in empty space to throw objects
2. **Move Objects** — Click and drag existing bodies to reposition them
3. **Switch Shapes** — Press Q, W, or E to change spawn mode
4. **Load Scenes** — Press 1-5 to load different physics scenarios
5. **Adjust Physics** — Use the controls panel to modify gravity, friction, and bounce
6. **Debug View** — Press D to see velocity vectors and performance metrics

## License

MIT
