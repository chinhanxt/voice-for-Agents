/**
 * Coqui XTTS Control Panel main application logic
 */
class CoquiXTTSApp {
    constructor() {
        this.speakers = [];
        this.config = {};
        
        // Active audio references
        this.previewAudio = null;
        this.previewSpeakerId = null;
        this.generatedAudioUrl = null;
        
        // DOM Elements caching
        this.dom = {
            // Badges
            statusBadge: document.getElementById('service-status-badge'),
            statusDot: document.getElementById('status-dot'),
            statusText: document.getElementById('status-text'),
            deviceBadge: document.getElementById('device-badge'),
            deviceText: document.getElementById('device-text'),
            
            // Synthesis Form
            textInput: document.getElementById('text-input'),
            charCounter: document.getElementById('char-counter'),
            speakerSelect: document.getElementById('speaker-select'),
            btnPlaySpeakerPreview: document.getElementById('btn-play-speaker-preview'),
            previewBtnIcon: document.getElementById('preview-btn-icon'),
            languageSelect: document.getElementById('language-select'),
            speedSlider: document.getElementById('speed-slider'),
            speedValue: document.getElementById('speed-value'),
            formatSelect: document.getElementById('format-select'),
            btnGenerate: document.getElementById('btn-generate'),
            btnStop: document.getElementById('btn-stop'),
            generateIcon: document.getElementById('generate-icon'),
            
            // Custom Player
            resultCard: document.getElementById('result-card'),
            audioVisualizer: document.getElementById('audio-visualizer'),
            playerStatusLabel: document.getElementById('player-status-label'),
            generationMeta: document.getElementById('generation-meta'),
            timeCurrent: document.getElementById('time-current'),
            timeDuration: document.getElementById('time-duration'),
            seekContainer: document.getElementById('seek-container'),
            seekProgress: document.getElementById('seek-progress'),
            mainAudio: document.getElementById('main-audio-element'),
            btnPlayerPlay: document.getElementById('btn-player-play'),
            playerPlayIcon: document.getElementById('player-play-icon'),
            btnPlayerMute: document.getElementById('btn-player-mute'),
            volumeIcon: document.getElementById('volume-icon'),
            btnPlayerDownload: document.getElementById('btn-player-download'),
            
            // Tabs
            tabButtons: document.querySelectorAll('.nav-tab'),
            tabContents: document.querySelectorAll('.tab-content'),
            
            // Upload
            dropZone: document.getElementById('drop-zone'),
            speakerFileInput: document.getElementById('speaker-file-input'),
            uploadProgressContainer: document.getElementById('upload-progress-container'),
            uploadFilename: document.getElementById('upload-filename'),
            uploadPercent: document.getElementById('upload-percent'),
            uploadProgressBar: document.getElementById('upload-progress-bar'),
            
            // Speakers List
            speakersList: document.getElementById('speakers-list'),
            speakerCountLabel: document.getElementById('speaker-count-label'),
            
            // Settings
            configForm: document.getElementById('config-form'),
            configMaxConcurrent: document.getElementById('config-max-concurrent'),
            configMaxText: document.getElementById('config-max-text'),
            configTimeout: document.getElementById('config-timeout'),
            configFormat: document.getElementById('config-format'),
            configSpeed: document.getElementById('config-speed'),
            
            // Stats
            statModelStatus: document.getElementById('stat-model-status'),
            statDevice: document.getElementById('stat-device'),
            statRequestsToday: document.getElementById('stat-requests-today'),
            statAvgTime: document.getElementById('stat-avg-time'),
            statTotalSpeakers: document.getElementById('stat-total-speakers'),
            
            // Toast
            toastContainer: document.getElementById('toast-container')
        };
        
        this.init();
    }

    async init() {
        this.setupTabNavigation();
        this.setupEventListeners();
        this.setupDragAndDrop();
        this.setupAudioPlayerEvents();
        
        // Initial loads
        try {
            await this.loadConfig();
            await this.loadSpeakers();
            await this.refreshStats();
            
            // Auto-refresh stats/health every 5 seconds
            setInterval(() => this.refreshStats(), 5000);
        } catch (error) {
            this.showToast('Không thể kết nối đến service Coqui XTTS.', 'error');
            this.updateServiceStatus(false);
        }
    }

    // ==========================================
    // TOAST NOTIFICATIONS
    // ==========================================
    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `flex items-center p-4 rounded-xl shadow-md border toast-enter text-sm font-medium ${
            type === 'success' 
                ? 'bg-green-50 border-green-200 text-green-800' 
                : type === 'error' 
                ? 'bg-red-50 border-red-200 text-red-800' 
                : 'bg-blue-50 border-blue-200 text-blue-800'
        }`;
        
