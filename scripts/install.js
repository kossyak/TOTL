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

	const ua = navigator.userAgent
	const isWindows = /Windows/i.test(ua)
	const isIOS = !isWindows && (
		/iPad|iPhone|iPod/.test(ua) ||
		(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
	) && !window.MSStream

	if (isIOS) {
		canInstall = true
		installBtn.textContent = 'Share → Add to Home Screen'
		installBtn.classList.add('lock')
	}

	function updateVisibility() {
		installBtn.hidden = !(canInstall && currentLevel > 1)
	}

	window.addEventListener('beforeinstallprompt', (e) => {
		e.preventDefault()
		deferredPrompt = e
		canInstall = true

		installBtn.textContent = 'Install App'
		installBtn.classList.remove('lock')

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