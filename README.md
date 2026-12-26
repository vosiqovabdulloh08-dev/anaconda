# Anaconda (Анаконда)

A living 3D snake in the browser. Scroll, and the green anaconda turns to gold, wraps around a man's wrist, slips off and curls into a bracelet. No video: every frame is drawn live.

**Created by Abdulloh** ([@vosiqovabdulloh08-dev](https://github.com/vosiqovabdulloh08-dev))

**[Open the site](https://vosiqovabdulloh08-dev.github.io/anaconda/)**

![The snake turns to gold and becomes a bracelet](docs/preview.gif)

This is a study project, not a shop. The jewellery and the prices on the site are made up, and nothing is for sale. The text on the site is in Russian.

## What you can do

- Move the mouse: the snake follows you with its head and flicks its tongue
- Scroll: one continuous camera move, with no cuts
- Open the workshop: choose a bracelet, ring or spiral, the metal and the eye colour, and watch the made-up price change
- Turn the figure, show its 3D mesh and save a picture
- Read about three giant snakes: the green anaconda, the reticulated python and the king cobra

| The hand | The workshop |
|---|---|
| ![Hand with the snake bracelet](docs/hand.jpg) | ![Workshop with the mesh turned on](docs/workshop.jpg) |

## How it works

| Part | Idea | File |
|---|---|---|
| Shape | The head and body are a formula, there is no ready snake model | `src/shape.js` |
| Scales | A script lays out smooth overlapping scales and saves their relief as images | `tools/bake.mjs` |
| Movement | A pose is stored as the bend at 360 points of the spine, so the snake uncoils and never stretches | `src/snake.js` |
| Pattern | Black blotches on the back and yellow-centred spots on the sides are computed in a shader, there is no skin photo | `src/snake.js` |
| Gold | A shader moves the border from tail to head and turns scales into metal | `src/snake.js` |
| Hand | A MakeHuman male hand with knuckles, tendons, veins and skin folds added by a Blender script | `tools/hand.py` |
| Arm hair and sleeves | Built from code when the page opens | `src/scene.js` |
| Camera | One smooth curve through all the shots | `src/scene.js` |

Built with [three.js](https://threejs.org), [GSAP](https://gsap.com), [Lenis](https://lenis.darkroom.engineering), [React](https://react.dev) and [Vite](https://vite.dev).

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5188. `npm test` checks the poses, colours, prices and files. `npm run build` makes the finished site in `dist`.

The site needs a graphics card with WebGL 2. It lowers its own resolution on slow computers.

## Credits

The list of authors and licences is in [CREDITS.md](CREDITS.md). Made with the help of Claude Code.
