import os
import sys
import torch
import numpy as np
import soundfile as sf
from huggingface_hub import snapshot_download

# Thêm đường dẫn tới thư mục coqui-xtts-main để import đúng TTS
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from TTS.tts.configs.xtts_config import XttsConfig
from TTS.tts.models.xtts import Xtts

def main():
    # Tải model từ Hugging Face hoặc dùng bản tải sẵn cục bộ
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
    print(f"Model directory: {model_dir}")

    print("2. Initializing XTTS model config...")
    config = XttsConfig()
    config.load_json(os.path.join(model_dir, "config.json"))
    
    print("3. Loading XTTS model checkpoint...")
    model = Xtts.init_from_config(config)
    if os.path.exists(os.path.join(model_dir, "model.safetensors")):
        model.load_safetensors_checkpoint(config, checkpoint_dir=model_dir, eval=True)
    else:
        model.load_checkpoint(config, checkpoint_dir=model_dir, eval=True)
    
    # Optimize CPU usage to prevent freezing/hanging
    torch.set_num_threads(4)
    
    # Chuyển model lên GPU nếu khả dụng, nếu không dùng CPU
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")
    model.to(device)

    print("4. Generating Vietnamese speech...")
    text = "Xin chào, đây là giọng nói thử nghiệm tiếng Việt chất lượng cao sử dụng Coqui XTTS."
    language = "vi"
    
    # Sử dụng greeting.mp3 làm giọng đọc mẫu (speaker reference)
    speaker_wav = "/home/chinhan/Downloads/open-webui-main/static/audio/greeting.mp3"
    
    if not os.path.exists(speaker_wav):
        print(f"Error: Reference wav file not found at {speaker_wav}")
        return

    # Chạy inference
    print(f"Running inference for text: '{text}'")
    outputs = model.synthesize(
        text=text,
        config=config,
        speaker_wav=[speaker_wav],
        language=language
    )

    # Lấy dữ liệu audio dạng numpy array
    wav = outputs["wav"]
    
    # Lưu file audio kết quả
    output_file = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/vi_test.wav"
    sf.write(output_file, wav, 24000)
    print(f"5. Speech synthesized successfully! Saved to {output_file}")

if __name__ == "__main__":
    main()
