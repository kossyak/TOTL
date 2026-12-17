import { getAudioContext } from './getAudioContext.js'

export class SoundHaptic {
	constructor(ambient) {
		this.isMuted = localStorage.getItem('muted') === 'true'
		this.ambient = ambient
	}

	toggleMute() {
		this.isMuted = !this.isMuted
		localStorage.setItem('muted', this.isMuted.toString())

		if (this.isMuted) {
			this.ambient.pause()
		} else {
			this.ambient.start()
			this.playSpawn()
		}
		return this.isMuted
	}

	playSpawn() {
		this.triggerHaptic(5)
		if (this.isMuted) return

		const ctx = getAudioContext()
		if (!ctx) return

		const now = ctx.currentTime
		const osc = ctx.createOscillator()
		const gain = ctx.createGain()

		osc.type = 'sine'
		osc.frequency.setValueAtTime(783.99, now)

		gain.gain.setValueAtTime(0.0001, now)
		gain.gain.linearRampToValueAtTime(0.022, now + 0.006)
		gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065)

		osc.connect(gain)
		gain.connect(ctx.destination)

		osc.start(now)
		osc.stop(now + 0.07)
	}

	playClick() {
		this.triggerHaptic(5)
		if (this.isMuted) return

		const ctx = getAudioContext()
		if (!ctx) return

		const start = ctx.currentTime + 0.012
		const osc = ctx.createOscillator()
		const gain = ctx.createGain()

		osc.type = 'sine'
		osc.frequency.setValueAtTime(480, start)
		osc.frequency.exponentialRampToValueAtTime(210, start + 0.028)

		gain.gain.setValueAtTime(0.0001, start)
		gain.gain.linearRampToValueAtTime(0.055, start + 0.002)
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.030)

		osc.connect(gain)
		gain.connect(ctx.destination)

		osc.start(start)
		osc.stop(start + 0.035)
	}

	playWin() {
		this.triggerHaptic([8, 25, 14])
		if (this.isMuted) return

		const ctx = getAudioContext()
		if (!ctx) return

		const notes = [1318.51, 1975.53]

		notes.forEach((freq, i) => {
			const now = ctx.currentTime + i * 0.065

			const carrier = ctx.createOscillator()
			const carrierGain = ctx.createGain()
			carrier.type = 'sine'
			carrier.frequency.setValueAtTime(freq, now)

			const modulator = ctx.createOscillator()
			const modGain = ctx.createGain()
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
			carrierGain.connect(ctx.destination)

			const shimmer = ctx.createOscillator()
			const shimmerGain = ctx.createGain()
			shimmer.type = 'sine'
			shimmer.frequency.setValueAtTime(freq * 2.756, now)

			shimmerGain.gain.setValueAtTime(0.0001, now)
			shimmerGain.gain.linearRampToValueAtTime(0.008, now + 0.003)
			shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)

			shimmer.connect(shimmerGain)
			shimmerGain.connect(ctx.destination)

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
