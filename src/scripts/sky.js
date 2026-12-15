export class StarrySky {
	constructor(containerSelector, densityPer10kPx = 0.5) {
		this.container = document.querySelector(containerSelector)
		if (!this.container) return
		this.canvas = document.createElement('canvas')
		this.ctx = this.canvas.getContext('2d')
		this.canvas.style.position = 'absolute'
		this.canvas.style.top = '0'
		this.canvas.style.left = '0'
		this.canvas.style.width = '100%'
		this.canvas.style.height = '100%'
		this.canvas.style.pointerEvents = 'none'
		this.container.appendChild(this.canvas)
		this.density = densityPer10kPx
		this.starsArray = []
		this.shootingStarsArray = []
		this.lastTime = performance.now()
		this.animationFrameId = null
		this.resizeTimeout = null
		this.minMeteorInterval = 500
		this.maxMeteorInterval = 8000
		this.nextMeteorTime = 0
		this.handleResize = this.handleResize.bind(this)
		this.init()
	}
	getSecureRandom() {
		const array = new Uint32Array(1)
		window.crypto.getRandomValues(array)
		return array[0] / (0xFFFFFFFF + 1)
	}
	init() {
		this.resizeCanvas()
		this.initEvents()
		this.nextMeteorTime = performance.now() + this.minMeteorInterval
		this.startLoop()
	}
	resizeCanvas() {
		this.canvas.width = window.innerWidth
		this.canvas.height = window.innerHeight
		this.createStars()
	}
	calculateStarCount() {
		const area = this.canvas.width * this.canvas.height
		return Math.floor((area / 10000) * this.density)
	}
	createStars() {
		this.starsArray = [];
		const starCount = this.calculateStarCount();
		for (let i = 0; i < starCount; i++) {
			const diameter = this.getSecureRandom() * 2.5 + 1
			const speedPerSecond = 0.005 + diameter * 0.01
			const blinkDuration = 2.0 + this.getSecureRandom() * 3;
			const sizeFactor = (diameter - 1) / 2.5
			const maxOpacity = 0.4 + sizeFactor * 0.6
			const minOpacity = 0.05 + sizeFactor * 0.2
			this.starsArray.push({
				x: this.getSecureRandom() * this.canvas.width,
				y: this.getSecureRandom() * this.canvas.height,
				size: diameter / 2,
				speed: speedPerSecond * 60,
				minOpacity: minOpacity,
				maxOpacity: maxOpacity,
				blinkSpeed: (Math.PI * 2) / blinkDuration,
				blinkProgress: this.getSecureRandom() * Math.PI * 2
			})
		}
	}
	launchShootingStar() {
		const seed1 = this.getSecureRandom()
		const seed2 = this.getSecureRandom()
		const seed3 = this.getSecureRandom()
		const startX = seed1 * this.canvas.width
		const startY = seed2 * (this.canvas.height * 0.3)
		const duration = 0.15 + seed3 * 0.45
		const speedFactor = (0.6 - duration)
		const length = Math.floor(80 + speedFactor * 200 + seed1 * 30)
		const thickness = parseFloat((0.6 + duration * 1.0).toFixed(1))
		const maxOpacity = 0.20 + seed2 * 0.40
		const travelDistance = Math.floor(250 + seed3 * 200)
		const isLeftToRight = seed2 > 0.5
		const angleDeg = Math.floor(30 + seed1 * 25)
		const angleRad = angleDeg * Math.PI / 180
		const totalSpeed = travelDistance / duration
		const velocityX = totalSpeed * Math.cos(angleRad) * (isLeftToRight ? 1 : -1)
		const velocityY = totalSpeed * Math.sin(angleRad)
		this.shootingStarsArray.push({
			currentX: startX,
			currentY: startY,
			vx: velocityX,
			vy: velocityY,
			length: length,
			thickness: thickness,
			maxOpacity: maxOpacity,
			angleRad: angleRad,
			isLeftToRight: isLeftToRight,
			lifeLeft: duration
		})
	}
	handleResize() {
		clearTimeout(this.resizeTimeout);
		this.resizeTimeout = setTimeout(() => this.resizeCanvas(), 300)
	}
	initEvents() {
		window.addEventListener('resize', this.handleResize)
	}
	updatePhysics(currentTime) {
		const deltaTime = (currentTime - this.lastTime) / 1000
		this.lastTime = currentTime
		if (deltaTime > 0.1) {
			this.animationFrameId = requestAnimationFrame((time) => this.updatePhysics(time))
			return
		}
		if (currentTime >= this.nextMeteorTime) {
			this.launchShootingStar()
			const nextDelay = this.getSecureRandom() * (this.maxMeteorInterval - this.minMeteorInterval) + this.minMeteorInterval
			this.nextMeteorTime = currentTime + nextDelay
		}
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
		this.ctx.fillStyle = '#ffffff'
		for (let i = 0; i < this.starsArray.length; i++) {
			const star = this.starsArray[i]
			star.x += star.speed * deltaTime
			if (star.x > this.canvas.width) star.x = 0
			star.blinkProgress += star.blinkSpeed * deltaTime
			const alpha = star.minOpacity + (Math.sin(star.blinkProgress) + 1) * 0.5 * (star.maxOpacity - star.minOpacity)
			this.ctx.save()
			this.ctx.globalAlpha = alpha
			this.ctx.beginPath()
			this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
			this.ctx.fill()
			this.ctx.restore()
		}
		for (let i = this.shootingStarsArray.length - 1; i >= 0; i--) {
			const m = this.shootingStarsArray[i]
			m.lifeLeft -= deltaTime
			if (m.lifeLeft <= 0) {
				this.shootingStarsArray.splice(i, 1)
				continue
			}
			m.currentX += m.vx * deltaTime;
			m.currentY += m.vy * deltaTime;
			const tailX = m.currentX - m.length * Math.cos(m.angleRad) * (m.isLeftToRight ? 1 : -1)
			const tailY = m.currentY - m.length * Math.sin(m.angleRad)
			this.ctx.save()
			const gradient = this.ctx.createLinearGradient(m.currentX, m.currentY, tailX, tailY)
			gradient.addColorStop(0, `rgba(255, 255, 255, ${m.maxOpacity})`)
			gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
			this.ctx.strokeStyle = gradient
			this.ctx.lineWidth = m.thickness
			this.ctx.lineCap = 'round'

			this.ctx.beginPath()
			this.ctx.moveTo(m.currentX, m.currentY)
			this.ctx.lineTo(tailX, tailY)
			this.ctx.stroke()

			this.ctx.restore()
		}
		this.animationFrameId = requestAnimationFrame((time) => this.updatePhysics(time))
	}
	startLoop() {
		this.animationFrameId = requestAnimationFrame((time) => {
			this.lastTime = time
			this.updatePhysics(time)
		})
	}
	destroy() {
		cancelAnimationFrame(this.animationFrameId);
		clearTimeout(this.resizeTimeout);
		window.removeEventListener('resize', this.handleResize)
		this.canvas.remove()
	}
}


