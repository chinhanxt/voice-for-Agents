/**
 * Coqui XTTS Audio Utilities helper file
 */
const AudioUtils = {
    /**
     * Format time in seconds to mm:ss format
     */
    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    },

    /**
     * Helper to read audio metadata (duration) of a file/blob
     */
    async getAudioDuration(fileOrBlob) {
        return new Promise((resolve) => {
            const audio = document.createElement('audio');
            audio.src = URL.createObjectURL(fileOrBlob);
            audio.onloadedmetadata = () => {
                URL.revokeObjectURL(audio.src);
                resolve(audio.duration);
            };
            audio.onerror = () => {
                resolve(0);
            };
        });
    }
};
