"""Local speech worker. One process per batch, one model load per process."""
from contextlib import redirect_stdout
import json
import os
from pathlib import Path
import sys
import time
import wave
import numpy as np

BASE = Path(__file__).resolve().parents[1]
MODELS = BASE / ".models"

class NeuTTS:
    def __init__(self):
        from neutts import NeuTTSMini
        with redirect_stdout(sys.stderr):
            self.model = NeuTTSMini(backbone_repo=str(MODELS / "neutts"), neural_engine="off",
                                    seed=42, telemetry=False,
                                    n_threads=int(os.getenv("VOICE_THREADS", 4)))
    def generate(self, req):
        clip, words = self.model.infer_with_words(req["text"], speaker=req["voice"],
                                                 language=req.get("language", "en"))
        return clip, self.model.sample_rate, [[w.text, float(w.start), float(w.end)] for w in words]

    def finish(self):
        self.model = None

class Kokoro:
    def __init__(self):
        import onnxruntime as rt
        from kokoro_onnx import Kokoro as Model
        cfg = rt.SessionOptions()
        cfg.log_severity_level = 3
        cfg.intra_op_num_threads = int(os.getenv("VOICE_THREADS", 4))
        cfg.inter_op_num_threads = 1
        session = rt.InferenceSession(str(MODELS / "kokoro/kokoro-v1.0.fp16.onnx"), cfg,
                                      providers=["CPUExecutionProvider"])
        self.model = Model.from_session(session, str(MODELS / "kokoro/voices-v1.0.bin"))

    def generate(self, req):
        voice = req.get("voice", "af_heart")
        samples, sr = self.model.create(req["text"], voice=voice,
                                 speed=1, lang="en-gb" if voice.startswith("b") else "en-us")
        return samples, sr, []
    def finish(self):
        pass

def run():
    start = time.monotonic()
    engine = {"neutts": NeuTTS, "kokoro": Kokoro}[sys.argv[1]]()
    print(json.dumps({"loaded": time.monotonic() - start}), flush=True)
    try:
        for line in sys.stdin:
            req = json.loads(line)
            start = time.monotonic()
            samples, rate, words = engine.generate(req)
            if not len(samples) or not np.isfinite(samples).all() or np.max(np.abs(samples)) < 1e-4:
                raise ValueError("Model returned invalid or silent audio")
            with wave.open(req["file"], "wb") as f:
                f.setparams((1, 2, rate, 0, "NONE", ""))
                f.writeframes(np.rint(np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
            print(json.dumps({"words": words, "duration": len(samples) / rate, "time": time.monotonic() - start}), flush=True)
    finally:
        engine.finish()

if __name__ == "__main__":
    run()
