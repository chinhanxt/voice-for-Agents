#!/bin/bash

# Interactive Audio Configuration Helper
# Giúp user chọn cấu hình audio phù hợp

echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║   🎤 Open WebUI Audio Configuration Helper                   ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# API credentials
API_KEY="sk-a7e8c3b4f5a6b7c8d9e0f1a2b3c4d5e6f"
BASE_URL="http://localhost:3000"

echo -e "${BLUE}Bước 1: Chọn chiến lược tối ưu${NC}"
echo ""
echo "1) ⚡ NHANH NHẤT (2-3s) - Web API (Browser) - Miễn phí"
echo "   STT: Browser Web Speech | TTS: Browser Web Speech"
echo "   → Không cần cấu hình gì, đã sẵn sàng!"
echo ""
echo "2) ⚡⚡ CÂN BẰNG (4-6s) - Hybrid - ~\$5-15/tháng"
echo "   STT: Browser Web Speech | TTS: OpenAI TTS"
echo "   → Cần: OpenAI API key"
echo ""
echo "3) ⚡⚡⚡ CHẤT LƯỢNG (5-8s) - Full OpenAI - ~\$10-30/tháng"
echo "   STT: OpenAI Whisper | TTS: OpenAI TTS"
echo "   → Cần: OpenAI API key"
echo ""
echo "4) 🏠 LOCAL (8-15s) - Full Local - Miễn phí"
echo "   STT: Faster Whisper | TTS: Piper"
echo "   → Cần: GPU hoặc CPU mạnh + cài dependencies"
echo ""

read -p "Chọn option (1-4): " CHOICE

