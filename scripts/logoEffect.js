import { getSecureRandom } from './getSecureRandom.js'

const CONFIG = {
	glowMinSpeed: 200,
	glowMaxSpeed: 800,
	fadeMinSpeed: 1000,
	fadeMaxSpeed: 2200,
	minBlur: 0,
	maxBlur: 2,
	minGlow: 6,
	maxGlow: 20
}

let currentBlur = 0
let targetBlur = 0
let progress = 1
let stepDuration = CONFIG.glowMinSpeed
let startTime = 0
let startBlur = 0
let isGlowing = false

const logo = document.querySelector('.logo')

function animate(timestamp) {
	if (!startTime) startTime = timestamp

	const elapsed = timestamp - startTime
	progress = Math.min(elapsed / stepDuration, 1)

	const ease = isGlowing
		? Math.sin((progress * Math.PI) / 2)
		: 1 - Math.pow(1 - progress, 3)

	currentBlur = startBlur + (targetBlur - startBlur) * ease

	logo.style.setProperty('--glow-blur', `${currentBlur.toFixed(2)}px`)

	if (progress === 1) {
		startBlur = currentBlur
		isGlowing = !isGlowing

		if (isGlowing) {
			targetBlur = getSecureRandom(CONFIG.minGlow, CONFIG.maxGlow)
			stepDuration = getSecureRandom(CONFIG.glowMinSpeed, CONFIG.glowMaxSpeed)
		} else {
			targetBlur = getSecureRandom(CONFIG.minBlur, CONFIG.maxBlur)
			stepDuration = getSecureRandom(CONFIG.fadeMinSpeed, CONFIG.fadeMaxSpeed)
		}
		startTime = timestamp
	}
	requestAnimationFrame(animate)
}

requestAnimationFrame(animate)