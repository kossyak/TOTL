import { getAudioContext } from './getAudioContext.js'

export class SpaceAmbientEngine {
	constructor() {
		this.ctx = null
		this.masterGain = null
		this.reverbNode = null
		this.targetVolume = 0.40
		this.isPlaying = false
		this.isPaused = false
		this.timers = new Set()
		this.activeNodes = new Set()
		this._destination = null
		this._stopTimer = null
		this._pool = new Uint32Array(16384)
		this._poolIndex = this._pool.length

		this.lydianPool = [
			130.81, // C3
			146.83, // D3
			164.81, // E3
			185.00, // F#3
			196.00, // G3
			220.00, // A3
			246.94, // B3
			261.63, // C4
			293.66, // D4
			329.63, // E4
			369.99  // F#4
		]
		this.heroicProgression = [
			{ sub: 65.41, fifth: 98.00,  color: 164.81, shimmer: 246.94 }, // C
			{ sub: 65.41, fifth: 110.00, color: 185.00, shimmer: 293.66 }, // D/C
			{ sub: 55.00, fifth: 82.41,  color: 130.81, shimmer: 246.94 }, // Am9
			{ sub: 41.20, fifth: 61.74,  color: 146.83, shimmer: 196.00 }, // Em7
			{ sub: 43.65, fifth: 65.41,  color: 164.81, shimmer: 220.00 }, // Fmaj7
			{ sub: 49.00, fifth: 73.42,  color: 164.81, shimmer: 246.94 }  // G6
		]
		this.currentChordIndex = 0

		this._onVisibilityChange = this._handleVisibilityChange.bind(this)
		this._onUserResume = this._handleUserResume.bind(this)
	}

