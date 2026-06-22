import os
import sys
import time
import subprocess

def log(msg):
    print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}", flush=True)

def main():
    model_dir = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/models/viXTTS"
    model_path = os.path.join(model_dir, "model.pth")
    expected_size = 1875343894 # 1.88GB

    log("Starting monitor...")
    
    # 1. Wait for model.pth to download completely
    while True:
        if os.path.exists(model_path):
            current_size = os.path.getsize(model_path)
            if current_size >= expected_size:
                log(f"Model download complete! Final size: {current_size} bytes.")
                break
            else:
                log(f"Model file is merging or incomplete. Current size: {current_size} bytes...")
        else:
            # Check size of part files to estimate progress
            part_sizes = 0
            if os.path.exists(model_dir):
                for f in os.listdir(model_dir):
                    if f.startswith("model.pth.part"):
                        try:
                            part_sizes += os.path.getsize(os.path.join(model_dir, f))
                        except FileNotFoundError:
                            pass
            log(f"Downloading... Progress: {part_sizes / expected_size * 100:.2f}% ({part_sizes / (1024*1024):.1f} MB / {expected_size / (1024*1024):.1f} MB)")
        time.sleep(30)

    # Allow a little buffer time for filesystem syncing
    time.sleep(5)

    # 2. Reinstall PyTorch with CUDA 12.1 in the virtual environment to enable GPU support
    log("Installing PyTorch with CUDA 12.1...")
    pip_path = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/.venv/bin/pip"
    try:
        subprocess.run(
            [pip_path, "install", "torch==2.4.0", "torchaudio==2.4.0"],
            check=True
        )
        log("PyTorch with CUDA 12.1 installed successfully!")
    except subprocess.CalledProcessError as e:
        log(f"Failed to install PyTorch with CUDA 12.1: {e}. Proceeding with current PyTorch installation...")

    # 3. Run test_xtts.py to verify GPU availability and native Vietnamese audio output
    log("Running test_xtts.py to verify inference...")
    python_path = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/.venv/bin/python"
    test_script = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/test_xtts.py"
    try:
        subprocess.run([python_path, test_script], check=True)
        log("Inference verification test completed successfully!")
    except subprocess.CalledProcessError as e:
        log(f"Inference test failed: {e}")

    # 4. Start the FastAPI server (app.py) on port 8020 in the background
    log("Starting FastAPI server app.py on port 8020...")
    app_script = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/app.py"
    log_file = "/home/chinhan/Downloads/open-webui-main/coqui-xtts-main/auto_startup.log"
    with open(log_file, "w") as f_log:
        p = subprocess.Popen(
            [python_path, app_script],
            stdout=f_log,
            stderr=subprocess.STDOUT,
            cwd="/home/chinhan/Downloads/open-webui-main/coqui-xtts-main"
        )
    log(f"FastAPI server started with PID {p.pid}. Logs are writing to {log_file}.")

if __name__ == "__main__":
    main()
