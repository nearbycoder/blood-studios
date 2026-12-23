# Blood Studios

For a film request, start with [the agent guide](docs/agents.md). Use the local Blood Studios MCP tools when available. `studio_catalog` returns live models, controls, poses and schemas. Use `studio_read` before changing an existing project and pass its revision to edits. For a headless fallback run `npm run studio -- help`. The two portable sample projects and a complete client example are in [examples](examples).

A useful film handoff includes the exact MP4 path and the editable project. Inspect the script and representative frames, check export warnings and distinguish measured rendering time from installation or revision time. Keep local project data, exported media, model files and credentials out of source control.

## Source layout

- `engine/` contains the Blood motion kernel. Follow its local instructions. After kernel changes rebuild `public/engine.wasm` with `npm run engine`.
- `src/core/` defines the portable project model, edit operations, validation, timeline, rig adapter and sample films. Regenerate sample documents with `npm run examples` and rendered thumbnails with `npm run library` when their inputs change.
- `src/graphics/` is shared by the browser and the native EGL stage. `src/editor/` implements the two workspaces. `server/` owns the director, speech, rendering, file storage and agent interface.
- `npm test` and `npm run build` cover the core and type checks. Use `npm run test:agents` for headless MCP. After building, run `npm run test:ui` and `npm run test:live` for browser and agent workflows. These suites isolate their data and video outputs in temporary directories.
