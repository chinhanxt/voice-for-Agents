import os
import sys
import io
import asyncio
import torch
import numpy as np
import soundfile as sf
import datetime
import time
import json
import shutil
from pathlib import Path
from fastapi import FastAPI, HTTPException, Response, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from huggingface_hub import snapshot_download
from pydub import AudioSegment

# Add workspace directory to sys.path so we can import local TTS module correctly
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from TTS.tts.configs.xtts_config import XttsConfig
from TTS.tts.models.xtts import Xtts

app = FastAPI(title="Coqui XTTS v2 Speech Synthesis API")

# Enable CORS so browser frontend can request directly
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for model, config, and device
model = None
config = None
device = None
speaker_wav_path = None

# Service configuration
CONFIG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "service_config.json")
SPEAKER_DIR = Path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "speaker_references"))
SPEAKER_DIR.mkdir(exist_ok=True)

# Global stats history
request_history = []

def load_config():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE) as f:
                return json.load(f)
        except Exception:
            pass
    return {
        "default_speaker": "default.wav",
        "default_speed": 1.0,
        "default_format": "mp3",
        "max_text_length": 1000,
        "max_concurrent": 5,
        "default_sample_rate": 24000,
        "cors_enabled": True,
        "allowed_origins": ["*"],
        "request_timeout": 120
    }

service_config = load_config()

def convert_to_wav(src_path: str, dest_path: str):
    """Convert any audio file format to 16kHz mono WAV for XTTS speaker embedding."""
    try:
        audio = AudioSegment.from_file(src_path)
        # Resample to 16000Hz, set to mono for robust compatibility
        audio = audio.set_frame_rate(16000).set_channels(1)
        audio.export(dest_path, format="wav")
        print(f"Successfully transcoded reference speaker {src_path} to {dest_path}")
        return True
    except Exception as e:
        print(f"Error transcoding reference speaker: {e}")
        return False

def load_model():
    global model, config, device, speaker_wav_path
    if model is not None:
        return
    
    # Optimize CPU usage to prevent freezing/hanging
    import torch
    torch.set_num_threads(4)
    
    print("Initializing Coqui XTTS v2 model load...")
    # Hugging Face snapshot download path (using cached directory)
    local_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "viXTTS")
    if os.path.exists(os.path.join(local_dir, "model.pth")) and os.path.exists(os.path.join(local_dir, "config.json")):
        print(f"Using local model checkpoint from: {local_dir}")
        model_dir = local_dir
    else:
        print("Local model not found. Downloading from Hugging Face...")
        model_dir = snapshot_download(
            repo_id="capleaf/viXTTS",
            allow_patterns=["*.safetensors", "*.json", "*.pth", "*.txt"]
        )
    print(f"Model directory snapshot located at: {model_dir}")
    
    config = XttsConfig()
    config.load_json(os.path.join(model_dir, "config.json"))
    
    model = Xtts.init_from_config(config)
    if os.path.exists(os.path.join(model_dir, "model.safetensors")):
        model.load_safetensors_checkpoint(config, checkpoint_dir=model_dir, eval=True)
    else:
        model.load_checkpoint(config, checkpoint_dir=model_dir, eval=True)
    
    # Check if GPU is available
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Moving XTTS model to device: {device}")
    model.to(device)
    print("XTTS model loaded successfully!")

    # Set up default speaker wav
    default_speaker_mp3 = "/home/chinhan/Downloads/open-webui-main/static/audio/greeting.mp3"
    local_speaker_wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "speaker.wav")
    
    default_ref_wav = os.path.join(str(SPEAKER_DIR), "default.wav")
    if not os.path.exists(default_ref_wav):
        if os.path.exists(default_speaker_mp3):
            convert_to_wav(default_speaker_mp3, default_ref_wav)
        elif os.path.exists(local_speaker_wav):
            shutil.copy(local_speaker_wav, default_ref_wav)
            
    if os.path.exists(default_ref_wav):
        speaker_wav_path = default_ref_wav
    elif os.path.exists(local_speaker_wav):
        speaker_wav_path = local_speaker_wav
    else:
        speaker_wav_path = None

class SpeechRequest(BaseModel):
    input: str
    voice: str = "alloy"
    model: str = "tts-1"
    response_format: str = "mp3"
    speed: float = 1.0
    language: str = "vi"

