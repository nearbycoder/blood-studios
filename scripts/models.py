"""Fetch locally run models. We never publish the weights or embed them in the app."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys

BASE = Path(__file__).resolve().parents[1]
OUT = BASE / ".models"

def fetch(url, dest, digest):
    path = OUT / dest
    path.parent.mkdir(exist_ok=True, parents=True)
    part = path.with_suffix(path.suffix + ".part")
    def verify(p):
        h = sha256()
        with p.open("rb") as f:
            for chunk in iter(lambda: f.read(2**20), b""):
                h.update(chunk)
        return h.hexdigest() == digest
    if path.exists() and verify(path):
        print(f"Checked {dest}")
        return
    print(f"Downloading {dest}", flush=True)
    subprocess.run(["curl", "-fLsS", "--retry", "3", "--proto", "=https",
                    "--proto-redir", "=https", "-C", "-", "-o", str(part), url], check=True)
    if not verify(part):
        part.unlink()
        raise ValueError(f"Checksum failed for {url}")
    part.replace(path)

if __name__ == "__main__":
    for model in sys.argv[1:] or ["writer", "kokoro"]:
        if model in ("neutts", "japanese"):
            from huggingface_hub import snapshot_download
            names = ["config.json", "LICENSE", "THIRD_PARTY_NOTICES.md", "SHA256SUMS",
                     "neutts-backbone-q8_0.gguf", "neutts-decoder-q8_0.gguf"]
            if model == "japanese":
                names.append("japanese/*")
            snapshot_download(repo_id="neuphonic/neutts-mini-1", local_dir=OUT / "neutts",
                              revision="0d00c58515ae2063ef41a9781a64005a0bab6ed0", allow_patterns=names)
            for name, expected in zip(names[4:6], [
                "03385d49ed39ff33cb560cb996b4d687c2bd504d9f9cc4bc1e829ee6deb7c119",
                "3d08dd4dc9ba827b15aa14dc6e3f84bf5fee78d72f4e70ceb204090025bdc72d"
            ]):
                if sha256((OUT / "neutts" / name).read_bytes()).hexdigest() != expected:
                    raise ValueError(f"Checksum mismatch for {name}")
        elif model == "writer":
            fetch("https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf",
                  "qwen.gguf", "3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597")
        elif model == "kokoro":
            base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
            fetch(base + "kokoro-v1.0.fp16.onnx", "kokoro/kokoro-v1.0.fp16.onnx",
                  "f3a290d384fbb27966d462905c71a46cef9e5fd00516b40df32a0b4afe77ac96")
            fetch(base + "voices-v1.0.bin", "kokoro/voices-v1.0.bin",
                  "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d")
        else:
            raise SystemExit("Specify writer, kokoro, neutts or japanese")
