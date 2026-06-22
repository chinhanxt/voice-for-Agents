#!/bin/bash

# Test script để kiểm tra các audio endpoints của Open WebUI

API_KEY="sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f"
BASE_URL="http://localhost:3000/api"

echo "=== Testing Open WebUI Audio Endpoints ==="
echo ""

# Test 1: Audio Config
echo "1. Testing GET /api/audio/config"
curl -s -X GET "${BASE_URL}/audio/config" \
  -H "Authorization: Bearer ${API_KEY}" | jq . 2>/dev/null || echo "Endpoint returned non-JSON or error"
echo ""

# Test 2: STT Endpoint - tạo audio file test nhỏ
echo "2. Testing POST /api/v1/audio/transcriptions (STT)"
# Tạo một file wav rỗng đơn giản (44 bytes header)
printf '\x52\x49\x46\x46\x24\x00\x00\x00\x57\x41\x56\x45\x66\x6d\x74\x20\x10\x00\x00\x00\x01\x00\x01\x00\x44\xac\x00\x00\x88\x58\x01\x00\x02\x00\x10\x00\x64\x61\x74\x61\x00\x00\x00\x00' > /tmp/test_audio.wav

curl -s -X POST "${BASE_URL}/v1/audio/transcriptions" \
  -H "Authorization: Bearer ${API_KEY}" \
  -F "file=@/tmp/test_audio.wav" 2>&1 | head -10
echo ""

# Test 3: TTS Endpoint
echo "3. Testing POST /api/v1/audio/speech (TTS)"
RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" -X POST "${BASE_URL}/v1/audio/speech" \
  -H "Authorization: Bearer ${API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"input":"xin chào"}')

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE:" | cut -d: -f2)
echo "HTTP Status: $HTTP_CODE"

if [ "$HTTP_CODE" = "200" ]; then
    echo "✓ TTS endpoint hoạt động (trả về audio)"
else
    echo "✗ TTS endpoint lỗi hoặc chưa cấu hình"
    echo "$RESPONSE" | head -5
fi
echo ""

# Cleanup
rm -f /tmp/test_audio.wav

echo "=== Test Complete ==="
echo ""
echo "Nếu các endpoint trả về HTML thay vì JSON/audio:"
echo "  → STT/TTS có thể đang dùng 'Web API' (browser-only)"
echo "  → Vào Admin Settings → Audio trong Open WebUI"
echo "  → Đổi STT Engine = 'Whisper (Local)' hoặc engine khác"
echo "  → Đổi TTS Engine = engine có server-side (không phải 'Web API')"