@app.post("/v1/audio/speech")
async def text_to_speech(request: SpeechRequest):
    global model, config, device, speaker_wav_path
    if model is None:
        try:
            load_model()
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Model loading failed: {str(e)}")
            
    # XTTS v2 supports multiple languages, default is 'vi'
    language = request.language if request.language else "vi"
    
    # Check if input text is empty
    text = request.input.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Input text cannot be empty")
        
    # Check max text length limit
    max_len = service_config.get("max_text_length", 1000)
    if len(text) > max_len:
        raise HTTPException(status_code=400, detail=f"Text length exceeds maximum of {max_len} characters")
        
    # Determine speaker WAV to use
    req_speaker_wav = None
    voice_param = request.voice
    
    if os.path.exists(voice_param):
        req_speaker_wav = voice_param
    else:
        target_path = SPEAKER_DIR / voice_param
        if target_path.exists() and target_path.is_file():
            req_speaker_wav = str(target_path)
        else:
            target_path_wav = SPEAKER_DIR / f"{voice_param}.wav"
            if target_path_wav.exists() and target_path_wav.is_file():
                req_speaker_wav = str(target_path_wav)
                
    if not req_speaker_wav:
        default_speaker_name = service_config.get("default_speaker", "default.wav")
        target_path_def = SPEAKER_DIR / default_speaker_name
        if target_path_def.exists() and target_path_def.is_file():
            req_speaker_wav = str(target_path_def)
            
    if not req_speaker_wav:
        req_speaker_wav = speaker_wav_path

    if not req_speaker_wav or not os.path.exists(req_speaker_wav):
        raise HTTPException(status_code=500, detail="Speaker reference audio file is not available.")
        
    # Transcode custom speaker on-the-fly if not a WAV file
    if not req_speaker_wav.endswith('.wav'):
        temp_wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "custom_speaker_temp.wav")
        if convert_to_wav(req_speaker_wav, temp_wav):
            req_speaker_wav = temp_wav

    try:
        print(f"Synthesizing speech for ({language}): '{text[:60]}...' using speaker reference: {req_speaker_wav}")
        
        start_time = time.time()
        
        # Run inference in a separate thread to prevent blocking the event loop
        def _run_inference():
            outputs = model.synthesize(
                text=text,
                config=config,
                speaker_wav=[req_speaker_wav],
                language=language,
                speed=request.speed
            )
            return outputs["wav"]
            
        wav = await asyncio.to_thread(_run_inference)
        
        # Save synthesized wav data to buffer
        out_buf = io.BytesIO()
        sf.write(out_buf, wav, 24000, format="wav")
        wav_bytes = out_buf.getvalue()
        
        # Track stat
        duration = time.time() - start_time
        request_history.append({
            "timestamp": datetime.datetime.now(),
            "duration": duration
        })
        
        # Transcode to MP3 if requested using pydub
        if request.response_format == "mp3":
            try:
                audio_segment = AudioSegment.from_wav(io.BytesIO(wav_bytes))
                mp3_buf = io.BytesIO()
                audio_segment.export(mp3_buf, format="mp3")
                return Response(content=mp3_buf.getvalue(), media_type="audio/mpeg")
            except Exception as pe:
                print(f"Pydub transcoding to MP3 failed: {pe}. Returning raw WAV instead.")
                return Response(content=wav_bytes, media_type="audio/wav")
        else:
            return Response(content=wav_bytes, media_type="audio/wav")
            
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Speech synthesis execution failed: {str(e)}")

# Brand new management endpoints

@app.get("/api/speakers")
def list_speakers():
    speakers = []
    # Make sure default.wav is copied if speaker_references is empty and speaker.wav exists
    default_ref_wav = SPEAKER_DIR / "default.wav"
    if not default_ref_wav.exists():
        local_speaker_wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "speaker.wav")
        if os.path.exists(local_speaker_wav):
            shutil.copy(local_speaker_wav, str(default_ref_wav))
            
    for f in SPEAKER_DIR.glob("*.*"):
        if f.suffix.lower() in ['.wav', '.mp3']:
            is_default = f.name == service_config.get("default_speaker", "default.wav")
            try:
                duration = len(AudioSegment.from_file(str(f))) / 1000.0
            except Exception:
                duration = 0.0
            speakers.append({
                "id": f.stem,
                "filename": f.name,
                "path": str(f),
                "size": f.stat().st_size,
                "duration": round(duration, 2),
                "is_default": is_default
            })
    return {"speakers": speakers}

