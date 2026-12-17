import { Floating } from './Floating.js'

const info = document.getElementById('info')
const floating = new Floating(info.firstElementChild, {
	intensity: 10,
	scaleIntensity: 0.003,
	speed: 0.00025
})

function enterFullscreenOnFirstInteraction() {
	const el = document.documentElement
	if (!document.fullscreenElement && !document.webkitFullscreenElement) {
		if (el.requestFullscreen) {
			el.requestFullscreen().catch(() => {})
		} else if (el.webkitRequestFullscreen) {
			el.webkitRequestFullscreen()
		}
	}
}

window.addEventListener('click', enterFullscreenOnFirstInteraction, { once: true })

const portraitQuery = window.matchMedia('(orientation: portrait)')

function handleOrientationChange(e) {
	if (e.matches) {
		info.showPopover()
		floating.start()
	} else {
		info.hidePopover()
		floating.stop()
	}
}

handleOrientationChange(portraitQuery)
portraitQuery.addEventListener('change', handleOrientationChange)