case $CHOICE in
  1)
    echo ""
    echo -e "${GREEN}✓ Đã chọn: Web API Full Browser${NC}"
    echo ""
    echo "Bạn KHÔNG cần cấu hình gì trong Open WebUI!"
    echo "Code frontend đã tự động sử dụng browser APIs."
    echo ""
    echo -e "${YELLOW}Hướng dẫn:${NC}"
    echo "1. Mở http://localhost:5173"
    echo "2. Nhấn mic button"
    echo "3. Nói câu hỏi"
    echo "4. Nghe TTS trả lời (giọng browser)"
    echo ""
    echo -e "${BLUE}Note:${NC} Giọng TTS sẽ là giọng robot của browser (Chrome/Edge)"
    echo "Nếu muốn giọng tự nhiên hơn, chọn option 2 hoặc 3."
    ;;

  2)
    echo ""
    echo -e "${GREEN}✓ Đã chọn: Hybrid (Browser STT + OpenAI TTS)${NC}"
    echo ""
    read -p "Nhập OpenAI API key của bạn: " OPENAI_KEY

    if [ -z "$OPENAI_KEY" ]; then
      echo -e "${RED}✗ API key không được để trống!${NC}"
      exit 1
    fi

    echo ""
    echo -e "${YELLOW}Cấu hình trong Open WebUI:${NC}"
    echo "1. Mở: ${BLUE}http://localhost:3000${NC}"
    echo "2. Đăng nhập → Admin Panel → Settings → Audio"
    echo ""
    echo "3. Speech-to-Text (STT):"
    echo "   - Engine: ${GREEN}Web API${NC}"
    echo ""
    echo "4. Text-to-Speech (TTS):"
    echo "   - Engine: ${GREEN}OpenAI${NC}"
    echo "   - API Key: ${OPENAI_KEY}"
    echo "   - Model: ${GREEN}tts-1${NC}"
    echo "   - Voice: ${GREEN}nova${NC} (hoặc alloy)"
    echo ""
    echo "5. Save Settings"
    echo ""
    echo -e "${BLUE}Sau khi lưu, test tại: http://localhost:5173${NC}"
    ;;

  3)
    echo ""
    echo -e "${GREEN}✓ Đã chọn: Full OpenAI (Whisper STT + OpenAI TTS)${NC}"
    echo ""
    read -p "Nhập OpenAI API key của bạn: " OPENAI_KEY

    if [ -z "$OPENAI_KEY" ]; then
      echo -e "${RED}✗ API key không được để trống!${NC}"
      exit 1
    fi

    echo ""
    echo -e "${YELLOW}Cấu hình trong Open WebUI:${NC}"
    echo "1. Mở: ${BLUE}http://localhost:3000${NC}"
    echo "2. Đăng nhập → Admin Panel → Settings → Audio"
    echo ""
    echo "3. Speech-to-Text (STT):"
    echo "   - Engine: ${GREEN}OpenAI${NC}"
    echo "   - API Key: ${OPENAI_KEY}"
    echo "   - Model: ${GREEN}whisper-1${NC}"
    echo ""
    echo "4. Text-to-Speech (TTS):"
    echo "   - Engine: ${GREEN}OpenAI${NC}"
    echo "   - API Key: ${OPENAI_KEY}"
    echo "   - Model: ${GREEN}tts-1${NC}"
    echo "   - Voice: ${GREEN}nova${NC} (hoặc alloy)"
    echo ""
    echo "5. Save Settings"
    echo ""
    echo -e "${BLUE}Sau khi lưu, chạy test:${NC}"
    echo "bash test-audio-endpoints.sh"
    ;;

  4)
    echo ""
    echo -e "${GREEN}✓ Đã chọn: Full Local (Faster Whisper + Piper)${NC}"
    echo ""
    echo -e "${YELLOW}Yêu cầu:${NC}"
    echo "- Python 3.8+"
    echo "- GPU (khuyến nghị) hoặc CPU mạnh"
    echo ""

    read -p "Bạn có GPU NVIDIA không? (y/n): " HAS_GPU

    echo ""
    echo -e "${YELLOW}Bước 1: Cài dependencies${NC}"
    echo "pip install faster-whisper piper-tts"
    echo ""

    echo -e "${YELLOW}Bước 2: Cấu hình trong Open WebUI:${NC}"
    echo "1. Mở: ${BLUE}http://localhost:3000${NC}"
    echo "2. Đăng nhập → Admin Panel → Settings → Audio"
    echo ""
    echo "3. Speech-to-Text (STT):"
    echo "   - Engine: ${GREEN}Faster Whisper${NC}"

    if [[ "$HAS_GPU" == "y" ]]; then
      echo "   - Model: ${GREEN}base${NC} (hoặc small)"
      echo "   - Device: ${GREEN}cuda${NC}"
    else
      echo "   - Model: ${GREEN}tiny${NC} (hoặc base)"
      echo "   - Device: ${GREEN}cpu${NC}"
    fi

    echo ""
    echo "4. Text-to-Speech (TTS):"
    echo "   - Engine: ${GREEN}Piper${NC}"
    echo "   - Voice: chọn tiếng Việt nếu có"
    echo ""
    echo "5. Save Settings"
    echo ""
    echo -e "${RED}⚠️ Warning:${NC} CPU-only sẽ chậm hơn nhiều (~10-15s)"
    ;;

  *)
    echo -e "${RED}✗ Lựa chọn không hợp lệ!${NC}"
    exit 1
    ;;
esac

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo -e "${GREEN}✓ Hướng dẫn cấu hình đã hoàn tất!${NC}"
echo ""
echo -e "${BLUE}Next Steps:${NC}"
echo "1. Cấu hình Open WebUI theo hướng dẫn trên"
echo "2. Test audio endpoints: ${YELLOW}bash test-audio-endpoints.sh${NC}"
echo "3. Mở app: ${YELLOW}http://localhost:5173${NC}"
echo "4. Nhấn mic và test voice input!"
echo ""
echo -e "${YELLOW}📖 Chi tiết đầy đủ trong:${NC} AUDIO_CONFIG_GUIDE.md"
echo ""