@app.post("/api/speakers/upload")
async def upload_speaker(file: UploadFile = File(...)):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ['.wav', '.mp3']:
        raise HTTPException(400, "Only WAV/MP3 files are allowed")
    
    # Save uploaded file
    dest = SPEAKER_DIR / file.filename
    with open(dest, "wb") as f:
        f.write(await file.read())
    
    # Transcode to 16kHz mono WAV to ensure compatibility
    target_wav = SPEAKER_DIR / f"{Path(file.filename).stem}.wav"
    success = convert_to_wav(str(dest), str(target_wav))
    if success:
        # If the original file wasn't .wav, remove original
        if ext != '.wav':
            try:
                dest.unlink()
            except Exception:
                pass
        dest = target_wav
    else:
        raise HTTPException(500, "Failed to process audio file format.")
            
    try:
        duration = len(AudioSegment.from_file(str(dest))) / 1000.0
    except Exception:
        duration = 0.0

    return {
        "message": "Uploaded successfully",
        "speaker": {
            "id": dest.stem,
            "filename": dest.name,
            "path": str(dest),
            "size": dest.stat().st_size,
            "duration": round(duration, 2),
            "is_default": dest.name == service_config.get("default_speaker", "default.wav")
        }
    }

@app.delete("/api/speakers/{speaker_id}")
def delete_speaker(speaker_id: str):
    if speaker_id == Path(service_config.get("default_speaker", "default.wav")).stem:
        raise HTTPException(400, "Cannot delete the default speaker. Please set another default first.")
        
    path = SPEAKER_DIR / f"{speaker_id}.wav"
    if path.exists():
        path.unlink()
        return {"message": f"Speaker {speaker_id} deleted successfully"}
        
    path_mp3 = SPEAKER_DIR / f"{speaker_id}.mp3"
    if path_mp3.exists():
        path_mp3.unlink()
        return {"message": f"Speaker {speaker_id} deleted successfully"}
        
    raise HTTPException(404, "Speaker not found")

@app.put("/api/speakers/{speaker_id}/default")
def set_default_speaker(speaker_id: str):
    path = SPEAKER_DIR / f"{speaker_id}.wav"
    if not path.exists():
        path = SPEAKER_DIR / f"{speaker_id}.mp3"
        if not path.exists():
            raise HTTPException(404, "Speaker reference not found")
    
    service_config["default_speaker"] = path.name
    with open(CONFIG_FILE, "w") as f:
        json.dump(service_config, f, indent=2)
    
    return {"message": f"Default speaker set to {path.name}"}

@app.get("/api/speakers/{speaker_id}/audio")
def get_speaker_audio(speaker_id: str):
    path = SPEAKER_DIR / f"{speaker_id}.wav"
    if not path.exists():
        path = SPEAKER_DIR / f"{speaker_id}.mp3"
        if not path.exists():
            raise HTTPException(404, "Speaker audio not found")
            
    media_type = "audio/wav" if path.suffix == ".wav" else "audio/mpeg"
    return FileResponse(path, media_type=media_type)

@app.get("/api/config")
def get_config():
    return service_config

@app.put("/api/config")
def update_config(new_config: dict):
    valid_keys = ["default_speaker", "default_speed", "default_format", "max_text_length", "max_concurrent", "default_sample_rate", "cors_enabled", "allowed_origins", "request_timeout"]
    for k, v in new_config.items():
        if k in valid_keys:
            service_config[k] = v
            
    with open(CONFIG_FILE, "w") as f:
        json.dump(service_config, f, indent=2)
    return {"message": "Config updated", "config": service_config}

@app.get("/api/stats")
def get_stats():
    now = datetime.datetime.now()
    today_start = datetime.datetime(now.year, now.month, now.day)
    
    today_reqs = [r for r in request_history if r["timestamp"] >= today_start]
    
    avg_time = 0.0
    if today_reqs:
        avg_time = sum(r["duration"] for r in today_reqs) / len(today_reqs)
    elif request_history:
        avg_time = sum(r["duration"] for r in request_history) / len(request_history)
        
    speaker_count = len(list(SPEAKER_DIR.glob("*.wav"))) + len(list(SPEAKER_DIR.glob("*.mp3")))
    
    return {
        "requests_today": len(today_reqs),
        "avg_response_time": round(avg_time, 2),
        "total_speakers": speaker_count,
        "device": device or "cpu",
        "model_loaded": model is not None
    }

@app.get("/health")
def health():
    return {"status": "ok", "device": device, "model_loaded": model is not None}

# Serve static files (Must be mounted last to avoid capturing API routes)
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(static_dir, exist_ok=True)
app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=8020, reload=False)
