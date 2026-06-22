/**
 * Coqui XTTS API Client
 */
const API = {
    // Base requests helper
    async request(url, options = {}) {
        try {
            const response = await fetch(url, options);
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
                throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
            }
            return response;
        } catch (error) {
            console.error(`API Error on ${url}:`, error);
            throw error;
        }
    },

    // Health / Stats
    async getHealth() {
        const response = await this.request('/health');
        return response.json();
    },

    async getStats() {
        const response = await this.request('/api/stats');
        return response.json();
    },

    // Config
    async getConfig() {
        const response = await this.request('/api/config');
        return response.json();
    },

    async updateConfig(config) {
        const response = await this.request('/api/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        return response.json();
    },

    // Speakers Management
    async getSpeakers() {
        const response = await this.request('/api/speakers');
        return response.json();
    },

    async uploadSpeaker(file, onProgress) {
        const formData = new FormData();
        formData.append('file', file);

        // We use XMLHttpRequest to track upload progress
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', '/api/speakers/upload');

            if (onProgress) {
                xhr.upload.addEventListener('progress', (e) => {
                    if (e.lengthComputable) {
                        const percent = Math.round((e.loaded / e.total) * 100);
                        onProgress(percent);
                    }
                });
            }

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const res = JSON.parse(xhr.responseText);
                        resolve(res);
                    } catch (e) {
                        reject(new Error('Invalid response from server'));
                    }
                } else {
                    try {
                        const err = JSON.parse(xhr.responseText);
                        reject(new Error(err.detail || `Upload failed with status ${xhr.status}`));
                    } catch (e) {
                        reject(new Error(`Upload failed with status ${xhr.status}`));
                    }
                }
            };

            xhr.onerror = () => reject(new Error('Network error during upload'));
            xhr.send(formData);
        });
    },

    async deleteSpeaker(speakerId) {
        const response = await this.request(`/api/speakers/${speakerId}`, {
            method: 'DELETE'
        });
        return response.json();
    },

    async setDefaultSpeaker(speakerId) {
        const response = await this.request(`/api/speakers/${speakerId}/default`, {
            method: 'PUT'
        });
        return response.json();
    },

    getSpeakerAudioUrl(speakerId) {
        return `/api/speakers/${speakerId}/audio?t=${Date.now()}`;
    },

    // Speech Synthesis
    async synthesizeSpeech(text, voice, speed, language, format = 'mp3') {
        const response = await this.request('/v1/audio/speech', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                input: text,
                voice: voice,
                speed: parseFloat(speed),
                language: language,
                response_format: format
            })
        });
        return response.blob();
    }
};
