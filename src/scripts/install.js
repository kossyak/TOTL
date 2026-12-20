let deferredPrompt = null
let onPromptReady = null

window.addEventListener('beforeinstallprompt', (e) => {
	e.preventDefault()
	deferredPrompt = e
	if (onPromptReady) onPromptReady()
})

export function install() {
	const installBtn = document.getElementById('installBtn')
	if (!installBtn) return () => {}

	const isStandalone =
		window.matchMedia('(display-mode: standalone)').matches ||
		window.navigator.standalone === true

	if (isStandalone) {
		installBtn.hidden = true
		return () => {}
	}

	let canInstall = false
	let currentLevel = 1

	const ua = navigator.userAgent
	const isWindows = /Windows/i.test(ua)
	const isIOS =
		!isWindows &&
		(/iPad|iPhone|iPod/.test(ua) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
		!window.MSStream

	if (isIOS) {
		canInstall = true
		installBtn.classList.add('lock')

		const isSafariOrChromeIOS =
			(/Safari/i.test(ua) && !/YaBrowser|FxiOS|EdgiOS|OPiOS/i.test(ua)) ||
			/CriOS/i.test(ua)

		if (isSafariOrChromeIOS) {
			installBtn.innerHTML = `
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M8.5 9H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1.5"/>
					<polyline points="15.5 6.5 12 3 8.5 6.5"/>
					<line x1="12" y1="3" x2="12" y2="15"/>
				</svg>Add to Home Screen<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<rect x="3" y="3" width="18" height="18" rx="4" ry="4"/>
					<line x1="12" y1="8" x2="12" y2="16"/>
					<line x1="8" y1="12" x2="16" y2="12"/>
				</svg>`
		} else {
			installBtn.textContent = 'Open in Safari to Install'
		}
	}

	function updateVisibility() {
		installBtn.hidden = !(canInstall && currentLevel > 1)
	}

	function activateAndroidPrompt() {
		canInstall = true
		installBtn.textContent = 'Install App'
		installBtn.classList.remove('lock')
		updateVisibility()
	}

	if (deferredPrompt) {
		activateAndroidPrompt()
	} else {
		onPromptReady = activateAndroidPrompt
	}

	installBtn.onclick = async () => {
		if (!deferredPrompt) return
		deferredPrompt.prompt()
		const { outcome } = await deferredPrompt.userChoice

		if (outcome === 'accepted') {
			canInstall = false
			deferredPrompt = null
			onPromptReady = null
			updateVisibility()
		}
	}

	return (num) => {
		currentLevel = num
		updateVisibility()
	}
}