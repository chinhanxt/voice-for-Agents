import os
import sys
import time
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed

def download_file(url, dest_path):
    print(f"Downloading {url} to {dest_path}...")
    r = requests.get(url, stream=True)
    r.raise_for_status()
    with open(dest_path, "wb") as f:
        for chunk in r.iter_content(chunk_size=8192):
            if chunk:
                f.write(chunk)
    print(f"Finished downloading {dest_path}")

def download_chunk(url, start_byte, end_byte, part_path, chunk_idx):
    headers = {"Range": f"bytes={start_byte}-{end_byte}"}
    retries = 3
    for attempt in range(retries):
        try:
            r = requests.get(url, headers=headers, stream=True, timeout=30)
            if r.status_code != 206:
                raise ValueError(f"Server did not return 206, got status code {r.status_code}")
            with open(part_path, "wb") as f:
                for chunk in r.iter_content(chunk_size=65536):
                    if chunk:
                        f.write(chunk)
            print(f"Chunk {chunk_idx} ({start_byte}-{end_byte}) download complete.")
            return True
        except Exception as e:
            print(f"Error downloading chunk {chunk_idx} (attempt {attempt+1}/{retries}): {e}")
            if attempt == retries - 1:
                return False
            time.sleep(2)

def main():
    dest_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "viXTTS")
    os.makedirs(dest_dir, exist_ok=True)

    # Base URLs
    base_url = "https://huggingface.co/capleaf/viXTTS/resolve/main"
    
    # Download config and vocab
    download_file(f"{base_url}/config.json", os.path.join(dest_dir, "config.json"))
    download_file(f"{base_url}/vocab.json", os.path.join(dest_dir, "vocab.json"))

    # Download model.pth in parallel
    model_url = f"{base_url}/model.pth"
    model_dest = os.path.join(dest_dir, "model.pth")

    print("Fetching model.pth metadata...")
    r = requests.head(model_url, allow_redirects=True)
    r.raise_for_status()
    total_size = int(r.headers.get("content-length", 0))
    if total_size == 0:
        # Fallback to GET if HEAD does not return content-length
        r = requests.get(model_url, stream=True)
        total_size = int(r.headers.get("content-length", 0))
    
    print(f"Total size of model.pth: {total_size} bytes ({total_size / (1024*1024):.2f} MB)")

    # Define chunks
    num_chunks = 32
    chunk_size = total_size // num_chunks
    futures = {}
    
    # Thread pool with 16 workers
    print(f"Starting parallel download of model.pth with {num_chunks} chunks using 16 threads...")
    start_time = time.time()
    
    with ThreadPoolExecutor(max_workers=16) as executor:
        for idx in range(num_chunks):
            start_byte = idx * chunk_size
            end_byte = total_size - 1 if idx == num_chunks - 1 else (idx + 1) * chunk_size - 1
            part_path = f"{model_dest}.part{idx}"
            
            # Check if part already exists and has the correct size
            expected_part_size = end_byte - start_byte + 1
            if os.path.exists(part_path) and os.path.getsize(part_path) == expected_part_size:
                print(f"Chunk {idx} already downloaded. Skipping.")
                continue
                
            future = executor.submit(download_chunk, model_url, start_byte, end_byte, part_path, idx)
            futures[future] = idx

        success = True
        for future in as_completed(futures):
            idx = futures[future]
            if not future.result():
                print(f"Chunk {idx} failed to download after multiple attempts.")
                success = False

    if not success:
        print("Model download failed. Please retry.")
        sys.exit(1)

    print("All chunks downloaded successfully. Merging chunks...")
    with open(model_dest, "wb") as outfile:
        for idx in range(num_chunks):
            part_path = f"{model_dest}.part{idx}"
            print(f"Writing chunk {idx} to final file...")
            with open(part_path, "rb") as infile:
                outfile.write(infile.read())
            # Clean up part file
            os.remove(part_path)

    elapsed_time = time.time() - start_time
    print(f"Successfully downloaded and merged model.pth in {elapsed_time:.2f} seconds!")
    print(f"Average download speed: {total_size / (1024*1024) / elapsed_time:.2f} MB/s")

if __name__ == "__main__":
    main()
