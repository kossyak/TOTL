let sharedCtx = null;

export function getAudioContext() {
	if (!sharedCtx && typeof window !== 'undefined') {
		const AudioCtx = window.AudioContext || window.webkitAudioContext
		if (AudioCtx) {
			sharedCtx = new AudioCtx()
		}
	}
	if (sharedCtx && sharedCtx.state !== 'running') {
		sharedCtx.resume().catch(() => {})
	}
	return sharedCtx
}