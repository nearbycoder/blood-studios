# Third-party software and model terms

[The MIT license](LICENSE) covers Blood Studios source code and the original example artwork and storyboards. Components installed separately retain their own licenses. The repository includes the compiled WebAssembly for the project's Blood source, original rendered catalog thumbnails, and screenshots. It does not redistribute pretrained model weights, generated voices, the Blood compiler, Blender, llama.cpp or FFmpeg binaries.

## Optional local models

- [NeuTTS Mini 1](https://huggingface.co/neuphonic/neutts-mini-1) is a gated download from Neuphonic. The [pinned model license](https://huggingface.co/neuphonic/neutts-mini-1/blob/0d00c58515ae2063ef41a9781a64005a0bab6ed0/LICENSE) is the NeuTTS Open License v1.1. After setup it is available at `.models/neutts/LICENSE`. Section 5 covers commercial use of the work, derivatives and outputs. It defines a US$1 million annual revenue threshold. Review the exact terms for your use, including monetized videos. The [neutts 2.0.0 Python distribution](https://pypi.org/project/neutts/2.0.0/) includes separate runtime notices and a v1.0 license. Check both. No credentials are needed for the editor or the other models.
- [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) is an Apache-2.0 speech model. The alternative speech path uses [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx), its ONNX release assets and its dependencies. Check the notices of its phonemizer and your eSpeak NG distribution when packaging them.
- [Qwen3 4B Instruct 2507 GGUF](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF) uses Apache-2.0 model terms. [llama.cpp](https://github.com/ggml-org/llama.cpp) is MIT licensed. The Linux setup script fetches a release with Vulkan support when a local binary is unavailable.
- See [setup](scripts/setup.sh), [model download pins](scripts/models.py) and [Python dependencies](requirements.txt) for the exact installed artifacts.

## Application and export tools

The [npm lockfile](package-lock.json) records resolved packages and their licenses. React, Three.js, Zod, Express, Koffi, @napi-rs/canvas, tsx and the Model Context Protocol SDK are MIT licensed. Lucide React is ISC licensed. Inter and IBM Plex Mono are packaged through Fontsource under SIL Open Font License 1.1. Font and icon license files ship with their respective npm packages.

The compiler is available from [Blood](https://blood-lang.org/). The native renderer loads the host EGL and OpenGL ES libraries. External video tools use the host [FFmpeg](https://ffmpeg.org/legal.html) build and installed encoders. The optional rig import check uses the user's installation of [Blender](https://www.blender.org/about/license/).

If you distribute a built application or bundle extra components, keep the applicable copyright notices and comply with each included component's license.