        // Icons for toast
        let iconSvg = '';
        if (type === 'success') {
            iconSvg = `<svg class="w-5 h-5 mr-3 flex-shrink-0 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;
        } else if (type === 'error') {
            iconSvg = `<svg class="w-5 h-5 mr-3 flex-shrink-0 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;
        } else {
            iconSvg = `<svg class="w-5 h-5 mr-3 flex-shrink-0 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;
        }

        toast.innerHTML = `
            ${iconSvg}
            <div class="flex-grow">${message}</div>
            <button class="ml-3 text-gray-400 hover:text-gray-600 focus:outline-none" onclick="this.parentElement.remove()">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
        `;

        this.dom.toastContainer.appendChild(toast);

        // Auto remove toast
        setTimeout(() => {
            toast.classList.replace('toast-enter', 'toast-exit');
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }, 4000);
    }

    // ==========================================
    // TAB ROUTING
    // ==========================================
    setupTabNavigation() {
        this.dom.tabButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetTabId = btn.getAttribute('data-tab');
                
                // Update active tab buttons
                this.dom.tabButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                // Update visible contents
                this.dom.tabContents.forEach(content => {
                    if (content.id === targetTabId) {
                        content.classList.remove('hidden');
                    } else {
                        content.classList.add('hidden');
                    }
                });
            });
        });
    }

    // ==========================================
    // SYSTEM STATUS & BADGES
    // ==========================================
    updateServiceStatus(online, stats = null) {
        if (online) {
            this.dom.statusBadge.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-100';
            this.dom.statusDot.className = 'w-2 h-2 rounded-full bg-green-500 mr-2';
            this.dom.statusText.textContent = 'Hoạt động';
            
            if (stats) {
                // Device badge
                this.dom.deviceBadge.classList.remove('hidden');
                this.dom.deviceText.textContent = (stats.device || 'CPU').toUpperCase();
                
                // System status tab
                this.dom.statModelStatus.textContent = stats.model_loaded ? 'Sẵn sàng (Loaded)' : 'Chưa nạp Model';
                this.dom.statDevice.textContent = (stats.device || 'CPU').toUpperCase();
                
                // Update model status BG class
                const modelBg = document.getElementById('model-loaded-icon-bg');
                if (stats.model_loaded) {
                    modelBg.className = 'p-3 bg-green-50 text-green-600 rounded-xl';
                    this.dom.statModelStatus.className = 'text-lg font-bold text-green-700';
                } else {
                    modelBg.className = 'p-3 bg-yellow-50 text-yellow-600 rounded-xl';
                    this.dom.statModelStatus.className = 'text-lg font-bold text-yellow-700';
                }
            }
        } else {
            this.dom.statusBadge.className = 'inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-100';
            this.dom.statusDot.className = 'w-2 h-2 rounded-full bg-red-500 mr-2';
            this.dom.statusText.textContent = 'Ngoại tuyến (Offline)';
            this.dom.deviceBadge.classList.add('hidden');
            this.dom.statModelStatus.textContent = 'Mất kết nối';
            this.dom.statModelStatus.className = 'text-lg font-bold text-red-700';
            this.dom.statDevice.textContent = 'N/A';
        }
    }

    async refreshStats() {
        try {
            const stats = await API.getStats();
            this.updateServiceStatus(true, stats);
            
            // Update stats labels
            this.dom.statRequestsToday.textContent = stats.requests_today;
            this.dom.statAvgTime.textContent = `${stats.avg_response_time}s`;
            this.dom.statTotalSpeakers.textContent = stats.total_speakers;
        } catch (e) {
            this.updateServiceStatus(false);
        }
    }

    // ==========================================
    // DATA LOADING
    // ==========================================
    async loadConfig() {
        try {
            this.config = await API.getConfig();
            
            // Populate form elements
            this.dom.configMaxConcurrent.value = this.config.max_concurrent || 5;
            this.dom.configMaxText.value = this.config.max_text_length || 1000;
            this.dom.configTimeout.value = this.config.request_timeout || 120;
            this.dom.configFormat.value = this.config.default_format || 'mp3';
            this.dom.configSpeed.value = this.config.default_speed || 1.0;
            
            // Set synthesis defaults
            this.dom.formatSelect.value = this.config.default_format || 'mp3';
            this.dom.speedSlider.value = this.config.default_speed || 1.0;
            this.dom.speedValue.textContent = `${parseFloat(this.dom.speedSlider.value).toFixed(1)}x`;
            this.dom.textInput.placeholder = `Nhập đoạn văn bản bạn muốn chuyển đổi thành giọng nói tại đây... (Tối đa ${this.config.max_text_length || 1000} ký tự)`;
            
            this.updateCharCounter();
        } catch (error) {
            console.error('Failed to load config:', error);
        }
    }

    async loadSpeakers() {
        try {
            const data = await API.getSpeakers();
            this.speakers = data.speakers;
            
            this.renderSpeakerSelector();
            this.renderSpeakersList();
        } catch (error) {
            console.error('Failed to load speakers:', error);
            this.showToast('Không thể nạp danh sách giọng nói.', 'error');
        }
    }

    // ==========================================
    // RENDERING LOGIC
    // ==========================================
    renderSpeakerSelector() {
        const select = this.dom.speakerSelect;
        select.innerHTML = '';
        
        if (this.speakers.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'Không có giọng nói nào';
            select.appendChild(opt);
            return;
        }

        this.speakers.forEach(speaker => {
            const opt = document.createElement('option');
            opt.value = speaker.filename;
            opt.textContent = `${speaker.filename.replace('.wav', '')} ${speaker.is_default ? '(Mặc định)' : ''}`;
            
            // Default speaker is auto-selected
            if (speaker.is_default) {
                opt.selected = true;
            }
            select.appendChild(opt);
        });
    }

    renderSpeakersList() {
        const container = this.dom.speakersList;
        container.innerHTML = '';
        
        this.dom.speakerCountLabel.textContent = `${this.speakers.length} giọng`;

        if (this.speakers.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-sm text-gray-400">
                    Chưa có giọng nói tham chiếu nào được tải lên.
                </div>
            `;
            return;
        }

