<img src="assets/icon.svg" width="56" height="56" alt="">

# Blood Studios

An open-source animation studio for making short films on your own machine. Start with a topic, an exact script or an agent-authored storyboard. The result is an editable cast, rig, shot list, soundtrack and timeline. Open it in the editor or render it straight to MP4.

[Install](#run-the-studio) · [Talk to an agent](docs/agents.md) · [Example projects](examples) · [Benchmarks](docs/performance.md) · [Model licenses](THIRD_PARTY.md)

![The Storyboard workspace with a colonial orchard keeper, scene cards and the AI Director](docs/storyboard.png)

## Run the studio

The supported host is **Linux x86-64**. Use Node.js 22.14+ with npm, FFmpeg and ffprobe, EGL and OpenGL ES 3 with Mesa, and a browser with WebGL 2. The renderer uses a local GPU or Mesa software rendering. FFmpeg needs AAC and either libx264 or VAAPI H.264. The prebuilt Blood WebAssembly kernel is included.

```sh
git clone https://github.com/nearbycoder/blood-studios.git
cd blood-studios
npm ci
npm run build
npm run doctor
npm start
```

Open [Blood Studios on localhost](http://127.0.0.1:5173). **The Apple Tree** opens on the first visit. Press Space to play, click a scene to change its narration, or select **Advanced** to pose a joint. Use **File → New project → Night Mail** for a layered 2D film. Use **Export MP4** to render. The completion dialog plays the movie and has a download button. **History** reopens previous exports.

The samples, timeline, agent storyboards, Script mode and video rendering work without downloaded models. With no voice installed, automatic speech mode keeps the captions, music and effects and reports that spoken narration was skipped.

### Enable local writing and narration

Install Python 3.10–3.13 with venv support, curl, a Vulkan loader and GPU drivers. Python 3.12 is tested. Set `PYTHON` to a specific Python executable if needed. The optional setup fetches roughly 2.6 GB of models plus the runtime and Python packages. It checks model digests against pinned versions.

```sh
npm run setup
npm run doctor
```

This installs Qwen3 4B Instruct 2507 via llama.cpp for writing, casting and shot planning, and Kokoro ONNX for English narration. To use **NeuTTS Mini 1**, request access to the [model repository](https://huggingface.co/neuphonic/neutts-mini-1), review its terms and sign into Hugging Face locally. Skip login if the machine already has approved access.

```sh
.tools/audio/bin/python -m pip install neutts==2.0.0
.tools/audio/bin/hf auth login
npm run setup -- --neutts
npm run doctor
```

The additional Q8 voice weights use about 75 MB. For Japanese, also run `.tools/audio/bin/python scripts/models.py japanese`. Restart the studio after setup. Automatic speech mode prefers NeuTTS when installed, then Kokoro. An explicit engine choice fails clearly if its model is missing. Voice selection can follow the topic, use one narrator throughout or change per scene.

The studio code is MIT licensed. The optional voices and models have their own terms, including commercial use conditions for NeuTTS outputs. Read the [third-party notes](THIRD_PARTY.md) before monetizing a film.

## Make a short

1. In **Storyboard**, write a brief such as “A tiny robot loses its shadow on the Moon. Give it a funny ending.” Choose 2D, 3D or mixed shots, aspect ratio and duration. Use **Script** to preserve supplied narration.
2. Select a scene card to check the camera, text and speaker. **Edit scene** accepts directions such as “Move closer, use warmer light, and make the robot wave.” Review generated facts and continuity before rendering.
3. Switch to **Advanced** to key poses, adjust material slots, draw layers, edit SVG paths, attach props, frame the camera, adjust light or mix audio. Use a pose key and a second key at a later time to animate a selection.
4. Render a 540p draft, then choose 1080 for the final. Each video gets a folder in `exports/` containing the H.264/AAC MP4, SRT captions, WAV mix, project JSON and timing report. The player and download URLs work while the local server runs. The files work independently.

![Advanced workspace with timeline, hierarchy, pose and rig controls](docs/advanced.png)

### Direct an agent

The **Agents** panel gives you a ready-to-copy MCP server configuration. An agent can create, inspect, revise, branch, preview and export projects with the app closed. With a window open, it can also operate the current editor, prepare a prompt for review and open a finished film with its download button. Try the [external client example](examples/make-short.mjs) with `node examples/make-short.mjs`. It builds a film from structured data and renders an MP4 without a writing model.

Read the [agent guide](docs/agents.md) for the 16 tools, example prompts, revision handling and the live editor bridge.

### Run without the UI

```sh
# Render the two bundled films
npm run studio -- render --sample orchard
npm run studio -- render --sample night-mail

# Draft a film from a prompt, inspect a still, then export it
npm run studio -- generate "A tiny robot learns to dance in the snow." --seconds 30 --out dance.blood.json
npm run studio -- still --input dance.blood.json --time 5 --out dance.png
npm run studio -- render --input dance.blood.json --size 1080
npm run studio -- glb --input dance.blood.json

# Go directly from a topic to a narrated vertical MP4
npm run studio -- produce "Why a sunflower turns toward the light" --format Explainer --medium Mixed --seconds 90 --engine neutts --ratio 9:16

# Use an exact script without requiring a writer
npm run studio -- produce "A bee landed on a flower. A second bee followed." --format Script --medium 2D --seconds 8
npm run studio -- help
```

`generate` and `produce` accept briefs from 5 to 180 seconds. Editable projects can run up to 10 minutes. Output ratios include 9:16, 16:9, 1:1 and 4:5. Frame rates include 12, 24, 25, 30 and 60 fps. Set `--encoder x264` to bypass hardware video encoding, or `--cold` to bypass speech caches.

## Inside the studio

- [Blood](https://blood-lang.org/) powers the animation kernel. [The source](engine) evaluates keyframe curves, parent transforms, procedural motion and mouth movement in WebAssembly for both preview and export.
- A React and TypeScript editor drives a shared [WebGL 2 / OpenGL ES renderer](src/graphics). The [native stage](server/egl.ts) renders offscreen and streams frames into FFmpeg. The browser stays free for editing during exports.
- The [director](server/director.ts) turns prose into scenes. Original procedural models, articulated parts, material slots and 2D drawings share one [project format](src/core/types.ts). An unfamiliar subject may be approximated with shapes or require hand editing. This is a stylized animation workflow. It does not offer Blender's sculpting, simulation or compositing toolset.
- Each 2D layer has a pivot and can have children, poses and keys. **Night Mail** uses 24 layers for the owl, envelope, town and sky. Edit the linework and gradients directly, or supply paths through the agent API.
- Export animated GLB to continue in Blender. The rig, geometry, material approximations, textured artwork and sampled animation transfer. Use the MP4 for the studio's final shading, shot-specific projection, captions and soundtrack.

![Night Mail, a 2D film built from layers with independent pivots](docs/night-mail.png)

[The Apple Tree](examples/the-apple-tree.blood.json) follows Silas Bell, a fictional orchard keeper, and distinguishes his damaged apple tree from the [Washington cherry tree legend documented by Mount Vernon](https://www.mountvernon.org/library/digitalhistory/digital-encyclopedia/article/cherry-tree-myth). [Night Mail](examples/night-mail.blood.json) follows an owl delivering the sunrise. Both projects are editable without network access.

### Choosing a set

The same rig can move between environments. Set a default under **Advanced → Scene → Art direction**, or switch on **Only this shot** for a single scene. The two camera projections share the same joint animation. In 2D, the foreground stays orthographic while distant scenery moves more slowly with the camera.

![The robot on all twelve sets in 2D, from the orchard to outer space](docs/sets.jpg)

## Development

```sh
npm run dev          # Vite and the loopback server
npm test             # Blood integration, animation, project operations and glTF validation
npm run build        # strict TypeScript and production client
npm run test:agents  # independent MCP client, editing, jobs and exports
npm run test:live    # same client with a running editor
npm run test:ui      # playback, editing, persistence, downloads and responsive layouts
npm run examples     # regenerate the portable sample project files
npm run library      # regenerate rendered asset and scene thumbnails
```

Build before browser tests. Install Chrome or Chromium and set `CHROME_PATH` if detection fails.

To rebuild the included WebAssembly kernel, install [Blood](https://blood-lang.org/) 0.0.28, the version pinned in [engine/package.blood](engine/package.blood). Run `blood check` and `blood test` in `engine/` after kernel changes, then run `npm run engine` from the repository root to regenerate `public/engine.wasm`.

The server binds to loopback. Keep it local. Set `PORT` to change the port, `BLOOD_EXPORT_DIR` for finished files, and `BLOOD_DATA_DIR` for shared projects, jobs and caches. The browser stores working copies in IndexedDB. Save a portable project before clearing site data. The default model, cache, tool and output directories are ignored by Git.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.md) · Created in [T3 Code](https://t3.codes) · [Buy me a coffee](https://buymeacoffee.com/nearbycoder)
