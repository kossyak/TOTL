import { getAudioContext } from './getAudioContext.js'

export class SpaceAmbientEngine {
	constructor() {
		this.isMuted = localStorage.getItem('musicMuted') === 'true'
		this.ctx = null
		this.masterGain = null
		this.reverbNode = null
		this.targetVolume = 0.35
		this.crackleMaxVolume = 0.085
		this.isPlaying = false
		this.isPaused = false
		this.timers = new Set()
		this.activeNodes = new Set()
		this._destination = null
		this._stopTimer = null

		this._pool = new Uint32Array(16384)
		this._poolIndex = this._pool.length

		// Плавные родственные аккорды с общими нотами (Ля-минор / До-мажор)
		this.chords = [
			[110.00, 164.81, 196.00, 246.94, 329.63], // 0: Am9
			[110.00, 164.81, 220.00, 246.94, 329.63], // 1: Asus2/9
			[87.31,  130.81, 174.61, 220.00, 329.63], // 2: Fmaj7
			[98.00,  130.81, 164.81, 246.94, 329.63], // 3: Cmaj7/G
			[98.00,  146.83, 196.00, 246.94, 293.66], // 4: G6
			[82.41,  123.47, 164.81, 196.00, 293.66]  // 5: Em7
		]

		// Граф плавных переходов: из каждого аккорда идем только в гармонически близкие
		this.transitions = [
			[1, 2, 3], // из Am9 -> в Asus2, Fmaj7 или Cmaj7
			[0, 3, 5], // из Asus2 -> в Am9, Cmaj7 или Em7
			[0, 3, 4], // из Fmaj7 -> в Am9, Cmaj7 или G6
			[0, 1, 4], // из Cmaj7 -> в Am9, Asus2 или G6
			[2, 3, 5], // из G6 -> в Fmaj7, Cmaj7 или Em7
			[0, 1, 4]  // из Em7 -> в Am9, Asus2 или G6
		]

		this.sparkleNotes = [392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 987.77, 1046.50]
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
	toggleMute() {
		this.isMuted = !this.isMuted
		localStorage.setItem('musicMuted', this.isMuted.toString())
		return this.isMuted
	}
	async start() {
		if (this.isMuted) return
		if (this.targetVolume <= 0.001) {
			this.targetVolume = 0.35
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
			console.warn('SpaceAmbientEngine: AudioContext заблокирован браузером до первого клика.')
			return
		}

		this.isPlaying = true
		this.isPaused = false
		const now = this.ctx.currentTime

		const compressor = this.ctx.createDynamicsCompressor()
		compressor.threshold.value = -18
		compressor.ratio.value = 4
		this._destination = compressor

		this.masterGain = this.ctx.createGain()
		this.masterGain.gain.setValueAtTime(0.0001, now)
		this.masterGain.gain.exponentialRampToValueAtTime(
			Math.max(0.0001, this.targetVolume),
			now + 3.5
		)

		this.reverbNode = this._createReverb(4.5, 2.4)
		const reverbGain = this.ctx.createGain()
		reverbGain.gain.value = 0.7

		this.reverbNode.connect(reverbGain)
		reverbGain.connect(compressor)
		compressor.connect(this.masterGain)
		this.masterGain.connect(this.ctx.destination)

		if (typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', this._onVisibilityChange)
		}
		if (typeof window !== 'undefined') {
			window.addEventListener('pointerdown', this._onUserResume, { passive: true })
			window.addEventListener('touchstart', this._onUserResume, { passive: true })
			window.addEventListener('keydown', this._onUserResume, { passive: true })
		}

		// 1. Непрерывный фоновый дрон-фундамент (склеивает все переходы)
		this._startContinuousDrone(compressor)

		// 2. Вязкие, перекрывающиеся аккорды
		this._startPadLoop(compressor)

		// 3. Космический воздух
		this._startSpaceDust(compressor)

		// 4. Редкие звездные переливы
		this._scheduleSparkle()

		// 5. Независимый радио-треск
		this._scheduleNaturalCrackle()
	}

	pause() {
		if (!this.isPlaying || this.isPaused) return
		this.isPaused = true
		this._clearTimers()

		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25)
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
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.5)
		}

		this._startPadLoop(this._destination, true)
		this._scheduleSparkle()
		this._scheduleNaturalCrackle()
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
			this.masterGain.gain.setTargetAtTime(0.0001, now, 0.3)
		} else if (this.isPlaying && !this.isPaused) {
			if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
				this.ctx.resume().catch(() => {})
			}
			this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, 0.6)
		}
	}

	// Непрерывный мягкий суб-дрон (55 Гц + 110 Гц), который никогда не обрывается
	_startContinuousDrone(destination) {
		const freqs = [55.00, 110.00]
		const filter = this.ctx.createBiquadFilter()
		filter.type = 'lowpass'
		filter.frequency.value = 180

		// Медленное LFO для «дыхания» дрона (1 цикл за ~18 секунд)
		const lfo = this.ctx.createOscillator()
		const lfoGain = this.ctx.createGain()
		lfo.type = 'sine'
		lfo.frequency.value = 0.055
		lfoGain.gain.value = 70
		lfo.connect(lfoGain)
		lfoGain.connect(filter.frequency)

		const droneGain = this.ctx.createGain()
		droneGain.gain.value = 0.055

		filter.connect(droneGain)
		droneGain.connect(destination)
		droneGain.connect(this.reverbNode)

		this._trackNode(lfo)
		lfo.start()

		freqs.forEach((f, i) => {
			const osc = this.ctx.createOscillator()
			osc.type = 'sine'
			osc.frequency.value = f
			osc.detune.value = i === 0 ? -3 : 4
			osc.connect(filter)
			this._trackNode(osc)
			osc.start()
		})
	}

	_startPadLoop(destination, keepCurrentChord = false) {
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
			// Длинный аккорд (16–20 сек) с глубоким перекрытием (55%)
			const duration = 16 + this._random() * 4
			const fadeTime = duration * 0.45
			const nextStartDelay = duration * 0.45
			const now = this.ctx.currentTime
			const voiceCount = chord.length
			const filterPeak = 420 + this._random() * 160

			for (let idx = 0; idx < voiceCount; idx++) {
				const osc = this.ctx.createOscillator()
				const filter = this.ctx.createBiquadFilter()
				const panner = this.ctx.createStereoPanner()
				const voiceGain = this.ctx.createGain()

				osc.type = idx === 0 ? 'sine' : (idx % 2 === 0 ? 'triangle' : 'sine')
				osc.frequency.value = chord[idx]
				osc.detune.value = (this._random() - 0.5) * 14

				filter.type = 'lowpass'
				filter.frequency.setValueAtTime(190, now)
				filter.frequency.linearRampToValueAtTime(filterPeak, now + duration * 0.5)
				filter.frequency.linearRampToValueAtTime(180, now + duration)

				panner.pan.value = voiceCount > 1 ? (idx / (voiceCount - 1)) * 1.4 - 0.7 : 0

				const peakGain = (idx === 0 ? 0.19 : 0.095) / voiceCount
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
				osc.stop(now + duration + 0.1)
			}

			this._setTimer(playNextChord, nextStartDelay * 1000)
		}

		playNextChord()
	}

	_startSpaceDust(destination) {
		const bufferSize = this.ctx.sampleRate * 4
		const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
		const data = buffer.getChannelData(0)

		let b0 = 0
		let b1 = 0
		let b2 = 0
		let b3 = 0
		let b4 = 0
		let b5 = 0
		let b6 = 0

		for (let i = 0; i < bufferSize; i++) {
			const white = this._random() * 2 - 1
			b0 = 0.99886 * b0 + white * 0.0555179
			b1 = 0.99332 * b1 + white * 0.0750759
			b2 = 0.96900 * b2 + white * 0.1538520
			b3 = 0.86650 * b3 + white * 0.3104856
			b4 = 0.55000 * b4 + white * 0.5329522
			b5 = -0.7616 * b5 - white * 0.0168980
			data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.02
			b6 = white * 0.115926
		}

		const noise = this.ctx.createBufferSource()
		noise.buffer = buffer
		noise.loop = true

		const filter = this.ctx.createBiquadFilter()
		filter.type = 'bandpass'
		filter.frequency.value = 320
		filter.Q.value = 0.7

		const gain = this.ctx.createGain()
		gain.gain.value = 0.12

		noise.connect(filter)
		filter.connect(gain)
		gain.connect(destination)

		this._trackNode(noise)
		noise.start()
	}

	_triggerSparkleNote(startTime, freq, panValue, peakVolume, tailDuration) {
		const osc = this.ctx.createOscillator()
		const gain = this.ctx.createGain()
		const panner = this.ctx.createStereoPanner()

		osc.type = 'sine'
		osc.frequency.value = freq
		panner.pan.value = panValue

		gain.gain.setValueAtTime(0.0001, startTime)
		gain.gain.exponentialRampToValueAtTime(peakVolume, startTime + 0.4)
		gain.gain.exponentialRampToValueAtTime(0.0001, startTime + tailDuration)

		osc.connect(panner)
		panner.connect(gain)
		gain.connect(this.reverbNode)

		this._trackNode(osc)
		osc.start(startTime)
		osc.stop(startTime + tailDuration + 0.1)
	}

	_scheduleSparkle() {
		if (!this.isPlaying || this.isPaused) return

		const delay = 6000 + this._random() * 9000
		this._setTimer(() => {
			if (!this.isPlaying || this.isPaused) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._scheduleSparkle()
				return
			}

			const idx = Math.floor(this._random() * this.sparkleNotes.length)
			const freq = this.sparkleNotes[idx]
			const now = this.ctx.currentTime
			const pan = this._random() * 1.6 - 0.8
			const tail = 3.5 + this._random() * 2.5
			const peak = 0.02 + this._random() * 0.012

			this._triggerSparkleNote(now, freq, pan, peak, tail)

			if (this._random() < 0.25) {
				const replyOffset = 0.5 + this._random() * 0.6
				const replyIdx = (idx + 2) % this.sparkleNotes.length
				const replyFreq = this.sparkleNotes[replyIdx]
				this._triggerSparkleNote(
					now + replyOffset,
					replyFreq,
					-pan * 0.8,
					peak * 0.6,
					tail * 1.1
				)
			}

			this._scheduleSparkle()
		}, delay)
	}

	_scheduleNaturalCrackle() {
		if (!this.isPlaying || this.isPaused || !this._destination) return

		const silenceDelay = 1500 + Math.pow(this._random(), 1.6) * 14000

		this._setTimer(() => {
			if (!this.isPlaying || this.isPaused || !this._destination) return
			if (typeof document !== 'undefined' && document.hidden) {
				this._scheduleNaturalCrackle()
				return
			}

			const durationSec = 0.4 + Math.pow(this._random(), 1.8) * 4.4
			this._playUniqueCrackleEvent(durationSec)

			this._setTimer(() => this._scheduleNaturalCrackle(), durationSec * 1000)
		}, silenceDelay)
	}

	_playUniqueCrackleEvent(durationSec) {
		const sampleRate = this.ctx.sampleRate
		const sampleCount = Math.floor(sampleRate * durationSec)
		const buffer = this.ctx.createBuffer(2, sampleCount, sampleRate)

		const density = 0.0008 + this._random() * 0.0026
		const grainDecay = 0.86 + this._random() * 0.09

		for (let ch = 0; ch < 2; ch++) {
			const data = buffer.getChannelData(ch)
			let env = 0

			for (let i = 0; i < sampleCount; i++) {
				if (this._random() < density) {
					env = Math.pow(this._random(), 2.0)
				}

				if (env > 0.0005) {
					data[i] = (this._random() * 2 - 1) * env
					env *= grainDecay
				} else {
					data[i] = 0
				}
			}
		}

		const now = this.ctx.currentTime
		const activeDuration = durationSec * 0.6

		const source = this.ctx.createBufferSource()
		source.buffer = buffer

		const filter = this.ctx.createBiquadFilter()
		filter.type = 'bandpass'
		const startFreq = 1300 + this._random() * 1100
		const endFreq = 1300 + this._random() * 1100

		filter.frequency.setValueAtTime(startFreq, now)
		filter.frequency.linearRampToValueAtTime(endFreq, now + activeDuration)
		filter.frequency.exponentialRampToValueAtTime(650, now + durationSec)
		filter.Q.value = 1.0 + this._random() * 1.2

		const panner = this.ctx.createStereoPanner()
		panner.pan.setValueAtTime((this._random() - 0.5) * 1.2, now)
		panner.pan.linearRampToValueAtTime((this._random() - 0.5) * 1.2, now + durationSec)

		const gain = this.ctx.createGain()
		const peakLimit = this.crackleMaxVolume * (0.3 + this._random() * 0.7)
		const steps = 2 + Math.floor(this._random() * 3)

		gain.gain.setValueAtTime(0.0001, now)
		for (let s = 1; s <= steps; s++) {
			const timePoint = now + (activeDuration * s) / steps
			const level = 0.0001 + peakLimit * Math.pow(this._random(), 1.3)
			gain.gain.linearRampToValueAtTime(level, timePoint)
		}
		gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

		source.connect(filter)
		filter.connect(panner)
		panner.connect(gain)
		gain.connect(this._destination)
		gain.connect(this.reverbNode)

		this._trackNode(source)
		source.start(now)
		source.stop(now + durationSec + 0.02)
	}

	_createReverb(duration, decay) {
		const length = Math.floor(this.ctx.sampleRate * duration)
		const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate)

		for (let channel = 0; channel < 2; channel++) {
			const data = impulse.getChannelData(channel)
			for (let i = 0; i < length; i++) {
				data[i] = (this._random() * 2 - 1) * Math.pow(1 - i / length, decay)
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
		this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.2)
	}

	setCrackleLevel(level) {
		const clamped = Math.max(0, Math.min(1, level))
		this.crackleMaxVolume = clamped * 0.17
	}

	stop() {
		if (!this.isPlaying) return
		this.isPlaying = false
		this.isPaused = false
		this._clearTimers()

		if (typeof document !== 'undefined') {
			document.removeEventListener('visibilitychange', this._onVisibilityChange)
		}
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointerdown', this._onUserResume)
			window.removeEventListener('touchstart', this._onUserResume)
			window.removeEventListener('keydown', this._onUserResume)
		}

		if (this.masterGain && this.ctx) {
			const now = this.ctx.currentTime
			this.masterGain.gain.cancelScheduledValues(now)
			this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now)
			this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2)

			this._stopTimer = setTimeout(() => {
				this._stopTimer = null
				this._cleanupActiveNodes()
			}, 2100)
		}
	}
}