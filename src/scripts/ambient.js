import { getAudioContext } from './getAudioContext.js'

export class SpaceAmbientEngine {
	constructor() {
		this.ctx = null
		this.masterGain = null
		this.reverbNode = null
		this.targetVolume = 0.45
		this.isPlaying = false
		this.isPaused = false
		this.timers = new Set()
		this.activeNodes = new Set()
		this._destination = null
		this._stopTimer = null
		this._pool = new Uint32Array(16384)
		this._poolIndex = this._pool.length

		this.chords = [
			[36.71, 55.00, 110.00, 164.81, 246.94], // 0: D2 / A2 / E3 / B3
			[32.70, 65.41, 98.00, 146.83, 196.00],  // 1: C1 / C2 / G2 / D3 / G3
			[41.20, 61.74, 123.47, 164.81, 220.00], // 2: E1 / B1 / B2 / E3 / A3
			[36.71, 73.42, 110.00, 146.83, 220.00]  // 3: D1 / D2 / A2 / D3 / A3
		]

		this.transitions = [
			[1, 2, 3],
			[0, 2, 3],
			[0, 1, 3],
			[0, 1, 2]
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

	_pickNextChordIndex() {
		const options = this.transitions[this.currentChordIndex] || [0]
		return options[Math.floor(this._random() * options.length)]
	}

	async start() {
		if (this.targetVolume <= 0.001) {
			this.targetVolume = 0.45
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
		compressor.threshold.value = -20
		compressor.knee.value = 12
		compressor.ratio.value = 3
		this._destination = compressor

		this.masterGain = this.ctx.createGain()
		this.masterGain.gain.setValueAtTime(0.0001, now)
		this.masterGain.gain.exponentialRampToValueAtTime(
			Math.max(0.0001, this.targetVolume),
			now + 5.0
		)

		this.reverbNode = this._createDarkReverb(7.5, 3.2)
		const reverbGain = this.ctx.createGain()
		reverbGain.gain.value = 0.85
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

		this._startDeepSubDrone(compressor)
		this._startWarmPadLoop(compressor)
		this._startSolarWind(compressor)
	}

	pause() {
		if (!this.isPlaying || this.isPaused) return
		this.isPaused = true
		this._clearTimers()
		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.4)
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
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.8)
		}
		this._startWarmPadLoop(this._destination, true)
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
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.4)
		} else if (this.isPlaying && !this.isPaused) {
			if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
				this.ctx.resume().catch(() => {})
			}
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.8)
		}
	}

	_startDeepSubDrone(destination) {
		const freqs = [36.71, 55.00, 73.42]
		const filter = this.ctx.createBiquadFilter()
		filter.type = 'lowpass'
		filter.frequency.value = 110

		const lfo = this.ctx.createOscillator()
		const lfoGain = this.ctx.createGain()
		lfo.type = 'sine'
		lfo.frequency.value = 0.035
		lfoGain.gain.value = 35
		lfo.connect(lfoGain)
		lfoGain.connect(filter.frequency)

		const droneGain = this.ctx.createGain()
		droneGain.gain.value = 0.14
		filter.connect(droneGain)
		droneGain.connect(destination)
		droneGain.connect(this.reverbNode)

		this._trackNode(lfo)
		lfo.start()

		freqs.forEach((f, i) => {
			const osc = this.ctx.createOscillator()
			osc.type = 'sine'
			osc.frequency.value = f
			osc.detune.value = i === 0 ? -4 : (i === 1 ? 3 : -2)
			osc.connect(filter)
			this._trackNode(osc)
			osc.start()
		})
	}

	_startWarmPadLoop(destination, keepCurrentChord = false) {
		let isFirstStep = keepCurrentChord

		const playNextChord = () => {
			if (!this.isPlaying || this.isPaused) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._setTimer(playNextChord, 1000)
				return
			}

			if (!isFirstStep) {
				this.currentChordIndex = this._pickNextChordIndex()
			}
			isFirstStep = false

			const chord = this.chords[this.currentChordIndex]
			const duration = 24 + this._random() * 8
			const fadeTime = duration * 0.48
			const nextStartDelay = duration * 0.45
			const now = this.ctx.currentTime
			const voiceCount = chord.length

			const filterPeak = 180 + this._random() * 65

			for (let idx = 0; idx < voiceCount; idx++) {
				const osc = this.ctx.createOscillator()
				const filter = this.ctx.createBiquadFilter()
				const panner = this.ctx.createStereoPanner()
				const voiceGain = this.ctx.createGain()

				osc.type = 'sine'
				osc.frequency.value = chord[idx]
				osc.detune.value = (this._random() - 0.5) * 16

				filter.type = 'lowpass'
				filter.frequency.setValueAtTime(110, now)
				filter.frequency.linearRampToValueAtTime(filterPeak, now + duration * 0.5)
				filter.frequency.linearRampToValueAtTime(105, now + duration)

				panner.pan.value = voiceCount > 1 ? (idx / (voiceCount - 1)) * 1.6 - 0.8 : 0

				const baseWeight = idx === 0 ? 0.28 : (idx === 1 ? 0.18 : 0.08)
				const peakGain = baseWeight / voiceCount

				voiceGain.gain.setValueAtTime(0.0001, now)
				voiceGain.gain.exponentialRampToValueAtTime(peakGain, now + fadeTime)
				voiceGain.gain.setValueAtTime(peakGain, now + duration - fadeTime)
				voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

				osc.connect(filter)
				filter.connect(panner)
				panner.connect(voiceGain)
				voiceGain.connect(destination)
				voiceGain.connect(this.reverbNode)

				this._trackNode(osc)
				osc.start(now)
				osc.stop(now + duration + 0.2)
			}

			this._setTimer(playNextChord, nextStartDelay * 1000)
		}

		playNextChord()
	}

	_startSolarWind(destination) {
		const bufferSize = this.ctx.sampleRate * 6
		const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
		const data = buffer.getChannelData(0)

		let lastOut = 0.0
		for (let i = 0; i < bufferSize; i++) {
			const white = this._random() * 2 - 1
			data[i] = (lastOut + (0.02 * white)) / 1.02
			lastOut = data[i]
			data[i] *= 0.8
		}

		const noise = this.ctx.createBufferSource()
		noise.buffer = buffer
		noise.loop = true

		const filter = this.ctx.createBiquadFilter()
		filter.type = 'lowpass'
		filter.frequency.value = 140
		filter.Q.value = 0.5

		const gain = this.ctx.createGain()
		gain.gain.value = 0.16

		noise.connect(filter)
		filter.connect(gain)
		gain.connect(destination)
		gain.connect(this.reverbNode)

		this._trackNode(noise)
		noise.start()
	}

	_createDarkReverb(duration, decay) {
		const length = Math.floor(this.ctx.sampleRate * duration)
		const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate)

		for (let channel = 0; channel < 2; channel++) {
			const data = impulse.getChannelData(channel)
			let prev = 0
			for (let i = 0; i < length; i++) {
				const white = (this._random() * 2 - 1) * Math.pow(1 - i / length, decay)
				prev = prev * 0.85 + white * 0.15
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