        this.speakers.forEach(speaker => {
            const card = document.createElement('div');
            card.className = `flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border transition-all duration-200 ${
                speaker.is_default 
                    ? 'border-terracotta-200 bg-terracotta-50/10' 
                    : 'border-cream-200 bg-white hover:border-cream-300'
            }`;

            // Size helper
            const sizeStr = (speaker.size / (1024 * 1024)).toFixed(2) + ' MB';
            const durationStr = speaker.duration > 0 ? `${speaker.duration.toFixed(1)}s` : 'Không xác định';

            card.innerHTML = `
                <div class="flex items-center space-x-3 mb-3 sm:mb-0">
                    <!-- Play button mini -->
                    <button class="btn-play-mini p-2 bg-cream-100 hover:bg-cream-200 rounded-lg text-dark-800 transition-colors" data-id="${speaker.id}">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" id="play-icon-mini-${speaker.id}">
                            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>
                        </svg>
                    </button>
                    <div>
                        <div class="flex items-center space-x-2">
                            <span class="text-sm font-semibold text-dark-800 break-all">${speaker.filename}</span>
                            ${speaker.is_default ? '<span class="inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold bg-terracotta-500 text-white">Mặc định</span>' : ''}
                        </div>
                        <p class="text-xs text-gray-400 mt-0.5">Dung lượng: ${sizeStr} • Thời gian: ${durationStr}</p>
                    </div>
                </div>

                <div class="flex items-center space-x-2 self-end sm:self-center">
                    ${!speaker.is_default ? `
                        <button class="btn-set-default px-2.5 py-1.5 text-xs font-semibold bg-cream-100 hover:bg-cream-200 text-dark-800 rounded-lg border border-cream-200 transition-all" data-id="${speaker.id}">
                            Đặt mặc định
                        </button>
                        <button class="btn-delete p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg border border-red-100 transition-all" data-id="${speaker.id}" title="Xóa giọng">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                            </svg>
                        </button>
                    ` : `
                        <span class="text-xs text-terracotta-500 font-semibold italic pr-2">Đang sử dụng</span>
                    `}
                </div>
            `;

            container.appendChild(card);
        });

