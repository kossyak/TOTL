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

const menuBtn = document.getElementById('menuBtn')
const soundBtn = document.getElementById('soundBtn')
const playBtn = document.getElementById('playBtn')
const hintBtn = document.getElementById('hintBtn')
const shareBtn = document.getElementById('shareBtn')
const nextBtn = document.getElementById('nextBtn')
const levelNumber = document.querySelector('.level-number')
const dialogLevelNumber = document.querySelector('.dialog-level-number')
const gridContainer = document.getElementById('grid')
const dialog = document.querySelector('dialog')

const size = calculateSize()
let { numUrl, clearLevel } = checkLevelUrl(levels.length - 1)
const numbersUpdate = numbers(size)
const showScreen = screen()
const updateInstallLevel = install()
const sound = new SoundHaptic()
squares()


let isStart = true

const next = () => {
	gridContainer.classList.add('win')
	if (numUrl) {
		return true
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
	numbersUpdate(numUrl)
	generate(numUrl)
	showScreen('game')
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
}

menuBtn.onclick = () => {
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

shareBtn.onclick = () => share()
hintBtn.onclick = () => share(num)