export function install() {
	const installBtn = document.getElementById('installBtn')
	if (!installBtn) return () => {}

	const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
	if (isStandalone) {
		installBtn.hidden = true
		return () => {}
	}

	let deferredPrompt = null
	let canInstall = false
	let currentLevel = 1

	const isIOS = (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !window.MSStream

	if (isIOS) {
		canInstall = true
		installBtn.textContent = 'Install: Tap Share → Add to Home Screen'
		installBtn.classList.add('lock')
	}

	function updateVisibility() {
		installBtn.hidden = !(canInstall && currentLevel > 1)
	}

	window.addEventListener('beforeinstallprompt', (e) => {
		e.preventDefault()
		deferredPrompt = e
		canInstall = true
		updateVisibility()
	})

	installBtn.onclick = async () => {
		if (!deferredPrompt) return

		deferredPrompt.prompt()
		const { outcome } = await deferredPrompt.userChoice
		if (outcome === 'accepted') {
			canInstall = false
			updateVisibility()
		}
		deferredPrompt = null
	}

	return (num) => {
		currentLevel = num
		updateVisibility()
	}
}