        // Attach action handlers for speakers list items
        container.querySelectorAll('.btn-play-mini').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.getAttribute('data-id');
                this.toggleSpeakerPreview(id);
            });
        });

        container.querySelectorAll('.btn-set-default').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                try {
                    await API.setDefaultSpeaker(id);
                    this.showToast(`Đã thiết lập giọng mặc định là: ${id}.wav`);
                    await this.loadSpeakers();
                    await this.loadConfig(); // Reload system default representation
                } catch (err) {
                    this.showToast('Không thể thiết lập giọng mặc định.', 'error');
                }
            });
        });

        container.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.getAttribute('data-id');
                if (confirm(`Bạn có chắc chắn muốn xóa giọng nói '${id}' không?`)) {
                    try {
                        await API.deleteSpeaker(id);
                        this.showToast(`Đã xóa thành công giọng: ${id}`);
                        await this.loadSpeakers();
                        await this.refreshStats();
                    } catch (err) {
                        this.showToast(err.message || 'Xóa giọng thất bại.', 'error');
                    }
                }
            });
        });
    }

    // ==========================================
    // PREVIEW SPEAKER PLAYER
    // ==========================================
    toggleSpeakerPreview(speakerId) {
        const btnIcon = document.getElementById(`play-icon-mini-${speakerId}`);
        const primaryPreviewIcon = this.dom.previewBtnIcon;
        const isMainDropdownButton = (speakerId === this.dom.speakerSelect.value);

        // Stop current playing preview if exists
        if (this.previewAudio && !this.previewAudio.paused) {
            const oldId = this.previewSpeakerId;
            this.previewAudio.pause();
            
            // Reset old mini button icon
            const oldIcon = document.getElementById(`play-icon-mini-${oldId}`);
            if (oldIcon) {
                oldIcon.innerHTML = `<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>`;
            }
            // Reset main preview icon
            primaryPreviewIcon.innerHTML = `
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3-2a1 1 0 000-1.664z"></path>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            `;

            if (oldId === speakerId) {
                // Was playing this exact speaker, so just stop it
                this.previewAudio = null;
                this.previewSpeakerId = null;
                return;
            }
        }

        // Start new audio
        const url = API.getSpeakerAudioUrl(speakerId);
        this.previewAudio = new Audio(url);
        this.previewSpeakerId = speakerId;

        // Change icons to pause
        const pauseSvgPath = `
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"></path>
        `;
        const pauseSvgPathMain = `
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        `;

        if (btnIcon) {
            btnIcon.innerHTML = pauseSvgPath;
        }
        if (isMainDropdownButton) {
            primaryPreviewIcon.innerHTML = pauseSvgPathMain;
        }

        this.previewAudio.play();

        this.previewAudio.onended = () => {
            if (btnIcon) {
                btnIcon.innerHTML = `<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>`;
            }
            if (isMainDropdownButton) {
                primaryPreviewIcon.innerHTML = `
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3-2a1 1 0 000-1.664z"></path>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                `;
            }
            this.previewAudio = null;
            this.previewSpeakerId = null;
        };
    }

    // ==========================================
    // DRAG AND DROP UPLOAD
    // ==========================================
    setupDragAndDrop() {
        const zone = this.dom.dropZone;
        const fileInput = this.dom.speakerFileInput;

        zone.addEventListener('click', () => fileInput.click());

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                this.handleSpeakerUpload(fileInput.files[0]);
            }
        });
    }

    setupEventListeners() {
        // Text character counter
        this.dom.textInput.addEventListener('input', () => this.updateCharCounter());

        // Speed slider text indicator
        this.dom.speedSlider.addEventListener('input', (e) => {
            this.dom.speedValue.textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
        });

        // Main preview button
        this.dom.btnPlaySpeakerPreview.addEventListener('click', () => {
            const selectedSpeaker = this.dom.speakerSelect.value;
            if (!selectedSpeaker) {
                this.showToast('Vui lòng chọn một giọng nói.', 'error');
                return;
            }
            // Strip .wav for matching ids
            const id = selectedSpeaker.replace('.wav', '');
            this.toggleSpeakerPreview(id);
        });

        // Generate Speech Action
        this.dom.btnGenerate.addEventListener('click', () => this.generateSpeech());
        
        // Stop Synthesis / Generation
        this.dom.btnStop.addEventListener('click', () => {
            // Cancel current synthesis operation if needed (requires page reload or abort controller,
            // we will just hide loading and reset button state)
            this.setGenerationLoading(false);
            this.showToast('Đã dừng tiến trình chuyển đổi.', 'info');
        });

        // Config Save Form
        this.dom.configForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const payload = {
                max_concurrent: parseInt(this.dom.configMaxConcurrent.value),
                max_text_length: parseInt(this.dom.configMaxText.value),
                request_timeout: parseInt(this.dom.configTimeout.value),
                default_format: this.dom.configFormat.value,
                default_speed: parseFloat(this.dom.configSpeed.value)
            };

            try {
                const res = await API.updateConfig(payload);
                this.showToast('Lưu cấu hình hệ thống thành công.');
                await this.loadConfig(); // Reload config labels
            } catch (err) {
                this.showToast('Không thể cập nhật cấu hình.', 'error');
            }
        });
    }

    updateCharCounter() {
        const length = this.dom.textInput.value.length;
        const max = this.config.max_text_length || 1000;
        this.dom.charCounter.textContent = `${length} / ${max}`;
        
        if (length > max) {
            this.dom.charCounter.className = 'absolute bottom-2 right-3 text-xs text-red-500 font-semibold';
            this.dom.btnGenerate.disabled = true;
            this.dom.btnGenerate.className = 'flex-grow py-3 px-4 bg-gray-300 text-gray-500 rounded-xl font-medium cursor-not-allowed flex items-center justify-center space-x-2';
        } else {
            this.dom.charCounter.className = 'absolute bottom-2 right-3 text-xs text-gray-400';
            this.dom.btnGenerate.disabled = false;
            this.dom.btnGenerate.className = 'flex-grow py-3 px-4 bg-terracotta-500 hover:bg-terracotta-600 text-white rounded-xl font-medium shadow-sm transition-all duration-200 flex items-center justify-center space-x-2';
        }
    }

    setupDragAndDrop() {
        const zone = this.dom.dropZone;
        const fileInput = this.dom.speakerFileInput;

        zone.addEventListener('click', () => fileInput.click());

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                this.handleSpeakerUpload(fileInput.files[0]);
            }
        });

        // drag drop visual feedback
        ['dragenter', 'dragover'].forEach(eventName => {
            zone.addEventListener(eventName, (e) => {
                e.preventDefault();
                zone.classList.add('dragover');
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            zone.addEventListener(eventName, (e) => {
                e.preventDefault();
                zone.classList.remove('dragover');
            }, false);
        });

        zone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            if (files.length > 0) {
                this.handleSpeakerUpload(files[0]);
            }
        });
    }

    async handleSpeakerUpload(file) {
        // Validate format
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (ext !== '.wav' && ext !== '.mp3') {
            this.showToast('Chỉ chấp nhận file âm thanh định dạng WAV hoặc MP3.', 'error');
            return;
        }

        // Validate size (10MB)
        if (file.size > 10 * 1024 * 1024) {
            this.showToast('Kích thước file vượt quá giới hạn 10MB.', 'error');
            return;
        }

        // Reset progress bar
        this.dom.uploadFilename.textContent = file.name;
        this.dom.uploadPercent.textContent = '0%';
        this.dom.uploadProgressBar.style.width = '0%';
        this.dom.uploadProgressContainer.classList.remove('hidden');

        try {
            await API.uploadSpeaker(file, (percent) => {
                this.dom.uploadPercent.textContent = `${percent}%`;
                this.dom.uploadProgressBar.style.width = `${percent}%`;
            });

            this.showToast(`Đã tải lên và xử lý giọng nói '${file.name}' thành công!`);
            this.dom.uploadProgressContainer.classList.add('hidden');
            await this.loadSpeakers();
            await this.refreshStats();
        } catch (error) {
            this.showToast(error.message || 'Lỗi xảy ra trong quá trình tải lên.', 'error');
            this.dom.uploadProgressContainer.classList.add('hidden');
        }
    }

    // ==========================================
    // INFERENCE GENERATION SPEECH
    // ==========================================
    setGenerationLoading(loading) {
        if (loading) {
            this.dom.btnGenerate.disabled = true;
            this.dom.btnGenerate.innerHTML = `
                <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Đang xử lý giọng nói...</span>
            `;
            this.dom.btnStop.classList.remove('hidden');
        } else {
            this.dom.btnGenerate.disabled = false;
            this.dom.btnGenerate.innerHTML = `
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" id="generate-icon">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path>
                </svg>
                <span>Chuyển đổi giọng nói</span>
            `;
            this.dom.btnStop.classList.add('hidden');
        }
    }

    async generateSpeech() {
        const text = this.dom.textInput.value.trim();
        const speaker = this.dom.speakerSelect.value;
        const speed = this.dom.speedSlider.value;
        const language = this.dom.languageSelect.value;
        const format = this.dom.formatSelect.value;

        if (!text) {
            this.showToast('Vui lòng nhập văn bản cần chuyển đổi.', 'error');
            return;
        }

        if (!speaker) {
            this.showToast('Vui lòng chọn một giọng nói tham chiếu.', 'error');
            return;
        }

        this.setGenerationLoading(true);
        const startTime = performance.now();

        try {
            // Cancel current speaker preview if playing
            if (this.previewAudio && !this.previewAudio.paused) {
                this.previewAudio.pause();
            }

            const blob = await API.synthesizeSpeech(text, speaker, speed, language, format);
            const endTime = performance.now();
            const latencySec = ((endTime - startTime) / 1000).toFixed(2);

            // Create URL for audio element
            if (this.generatedAudioUrl) {
                URL.revokeObjectURL(this.generatedAudioUrl);
            }
            this.generatedAudioUrl = URL.createObjectURL(blob);

            // Populate Audio player
            this.dom.mainAudio.src = this.generatedAudioUrl;
            this.dom.btnPlayerDownload.href = this.generatedAudioUrl;
            this.dom.btnPlayerDownload.download = `coqui_xtts_${Date.now()}.${format}`;
            
            // Show duration & metadata
            this.dom.generationMeta.textContent = `Thời gian xử lý: ${latencySec}s`;
            
            // Show player card & play audio
            this.dom.resultCard.classList.remove('hidden');
            this.setGenerationLoading(false);
            
            this.showToast('Chuyển đổi âm thanh thành công!');
            
            // Autoplay generated audio
            this.playGeneratedAudio();
            await this.refreshStats();
        } catch (error) {
            console.error(error);
            this.showToast(error.message || 'Lỗi xảy ra trong quá trình xử lý suy luận.', 'error');
            this.setGenerationLoading(false);
        }
    }

    // ==========================================
    // AUDIO PLAYER IMPLEMENTATION
    // ==========================================
    setupAudioPlayerEvents() {
        const audio = this.dom.mainAudio;

        // Play/Pause button
        this.dom.btnPlayerPlay.addEventListener('click', () => {
            if (audio.paused) {
                this.playGeneratedAudio();
            } else {
                this.pauseGeneratedAudio();
            }
        });

        // Mute button
        this.dom.btnPlayerMute.addEventListener('click', () => {
            audio.muted = !audio.muted;
            if (audio.muted) {
                this.dom.volumeIcon.innerHTML = `
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"></path>
                `;
            } else {
                this.dom.volumeIcon.innerHTML = `
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path>
                `;
            }
        });

        // Time updates
        audio.addEventListener('timeupdate', () => {
            const current = audio.currentTime;
            const duration = audio.duration || 0;
            
            // Update time labels
            this.dom.timeCurrent.textContent = this.formatTime(current);
            if (duration) {
                this.dom.timeDuration.textContent = this.formatTime(duration);
                // Update slider progress
                const progress = (current / duration) * 100;
                this.dom.seekProgress.style.width = `${progress}%`;
            }
        });

        // Audio loaded metadata
        audio.addEventListener('loadedmetadata', () => {
            this.dom.timeDuration.textContent = this.formatTime(audio.duration);
        });

        // Audio ended
        audio.addEventListener('ended', () => {
            this.pauseGeneratedAudio();
            this.dom.seekProgress.style.width = '0%';
            this.dom.timeCurrent.textContent = '0:00';
        });

        // Seek click action
        this.dom.seekContainer.addEventListener('click', (e) => {
            const rect = this.dom.seekContainer.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const width = rect.width;
            const duration = audio.duration || 0;
            
            if (duration > 0) {
                const newTime = (clickX / width) * duration;
                audio.currentTime = newTime;
            }
        });
    }

    playGeneratedAudio() {
        this.dom.mainAudio.play();
        this.dom.playerStatusLabel.textContent = 'Đang phát âm thanh';
        
        // Change button icon to pause
        this.dom.playerPlayIcon.innerHTML = `
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"></path>
        `;

        // Animate Waveform bars
        this.dom.audioVisualizer.querySelectorAll('.bar').forEach(bar => {
            bar.classList.add('animating');
        });
    }

    pauseGeneratedAudio() {
        this.dom.mainAudio.pause();
        this.dom.playerStatusLabel.textContent = 'Đã tạm dừng';
        
        // Change button icon to play
        this.dom.playerPlayIcon.innerHTML = `
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"></path>
        `;

        // Stop Waveform animation
        this.dom.audioVisualizer.querySelectorAll('.bar').forEach(bar => {
            bar.classList.remove('animating');
        });
    }

    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
}

// Instantiate App
document.addEventListener('DOMContentLoaded', () => {
    window.app = new CoquiXTTSApp();
});
