import { typeText } from './typeText.js'

// const noteTxt = `
// While entering orbit, the ship crashed due to a collision with micrometeorites.
// THE PILOT HAS PERISHED.
// The research mission is in jeopardy.
// Transmitting data from the surface will not be easy; it must be packaged in a specific way.
// Fortunately, you are a next-generation onboard computer, and this task is within your capabilities.
// Complete the mission. Whether this planet becomes a new home now DEPENDS ENTIRELY ON YOU.`
// const noteSentences = noteTxt.split('\n').map(s => s.trim()).filter(Boolean)
//
// const typer = new TextTyper(noteP, noteSentences)
//
// await typer.start()


export class TextTyper {
	constructor(container, sentences) {
		this.container = container
		this.sentences = sentences
		this.currentIndex = 0
		this.isPlaying = false
		this.stopCurrentCharPrint = null
		this.readingTimeoutId = null
		this.currentPromise = null
		this.resolvePromise = null
		this.rejectPromise = null
		this.BASE_DELAY = 500
		this.MS_PER_CHAR = 40
	}

	start() {
		if (this.isPlaying) return this.currentPromise
		this.currentIndex = 0
		this.container.innerHTML = ''
		this.isPlaying = true
		this.currentPromise = new Promise((resolve, reject) => {
			this.resolvePromise = resolve
			this.rejectPromise = reject
		})
		this._run()
		return this.currentPromise
	}

	stop() {
		if (!this.isPlaying) return
		this.isPlaying = false
		this.currentIndex = 0
		if (this.stopCurrentCharPrint) {
			this.stopCurrentCharPrint()
			this.stopCurrentCharPrint = null
		}
		if (this.readingTimeoutId) {
			clearTimeout(this.readingTimeoutId)
			this.readingTimeoutId = null
		}
		if (this.rejectPromise) {
			this.rejectPromise(new Error('cancelled'))
			this.currentPromise = null
			this.resolvePromise = null
			this.rejectPromise = null
		}
	}
	_run() {
		if (!this.isPlaying) return
		if (this.currentIndex >= this.sentences.length) {
			this._finish()
			return
		}
		const sentence = this.sentences[this.currentIndex]
		this.stopCurrentCharPrint = typeText(this.container, sentence, () => {
			this.currentIndex++
			if (this.currentIndex >= this.sentences.length) {
				this._finish()
				return
			}
			const readingDelay = this.BASE_DELAY + (sentence.length * this.MS_PER_CHAR);
			this.readingTimeoutId = setTimeout(() => {
				if (this.isPlaying) this._run()
			}, readingDelay)
		})
	}
	_finish() {
		this.isPlaying = false
		this.currentIndex = 0
		if (this.resolvePromise) {
			this.resolvePromise()
			this.currentPromise = null
			this.resolvePromise = null
			this.rejectPromise = null
		}
	}
}