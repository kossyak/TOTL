export class SoundHaptic {
	constructor() {
		this.ctx = null
		this.noiseBuffer = null
		this.isMuted = localStorage.getItem('muted') === 'true'
	}

	toggleMute() {
		this.isMuted = !this.isMuted
		localStorage.setItem('muted', this.isMuted.toString())
		if (!this.isMuted) {
			this.playSpawn()
		}
		return this.isMuted
	}

	initAudio() {
		if (!this.ctx) {
			const AudioCtx = window.AudioContext || window.webkitAudioContext
			if (AudioCtx) {
				this.ctx = new AudioCtx()
				const bufferSize = this.ctx.sampleRate * 0.1
				this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
				const data = this.noiseBuffer.getChannelData(0)
				for (let i = 0; i < bufferSize; i++) {
					data[i] = Math.random() * 2 - 1
				}
			}
		}
		if (this.ctx && this.ctx.state === 'suspended') {
			this.ctx.resume().catch(() => {})
		}
	}

	playSpawn() {
		this.triggerHaptic(5)
		if (this.isMuted) return

		this.initAudio()
		if (!this.ctx) return

		const now = this.ctx.currentTime
		const osc = this.ctx.createOscillator()
		const gain = this.ctx.createGain()

		osc.type = 'sine'
		osc.frequency.setValueAtTime(783.99, now)

		gain.gain.setValueAtTime(0.0001, now)
		gain.gain.linearRampToValueAtTime(0.022, now + 0.006)
		gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)

		osc.connect(gain)
		gain.connect(this.ctx.destination)

		osc.start(now)
		osc.stop(now + 0.07)
	}

	playClick() {
		this.triggerHaptic(5)
		if (this.isMuted) return

		this.initAudio()
		if (!this.ctx) return

		const start = this.ctx.currentTime + 0.012
		const osc = this.ctx.createOscillator()
		const filter = this.ctx.createBiquadFilter()
		const gain = this.ctx.createGain()

		// Мягкая тёплая частота (420 -> 195 Гц)
		osc.type = 'sine'
		osc.frequency.setValueAtTime(420, start)
		osc.frequency.exponentialRampToValueAtTime(195, start + 0.032)

		// Фильтр приглушает звук, делая его матовым и комфортным для ушей
		filter.type = 'lowpass'
		filter.frequency.setValueAtTime(800, start)

		// Более плавный вход (3.5 мс) и пониженная громкость (0.038)
		gain.gain.setValueAtTime(0.0001, start)
		gain.gain.linearRampToValueAtTime(0.038, start + 0.0035)
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.034)

		osc.connect(filter)
		filter.connect(gain)
		gain.connect(this.ctx.destination)

		osc.start(start)
		osc.stop(start + 0.040)
	}

	playWin() {
		this.triggerHaptic([8, 25, 14])
		if (this.isMuted) return

		this.initAudio()
		if (!this.ctx) return

		const notes = [1318.51, 1975.53]

		notes.forEach((freq, i) => {
			const now = this.ctx.currentTime + i * 0.065

			const carrier = this.ctx.createOscillator()
			const carrierGain = this.ctx.createGain()
			carrier.type = 'sine'
			carrier.frequency.setValueAtTime(freq, now)

			const modulator = this.ctx.createOscillator()
			const modGain = this.ctx.createGain()
			modulator.type = 'sine'
			modulator.frequency.setValueAtTime(freq * 2.756, now)

			modGain.gain.setValueAtTime(freq * 0.45, now)
			modGain.gain.exponentialRampToValueAtTime(0.01, now + 0.012)

			modulator.connect(modGain)
			modGain.connect(carrier.frequency)

			carrierGain.gain.setValueAtTime(0.0001, now)
			carrierGain.gain.linearRampToValueAtTime(0.028, now + 0.004)
			carrierGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)

			carrier.connect(carrierGain)
			carrierGain.connect(this.ctx.destination)

			const shimmer = this.ctx.createOscillator()
			const shimmerGain = this.ctx.createGain()
			shimmer.type = 'sine'
			shimmer.frequency.setValueAtTime(freq * 2.756, now)

			shimmerGain.gain.setValueAtTime(0.0001, now)
			shimmerGain.gain.linearRampToValueAtTime(0.008, now + 0.003)
			shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)

			shimmer.connect(shimmerGain)
			shimmerGain.connect(this.ctx.destination)

			modulator.start(now)
			carrier.start(now)
			shimmer.start(now)

			modulator.stop(now + 0.015)
			carrier.stop(now + 0.26)
			shimmer.stop(now + 0.15)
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
