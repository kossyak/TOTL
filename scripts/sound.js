export class SoundHaptic {
	constructor() {
		this.ctx = null
		this.isMuted = localStorage.getItem('muted') === 'true'
	}

	toggleMute() {
		this.isMuted = !this.isMuted
		localStorage.setItem('muted', String(this.isMuted))

		if (!this.isMuted) {
			this.playClick()
		}
		return this.isMuted
	}

	initAudio() {
		if (!this.ctx) {
			const AudioCtx = window.AudioContext || window.webkitAudioContext
			if (AudioCtx) {
				this.ctx = new AudioCtx();
			}
		}
		if (this.ctx && this.ctx.state === 'suspended') {
			this.ctx.resume().catch(() => {})
		}
	}

	playClick() {
		this.triggerHaptic(6)
		if (this.isMuted) return

		this.initAudio()
		if (!this.ctx) return

		const now = this.ctx.currentTime
		const osc = this.ctx.createOscillator()
		const gain = this.ctx.createGain()

		osc.type = 'sine'
		osc.frequency.setValueAtTime(180, now)
		osc.frequency.exponentialRampToValueAtTime(45, now + 0.035)

		gain.gain.setValueAtTime(0.18, now)
		gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035)

		osc.connect(gain)
		gain.connect(this.ctx.destination)

		osc.start(now)
		osc.stop(now + 0.04)
	}

	playWin() {
		this.triggerHaptic([15, 40, 25])
		if (this.isMuted) return;

		this.initAudio();
		if (!this.ctx) return

		const notes = [523.25, 659.25, 783.99]
		notes.forEach((freq, i) => {
			const now = this.ctx.currentTime + i * 0.065;
			const osc = this.ctx.createOscillator()
			const gain = this.ctx.createGain()

			osc.type = 'triangle'
			osc.frequency.setValueAtTime(freq, now)

			gain.gain.setValueAtTime(0.001, now);
			gain.gain.linearRampToValueAtTime(0.12, now + 0.015)
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35)

			osc.connect(gain)
			gain.connect(this.ctx.destination)

			osc.start(now);
			osc.stop(now + 0.36)
		})
	}
	triggerHaptic(duration = 6) {
		if (
			typeof navigator !== 'undefined' &&
			typeof navigator.vibrate === 'function' &&
			(!navigator.userActivation || navigator.userActivation.hasBeenActive)
		) {
			try {
				navigator.vibrate(duration)
			} catch (_) {}
		}
	}
}