import './logoEffect.js'
import { StarrySky } from './sky.js'
import { GridGame } from './grid.js'
import { generateLevel } from './generateLevel.js'
import levels from '../levels.json' with { type: 'json' }
import { delay } from './delay.js'
import { numbers } from './numbers.js'
import { squares } from './squares.js'
import { calculateSize } from './calculateSize.js'
import { share } from './share.js'
import { screen } from './screen.js'
import './logoEffect.js'
import { checkLevelUrl } from './checkLevelUrl.js'

const menuBtn = document.getElementById('menuBtn')
const soundBtn = document.getElementById('soundBtn')
const playBtn = document.getElementById('playBtn')
const hintBtn = document.getElementById('hintBtn')
const shareBtn = document.getElementById('shareBtn')
const levelNumber = document.querySelector('.level-number')
const gridContainer = document.getElementById('grid')

const size = calculateSize()
let { numUrl, clearLevel } = checkLevelUrl(levels.length - 1)
const numbersUpdate = numbers(size)
const showScreen = screen()
squares()

let isFinal = false

const next = () => {
	if (numUrl) {
		return true
	}
	if (num === levels.length - 1) {
		num = 1
		levelNumber.textContent = num
		localStorage.setItem('level', num)
		isFinal = true
		return true
	}
	delay(500).then(() => {
		gridContainer.classList.add('win')
		num++
		levelNumber.textContent = num
		numbersUpdate(num)
		generate(num)
		localStorage.setItem('level', num)
	})
}
const reset = () => {
	num = 0
	levelNumber.textContent = num
	numbersUpdate(num)
	generate(num)
	localStorage.setItem('level', num)
}

const generate = (n) => {
	delay(300).then(() => {
		gridContainer.classList.remove('win')
		const nextMatrix = generateLevel(levels[n], params.w, params.h)
		const nextSolution = levels[n]
		game.loadLevel(nextMatrix, nextSolution)
	})
}

const params = { x: 5, y: 2, w: 15, h: 9, s: size, next, debug: true }

const game = new GridGame(gridContainer.firstElementChild, params)
window.addEventListener('resize', () => {
	const s = calculateSize()
	game.setCellSize(s)
})

new StarrySky('#sky', 1)

let num = Number(localStorage.getItem('level') || 0)

levelNumber.textContent = num

numbersUpdate(numUrl || num)
generate(numUrl || num)
showScreen(numUrl ? 'game' : 'menu')

playBtn.onclick = () => {
	if (!localStorage.getItem('level')) {
		reset()
	}
	if (numUrl || isFinal) {
		numbersUpdate(num)
		generate(num)
		isFinal = false
	}
	showScreen('game')
}

menuBtn.onclick = () => {
	// numUrl = null
	clearLevel()
	showScreen('menu')
}

soundBtn.onclick = () => {
	soundBtn.classList.toggle('on')
}

shareBtn.onclick = () => share()
hintBtn.onclick = () => share(num)

function enterFullscreenOnFirstInteraction() {
	const el = document.documentElement
	if (!document.fullscreenElement && !document.webkitFullscreenElement) {
		if (el.requestFullscreen) {
			el.requestFullscreen().catch(() => {})
		} else if (el.webkitRequestFullscreen) {
			el.webkitRequestFullscreen()
		}
	}
	window.removeEventListener('click', enterFullscreenOnFirstInteraction)
}

window.addEventListener('click', enterFullscreenOnFirstInteraction, { once: true })

const portraitQuery = window.matchMedia('(orientation: portrait)')

function handleOrientationChange(e) {
	if (e.matches) {
		showScreen('info')
	} else {
		showScreen(numUrl ? 'game' : 'menu')
	}
}

handleOrientationChange(portraitQuery)
portraitQuery.addEventListener('change', handleOrientationChange)