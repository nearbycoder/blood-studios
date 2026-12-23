# Direct Blood Studios from an agent

Blood Studios exposes 16 MCP tools over standard input and output. An agent can work in a saved project without a browser, or act in a specific open editor. The renderer, voice models, revisions and videos stay on the machine hosting the server.

## Connect once

Install the app with `npm ci` and run `npm run doctor` at its root. Choose **Agents** in the editor and copy the generated configuration. Alternatively, put this entry in your client's MCP configuration, replacing the path with the absolute path to the checkout.

```json
{
  "mcpServers": {
    "blood-studios": {
      "command": "node",
      "args": ["/absolute/path/to/blood-studios/scripts/mcp.mjs"]
    }
  }
}
```

Use an absolute Node executable if the agent's PATH differs from your shell. The launcher sets the working directory itself. Avoid package manager wrappers that write status text to stdout. A client can launch the server from any directory, without running `npm start`. The editor and the agent must use the same checkout and data directory to work together.

Test the integration by asking your agent to “Use Blood Studios to list the available voice engines, create a copy of Night Mail and show the frame at 14.2 seconds.” For a runnable client with no language model, try `node examples/make-short.mjs`. Pass `--open` to load the result in an open editor. See [client code](../examples/make-short.mjs) and [its storyboard](../examples/agent-storyboard.json).

## Three ways to begin

**Let the local writer direct.** An instruction such as “Make a 90-second vertical clay film about a robot and a sunflower. Keep the script upbeat, use Amelia and show me the opening, middle and end before rendering” can start with this `studio_generate` call.

```json
{
  "prompt": "A robot grows a sunflower on the Moon. Give the ending a surprise.",
  "format": "Story",
  "seconds": 90,
  "medium": "Mixed",
  "look": "Clay",
  "ratio": "9:16",
  "engine": "neutts",
  "voice": "amelia",
  "wait": false
}
```

Read `studio_job` with the returned `job` UUID until the status changes from `running` to `complete`, `failed` or `cancelled`. On success `result.project.id` identifies the editable project. To go straight to a movie, include `"exportVideo":true` and `"options":{"size":1080}`. A generated script is a draft. Check facts, subject identity, camera framing, pronunciation and continuity before publishing.

**Supply the script or design the shots yourself.** Use `format: "Script"` in `studio_generate` to preserve spoken wording. For precision use `studio_storyboard` with the file contents of [agent-storyboard.json](../examples/agent-storyboard.json) under the `blueprint` field. You can provide named actors, linked parts, imported PNG artwork, absolute vector paths, motion keys, speaking roles, scene visibility and camera moves. The blueprint compiles without a writer. Use `studio_catalog` with `{"schema":"blueprint"}` for the exact fields.

**Continue an existing film.** Use `studio_projects` and `studio_read`, or start with `studio_create` and `{"template":"orchard"}`. Blank templates are `2D` and `3D`. Import a portable file by sending the parsed JSON in `project`. `studio_copy` creates a new ID from an old revision or the current state. The original stays available.

## Make a precise change

1. Call `studio_read` with the ID. Omit `path` to read a summary, pass an empty string for the whole document, or use a JSON pointer for a field. Keep the returned revision.
2. Call `studio_rig` with the ID, `"actor":"silas"` and a time. Read the named joints and material slots before editing.
3. Send changes as one `studio_edit` transaction. Replace the placeholders with your actual project ID and revision. The following example targets the orchard sample.

```json
{
  "id": "<project id>",
  "revision": "<revision from studio_read>",
  "operations": [
    {"op":"finish","id":"silas","slot":"Waistcoat","color":"#27689e","texture":"Woven"},
    {"op":"key","target":"silas/Head","time":0,"pose":[0,0.966,0.024,0,-8,-4,1,1,1]},
    {"op":"key","target":"silas/Head","time":1.25,"pose":[0,0.966,0.024,0,-20,-4,1,1,1],"ease":"Smooth"},
    {"op":"set","path":"/shots/0/text","value":"Have you heard the story about the cherry tree?"},
    {"op":"set","path":"/captions/accent","value":"#ffbe50"}
  ]
}
```

The project accepts named operations and generic `set`, `merge`, `insert` and `remove` operations. Writes validate the whole project. A stale revision fails without replacing someone else's work. Read again and reapply the intended change to the current revision. Use the resulting revision to pin renders and branches. Shared project files keep immutable revisions. `studio_live` works on the active browser document. Use a snapshot to preserve a specific live edit.

