const isStandalone = window.matchMedia('(display-mode: standalone)').matches
	|| window.navigator.standalone === true;

const installBtn = document.getElementById('install-btn');
let deferredPrompt = null;

// Если уже установлено — прячем кнопку навсегда
if (isStandalone) {
	installBtn.style.display = 'none';
}

// 1. Для Android / Chrome / Edge (ловим системное событие установки)
window.addEventListener('beforeinstallprompt', (e) => {
	e.preventDefault();
	deferredPrompt = e;
	installBtn.style.display = 'inline-flex'; // показываем кнопку
});

// 2. Для iOS (Safari не поддерживает beforeinstallprompt, показываем кнопку вручную)
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
if (isIOS && !isStandalone) {
	installBtn.style.display = 'inline-flex';
}

// Обработка нажатия на кнопку Install
installBtn.addEventListener('click', async () => {
	if (deferredPrompt) {
		// На Android сразу вызываем системное окно установки в 1 клик
		deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === 'accepted') {
			installBtn.style.display = 'none';
		}
		deferredPrompt = null;
	} else if (isIOS) {
		// На iOS показываем короткую визуальную подсказку
		showIOSInstallModal();
	}
});