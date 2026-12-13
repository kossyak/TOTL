// const noteContent = document.querySelector('.note .content')
//
//
// const floatingNote = new Floating(noteContent, {
// 	intensity: 12,
// 	scaleIntensity: 0.003,
// 	speed: 0.0003
// })

export class Floating {
	constructor(element, options = {}) {
		this.element = element
		this.options = {
			intensity: options.intensity || 15,
			speed: options.speed || 0.003,
			scaleIntensity: options.scaleIntensity || 0.008,
			...options
		}
		this.isAnimating = false
		this.animationFrameId = null
		this.lastTime = 0
		this.time = 0
		// this.startAnimation()
	}
	waveNoise(time, frequency, seed = 0) {
		return (
			Math.sin(time * frequency * 0.7 + seed) * 0.5 +
			Math.sin(time * frequency * 1.3 + seed * 1.7) * 0.3 +
			Math.sin(time * frequency * 2.1 + seed * 3.2) * 0.2
		)
	}
	startAnimation() {
		const animate = (timestamp) => {
			if (!this.isAnimating) return
			if (!this.lastTime) this.lastTime = timestamp
			const deltaTime = timestamp - this.lastTime
			this.lastTime = timestamp
			this.time += deltaTime * this.options.speed
			const waveX = this.waveNoise(this.time, 2.5, 0)
			const waveY = this.waveNoise(this.time, 2.5, 100)
			const waveScale = Math.sin(this.time * 1.7) * this.options.scaleIntensity
			const translateX = waveX * this.options.intensity
			const translateY = waveY * this.options.intensity
			const scale = 1 + waveScale
			this.element.style.transform = `
				translateX(${translateX}px)
				translateY(${translateY}px)
				scale(${scale})
			`
			this.animationFrameId = requestAnimationFrame(animate)
		}
		this.animationFrameId = requestAnimationFrame(animate)
	}
	stop() {
		this.isAnimating = false
		if (this.animationFrameId) {
			cancelAnimationFrame(this.animationFrameId)
		}
		this.lastTime = 0
	}
	start() {
		if (!this.isAnimating) {
			this.isAnimating = true
			this.startAnimation()
		}
	}
}