	_random() {
		if (this._poolIndex >= this._pool.length) {
			if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
				window.crypto.getRandomValues(this._pool)
			} else {
				for (let i = 0; i < this._pool.length; i++) {
					this._pool[i] = (Math.random() * 4294967296) >>> 0
				}
			}
			this._poolIndex = 0
		}
		return this._pool[this._poolIndex++] / 4294967296
	}

	_setTimer(fn, delayMs) {
		const id = setTimeout(() => {
			this.timers.delete(id)
			fn()
		}, delayMs)
		this.timers.add(id)
		return id
	}

	_clearTimers() {
		for (const id of this.timers) {
			clearTimeout(id)
		}
		this.timers.clear()
	}

	_trackNode(node) {
		this.activeNodes.add(node)
		node.onended = () => {
			this.activeNodes.delete(node)
			try { node.disconnect() } catch {}
		}
	}

	_cleanupActiveNodes() {
		for (const node of this.activeNodes) {
			try { node.stop() } catch {}
			try { node.disconnect() } catch {}
		}
		this.activeNodes.clear()
	}

	async start() {
		if (this.targetVolume <= 0.001) {
			this.targetVolume = 0.40
		}
		if (this.isPlaying && this.isPaused) {
			await this.resume()
			return
		}
		if (this.isPlaying) {
			this.setVolume(this.targetVolume)
			return
		}
		if (this._stopTimer) {
			clearTimeout(this._stopTimer)
			this._stopTimer = null
			this._cleanupActiveNodes()
		}

		this.ctx = getAudioContext()
		if (!this.ctx) return

		if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
			await this.ctx.resume()
		}
		if (this.ctx.state !== 'running') {
			console.warn('SpaceAmbientEngine: AudioContext locked.')
			return
		}

		this.isPlaying = true
		this.isPaused = false
		const now = this.ctx.currentTime

		const compressor = this.ctx.createDynamicsCompressor()
		compressor.threshold.value = -19
		compressor.knee.value = 10
		compressor.ratio.value = 3.5
		this._destination = compressor

		this.masterGain = this.ctx.createGain()
		this.masterGain.gain.setValueAtTime(0.0001, now)
		this.masterGain.gain.exponentialRampToValueAtTime(
			Math.max(0.0001, this.targetVolume),
			now + 2.5
		)

		this.reverbNode = this._createEpicReverb(6.0, 2.4)
		const reverbGain = this.ctx.createGain()
		reverbGain.gain.value = 0.82
		this.reverbNode.connect(reverbGain)
		reverbGain.connect(compressor)

		compressor.connect(this.masterGain)
		this.masterGain.connect(this.ctx.destination)

		if (typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', this._onVisibilityChange)
		}
		if (typeof window !== 'undefined') {
			window.addEventListener('pointerup', this._onUserResume, { passive: true })
		}

		this._startHeroicHarmonicFoundation(compressor)
		this._startKineticPulse(compressor)
		this._scheduleWonderMotif()
	}

	pause() {
		if (!this.isPlaying || this.isPaused) return
		this.isPaused = true
		this._clearTimers()
		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.35)
		}
	}

	async resume() {
		if (!this.isPlaying || !this.isPaused) return
		if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
			await this.ctx.resume()
		}
		this.isPaused = false
		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.7)
		}
		this._startHeroicHarmonicFoundation(this._destination)
		this._startKineticPulse(this._destination)
		this._scheduleWonderMotif()
	}

	_handleUserResume() {
		if (!this.isPlaying || this.isPaused || !this.ctx) return
		if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
			this.ctx.resume().catch(() => {})
		}
	}

	_handleVisibilityChange() {
		if (!this.ctx || !this.masterGain) return
		const now = this.ctx.currentTime
		if (document.hidden) {
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.35)
		} else if (this.isPlaying && !this.isPaused) {
			if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
				this.ctx.resume().catch(() => {})
			}
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.7)
		}
	}

	_startHeroicHarmonicFoundation(destination) {
		const stepChord = () => {
			if (!this.isPlaying || this.isPaused) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._setTimer(stepChord, 1000)
				return
			}

			const chord = this.heroicProgression[this.currentChordIndex]
			this.currentChordIndex = (this.currentChordIndex + 1) % this.heroicProgression.length

			const duration = 12
			const fadeTime = 4.0
			const now = this.ctx.currentTime

			const voices = [
				{ freq: chord.sub,     type: 'sine',     gain: 0.15, detune: -3, pan: 0 },
				{ freq: chord.fifth,   type: 'triangle', gain: 0.08, detune: 4,  pan: -0.35 },
				{ freq: chord.color,   type: 'triangle', gain: 0.06, detune: -4, pan: 0.35 },
				{ freq: chord.shimmer, type: 'sine',     gain: 0.045, detune: 5, pan: 0.15 }
			]

			const filter = this.ctx.createBiquadFilter()
			filter.type = 'lowpass'
			// Фильтр открывается к кульминации каждого аккорда, создавая "волну трепета"
			filter.frequency.setValueAtTime(190, now)
			filter.frequency.linearRampToValueAtTime(340, now + duration * 0.55)
			filter.frequency.linearRampToValueAtTime(185, now + duration)

			const groupGain = this.ctx.createGain()
			groupGain.gain.setValueAtTime(0.0001, now)
			groupGain.gain.exponentialRampToValueAtTime(1.0, now + fadeTime)
			groupGain.gain.setValueAtTime(1.0, now + duration - fadeTime)
			groupGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

			filter.connect(groupGain)
			groupGain.connect(destination)
			groupGain.connect(this.reverbNode)

			voices.forEach((v) => {
				const osc = this.ctx.createOscillator()
				const panner = this.ctx.createStereoPanner()
				const oscGain = this.ctx.createGain()

				osc.type = v.type
				osc.frequency.value = v.freq
				osc.detune.value = v.detune
				panner.pan.value = v.pan
				oscGain.gain.value = v.gain

				osc.connect(panner)
				panner.connect(oscGain)
				oscGain.connect(filter)

				this._trackNode(osc)
				osc.start(now)
				osc.stop(now + duration + 0.15)
			})

			this._setTimer(stepChord, (duration - fadeTime) * 1000)
		}

		stepChord()
	}
	_startKineticPulse(destination) {
		const beatIntervalMs = 920

		const tickPulse = () => {
			if (!this.isPlaying || this.isPaused) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._setTimer(tickPulse, 1000)
				return
			}

			const now = this.ctx.currentTime
			const osc = this.ctx.createOscillator()
			const filter = this.ctx.createBiquadFilter()
			const gain = this.ctx.createGain()

			osc.type = 'triangle'
			osc.frequency.value = 65.41

			filter.type = 'lowpass'
			filter.frequency.setValueAtTime(140, now)
			filter.frequency.exponentialRampToValueAtTime(75, now + 0.45)

			gain.gain.setValueAtTime(0.0001, now)
			gain.gain.exponentialRampToValueAtTime(0.065, now + 0.06)
			gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)

			osc.connect(filter)
			filter.connect(gain)
			gain.connect(destination)

			this._trackNode(osc)
			osc.start(now)
			osc.stop(now + 0.6)

			this._setTimer(tickPulse, beatIntervalMs)
		}

		tickPulse()
	}

	_playWonderNote(startTime, freq, duration, panValue, peakVolume) {
		const osc = this.ctx.createOscillator()
		const fifthOsc = this.ctx.createOscillator()
		const filter = this.ctx.createBiquadFilter()
		const panner = this.ctx.createStereoPanner()
		const gain = this.ctx.createGain()

		osc.type = 'triangle'
		osc.frequency.value = freq

		fifthOsc.type = 'sine'
		fifthOsc.frequency.value = freq * 1.498 // Чистая квинта

		filter.type = 'lowpass'
		filter.frequency.setValueAtTime(480, startTime)
		filter.frequency.linearRampToValueAtTime(680, startTime + duration * 0.25)
		filter.frequency.exponentialRampToValueAtTime(340, startTime + duration)

		panner.pan.value = panValue

		const attack = duration * 0.18
		const release = duration * 0.82

		gain.gain.setValueAtTime(0.0001, startTime)
		gain.gain.exponentialRampToValueAtTime(peakVolume, startTime + attack)
		gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + release)

		const fifthGain = this.ctx.createGain()
		fifthGain.gain.value = 0.25

		osc.connect(filter)
		fifthOsc.connect(fifthGain)
		fifthGain.connect(filter)

		filter.connect(panner)
		panner.connect(gain)

		gain.connect(this.reverbNode)

		const dryGain = this.ctx.createGain()
		dryGain.gain.value = 0.35
		gain.connect(dryGain)
		dryGain.connect(this._destination)

		this._trackNode(osc)
		this._trackNode(fifthOsc)
		osc.start(startTime)
		fifthOsc.start(startTime)
		osc.stop(startTime + duration + 0.1)
		fifthOsc.stop(startTime + duration + 0.1)
	}

	_scheduleWonderMotif() {
		if (!this.isPlaying || this.isPaused) return

		const pauseBeforeNextMotif = 4500 + this._random() * 3500

		this._setTimer(() => {
			if (!this.isPlaying || this.isPaused) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._scheduleWonderMotif()
				return
			}

			const now = this.ctx.currentTime
			const notesInPhrase = this._random() < 0.5 ? 3 : 4
			let currentIdx = Math.floor(this._random() * 5)
			let timeCursor = now
			let panCursor = (this._random() - 0.5) * 1.0

			for (let i = 0; i < notesInPhrase; i++) {
				const freq = this.lydianPool[currentIdx]
				const noteDuration = 3.8 + this._random() * 1.5
				const peak = 0.032 + this._random() * 0.01

				this._playWonderNote(timeCursor, freq, noteDuration, panCursor, peak)

				// Широкие, смелые интервалы вверх (на 2-3 ступени) передают чувство вызова и полета
				const jumpUp = this._random() < 0.78
				const step = (jumpUp ? 1 : -1) * (this._random() < 0.6 ? 2 : 1)
				currentIdx = Math.max(0, Math.min(this.lydianPool.length - 1, currentIdx + step))

				timeCursor += 1.35 + this._random() * 0.75
				panCursor = Math.max(-0.8, Math.min(0.8, panCursor + (this._random() - 0.5) * 0.6))
			}

			const totalPhraseMs = (timeCursor - now) * 1000
			this._setTimer(() => this._scheduleWonderMotif(), totalPhraseMs + pauseBeforeNextMotif)
		}, 800)
	}

	_createEpicReverb(duration, decay) {
		const length = Math.floor(this.ctx.sampleRate * duration)
		const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate)

		for (let channel = 0; channel < 2; channel++) {
			const data = impulse.getChannelData(channel)
			let prev = 0
			for (let i = 0; i < length; i++) {
				const white = (this._random() * 2 - 1) * Math.pow(1 - i / length, decay)
				prev = prev * 0.75 + white * 0.25
				data[i] = prev
			}
		}

		const convolver = this.ctx.createConvolver()
		convolver.buffer = impulse
		return convolver
	}

	setVolume(value) {
		const clamped = Math.max(0.0001, Math.min(1, value))
		this.targetVolume = clamped
		if (!this.masterGain || !this.ctx || this.isPaused) return
		if (typeof document !== 'undefined' && document.hidden) return
		this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.3)
	}

	setCrackleLevel() {}

	stop() {
		if (!this.isPlaying) return
		this.isPlaying = false
		this.isPaused = false
		this._clearTimers()

		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', this._onVisibilityChange)
		}
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointerup', this._onUserResume)
		}

		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
			this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5)

			this._stopTimer = setTimeout(() => {
				this._stopTimer = null
				this._cleanupActiveNodes()
			}, 2600)
		}
	}
}
