import { StarrySky } from './sky.js'
import { GridGame } from './grid.js'
import { generateLevel } from './generateLevel.js'
import levels from '../levels.json' with { type: 'json' }
import { delay } from './delay.js'
import { numbers } from './numbers.js'
import { squares } from './squares.js'
import { calculateSize } from './calculateSize.js'
import { SoundHaptic } from './sound.js'
import { share } from './share.js'
import { screen } from './screen.js'
import './logoEffect.js'
import './system.js'
import { checkLevelUrl } from './checkLevelUrl.js'
import { install } from './install.js'
import { SpaceAmbientEngine } from './ambient.js'

const menuBtn = document.getElementById('menuBtn')
const soundBtn = document.getElementById('soundBtn')
const musicBtn = document.getElementById('musicBtn')
const playBtn = document.getElementById('playBtn')
const hintBtn = document.getElementById('hintBtn')
const hint = document.getElementById('hint')
const shareBtn = document.getElementById('shareBtn')
const nextBtn = document.getElementById('nextBtn')
const levelNumber = document.querySelector('.level-number')
const dialogLevelNumber = document.querySelector('.dialog-level-number')
const gridContainer = document.getElementById('grid')
const dialog = document.querySelector('dialog')

const ambient = new SpaceAmbientEngine()
const sound = new SoundHaptic()

const initAmbient = async () => {
	await ambient.start()
	if (ambient.isPlaying) {
		window.removeEventListener('pointerdown', initAmbient)
		window.removeEventListener('keydown', initAmbient)
	}
}

const size = calculateSize()
let { numUrl, clearLevel } = checkLevelUrl(levels.length - 1)
const numbersUpdate = numbers(size)
const showScreen = screen()
const updateInstallLevel = install()

squares()


let isStart = true

const next = () => {
	gridContainer.classList.add('win')
	if (numUrl) {
		return
	}
	num++
	if (num === levels.length) {
		num = 1
	}
	localStorage.setItem('level', num)
	dialogLevelNumber.textContent = num
	updateInstallLevel(num)
	dialog.showModal()
	delay(800).then(() => sound.playWin())
}

const generate = (n) => {
	delay(300).then(() => {
		sound.playSpawn()
		gridContainer.classList.remove('win')
		const nextMatrix = generateLevel(levels[n], params.w, params.h)
		const nextSolution = levels[n]
		game.loadLevel(nextMatrix, nextSolution)
	})
}

nextBtn.onclick = () => {
	dialog.close()
	delay(300).then(() => {
		levelNumber.textContent = num
		numbersUpdate(num)
		generate(num)
	})
}


const params = { x: 5, y: 2, w: 15, h: 9, s: size, next, debug: true }

const game = new GridGame(gridContainer.firstElementChild, params, sound)
window.addEventListener('resize', () => {
	const s = calculateSize()
	game.setCellSize(s)
})

new StarrySky('#sky', 1)

let num = Number(localStorage.getItem('level') || 0)
levelNumber.textContent = num
updateInstallLevel(num)

if (numUrl) {
	window.addEventListener('pointerdown', initAmbient)
	document.body.classList.add('hint-mode')
	numbersUpdate(numUrl)
	generate(numUrl)
	showScreen('game')
	if (!sound.isMuted) {
		ambient.start()
	}
} else {
	showScreen('menu')
}

playBtn.onclick = () => {
	if (!localStorage.getItem('level')) {
		levelNumber.textContent = num
		numbersUpdate(num)
		generate(num)
		localStorage.setItem('level', num)
	}
	if (numUrl || isStart) {
		numbersUpdate(num)
		generate(num)
	}
	showScreen('game')
	if (!ambient.isMuted) {
		ambient.start()
	}
}

menuBtn.onclick = () => {
	ambient.pause()
	document.body.classList.remove('hint-mode')
	isStart = !!numUrl
	numUrl = null
	clearLevel()
	showScreen('menu')
}


soundBtn.classList.toggle('on', !sound.isMuted)
soundBtn.onclick = () => {
	const isMuted = sound.toggleMute()
	soundBtn.classList.toggle('on', !isMuted)
}

musicBtn.classList.toggle('on', !ambient.isMuted)
musicBtn.onclick = () => {
	const isMuted = ambient.toggleMute()
	musicBtn.classList.toggle('on', !isMuted)
}

shareBtn.onclick = () => share()
hintBtn.onclick = () => {
	const url = window.location.origin + window.location.pathname + ('?level=' + num)
	const hook = `Can you help me beat Level ${num}?`
	hint.firstElementChild.textContent = `${hook} ${url}`
	hint.style.setProperty('--width',hint.firstElementChild.offsetWidth + 'px')
}
hint.onclick = () => {
	navigator.clipboard
		.writeText(hint.firstElementChild.textContent)
		.then(() => {
			hint.firstElementChild.textContent = 'Copied'
		})
		.catch((err) => console.error('Failed to copy:', err))
		.finally(async () => {
			hint.classList.add('hint-close')
			await delay(800)
			hint.hidePopover()
			hint.classList.remove('hint-close')
		})
}