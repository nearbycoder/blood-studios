# Prompt-to-video benchmarks

Six local runs on December 23, 2026 finished below the **180-second target**. Each began with a text prompt and produced a complete vertical MP4 with speech, a score, captions and an editable project. [Raw reports and actual prompts](benchmarks.json) include the model choices, scene counts, dimensions and hardware.

| Film | Run 1 | Run 2 | Run 3 | Median | Frames in each MP4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 90 s, 3D | 37.01 s | 38.87 s | 37.01 s | **37.01 s** | 2,160 |
| 120 s, mixed | 49.87 s | 52.58 s | 49.80 s | **49.87 s** | 2,880 |

The first prompt asks for a fox helping a rabbit with a lantern. The second follows a robot and a honeybee growing a sunflower on the Moon. Both use Story mode, the Storybook look, a fixed seed of 41 and 1080 × 1920 at 24 fps. Each run regenerates the narration and renders every frame. FFprobe checks the H.264 stream, dimensions, frame count and full-duration AAC audio.

| Median stage time | 90 s | 120 s |
| --- | ---: | ---: |
| Writing, casting, planning and rigging | 23.38 s | 34.55 s |
| Recording, aligning and mixing audio | 3.29 s | 3.72 s |
| Rendering, encoding, verification and output | 10.37 s | 11.60 s |

Stages have independent medians and can add up to a slightly different number from the median wall time. Most time went into local writing. An agent-supplied storyboard skips that work. For revisions, speech caches let a material or camera change reuse existing takes.

## Reproduce

Install the [local writer and NeuTTS](../README.md#enable-local-writing-and-narration), then run the following from the repository root.

```sh
npm run doctor
npm run bench -- --engine neutts --runs 3 --out timings.json
```

The benchmark measures elapsed wall time inside the CLI around the full production job, including model processing, render and output. The CLI records each completed trial immediately. The benchmark bypasses the speech caches by default. Model downloads, project installation, CLI startup, manual review and uploading are outside this timer. Filesystem and driver caches may be warm. These measurements are specific to this machine and the two prompts. Timing does not evaluate factual accuracy or artistic quality.

- AMD Ryzen 9 8945HS, 16 logical threads, Radeon 780M integrated graphics, Linux x86-64, Node.js 26.10.0.
- Qwen3 4B Instruct 2507 Q4_K_M, llama.cpp b13639 with Vulkan, NeuTTS Mini 1 Q8 on CPU. All six runs used Amelia with zero speech cache hits.
- Native EGL stage, Mesa radeonsi, FFmpeg 9.0.2, VAAPI H.264 and AAC. The machine uses the same Blood module as the editor.

For an encoder comparison, use `--encoder x264`. Set `BLOOD_GPU_LAYERS=0` to run the writer on CPU. Use `--seconds 90 --prompt "Your subject"` to time a different brief. Lower resolution or frame rate reduces video work. New geometry, voice choices, slow storage, CPU rendering, and longer or more complex prompts may increase elapsed time.