- Tool arguments like `scene: 1` refer to the first scene. JSON arrays start at zero. `/shots/0/text` is the first line. An ID selector such as `/actors/@flap/art/paths/0/fill` survives reordering. Escape a slash in an ID as `~1` in a JSON pointer, for example `/tracks/silas~1Head/0`.
- Times are seconds from the start. Poses contain local [x, y, z, rotation X, rotation Y, rotation Z, scale X, scale Y, scale Z]. Units are meters and degrees. Y points up and positive Z faces the camera. Bone keys replace the local pose. Copy the joint's `keyed` array from `studio_rig` and change just the channels you need to preserve its attachment point. Attach a prop to a joint ID such as `silas/Head`.
- Cameras contain [focus X, focus Y, focus Z, yaw, pitch, distance, vertical field of view, roll]. Shot endpoints control framing over time.
- For 2D, send `kind: "art"` with `art.tool: "Vector"`, a width, height, fallback color, pivot, viewBox and paths. Commands support absolute M, L, Q, C and Z. Each path can specify a fill, gradient end, stroke and line width. Art can be parented, animated and hidden per shot. A 2D shot uses orthographic projection. A 3D shot can include the same art layers.
- Use `studio_preview` with `time` or `scene` for a real PNG. Include `sound:true` for timed captions and lip motion. Look at the actual image before approving a composition.

## Work in the editor

With the app running, pass `id: "live"` to tools that read or edit a project. If several windows are open, pass the editor ID from `studio_projects`. Call `studio_live` with `{"action":"open","projectId":"<id>"}` to open a saved project, then read the live revision. To select the head in the orchard example, send the following to `studio_live`.

```json
{
  "action": "controls",
  "controls": {
    "mode": "Advanced",
    "pane": "Rig",
    "selected": "silas/Head",
    "time": 14.2,
    "showRig": true,
    "grid": true,
    "autoKey": true
  }
}
```

Use `action: "state"` to inspect the editor, `frame` to see its current stage, and `undo`, `redo`, `save` or `snapshot` as needed. A save writes to the browser's local project store. A snapshot makes a separate shared project. The `controls` schema includes playback, snapping, camera recording, drawing, materials, overlays, quality and output settings. Browser and operating system dialogs, such as choosing a local file in a picker, remain user interfaces. Agents send project data and get output paths directly.

### Hand the film back to the viewer

To show the latest video and its **Download MP4** button without replacing the user's current project, call `studio_live` with `{"action":"watch"}`. For an earlier video, use `studio_exports` to look up `exportName` and pass `{"action":"watch","exportName":"<value>"}`. The job result also contains this field. The response includes the local watch and download paths. To close a dialog, set `modal` to `null` in the controls.

To prepare a new prompt for review without running it, pass the following to `studio_live`. The partial brief keeps all unspecified settings. You can use `prompting: "Edit scene"` and `revisionPrompt` to prepare a scene edit.

```json
{
  "action": "controls",
  "controls": {
    "modal": null,
    "mode": "Storyboard",
    "prompting": "New short",
    "brief": {
      "prompt": "A tiny robot and a golden butterfly meet in a meadow at sunset.",
      "medium": "2D",
      "look": "Pastel",
      "seconds": 25
    }
  }
}
```

## Tool reference

| Tool | Purpose |
| --- | --- |
| `studio_catalog` | Discover models, voices, assets, materials and supported options. Pass a schema name for `project`, `brief`, `blueprint`, `operations` or `controls`. |
| `studio_projects` | List shared projects and live editors. |
| `studio_create` | Create a project from a template or import complete project data. |
| `studio_generate` | Turn a prompt or exact narration into an editable short, optionally rendering video. |
| `studio_storyboard` | Compile explicit actors, shots, artwork, voice choices and keys. |
| `studio_read` | Inspect a saved revision or live project. |
| `studio_edit` | Commit a validated batch using the current revision. |
| `studio_rig` | Discover bones, transforms, material slots and attachments at a time. |
| `studio_asset` | Design and add an actor from the catalog or a description. |
| `studio_revise` | Change a scene with natural language. |
| `studio_preview` | Render a camera frame to PNG. |
| `studio_export` | Return an MP4 package, animated GLB, audio with timings, or portable JSON. |
| `studio_job` | Inspect progress or request cancellation with `cancel:true`. |
| `studio_live` | Operate a local editor and capture its stage. |
| `studio_copy` | Branch the current or historical project. |
| `studio_exports` | Find prior outputs, file paths and player links. Optionally filter by `projectId` and set a `limit` of 1–200. |

For long operations, prefer `wait:false`. Use the absolute file paths in `result.files` to give the user the finished video. With a server running, prepend its local origin to the returned `watch` and `download` paths. JSON export returns a direct `path`. Audio export returns `result.audio.wav` and `result.audio.timings`. Sending a film to a service or publishing it is a separate action.

## Local access

Give this integration only to agents that you trust with your projects, artwork and exports. The stdio server runs as the current user. The live bridge connects on loopback and uses a local, owner-readable key. Set `BLOOD_LIVE=0` on the app process to disable live control. Keep `.studio/` and `exports/` private unless you intend to share their contents.

For integrations that already use HTTP, see [the loopback routes](../server/index.ts), [job schemas](../src/core/validate.ts) and [download routes](../server/history.ts). HTTP jobs and MCP jobs have separate IDs and lifetimes. The CLI and [MCP tests](../tests/agents.ts) give executable examples.
