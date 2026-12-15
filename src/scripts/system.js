const info = document.getElementById('info')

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
		info.showPopover()
	} else {
		info.hidePopover()
	}
}

handleOrientationChange(portraitQuery)
portraitQuery.addEventListener('change', handleOrientationChange)