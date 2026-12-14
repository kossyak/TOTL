export function screen() {
	const screens = ['menu', 'game', 'info']
	let currentScreen = 'menu'
	return (name) => {
		if (!name) {
			name = currentScreen
		}
		const prev = document.body.querySelector('section.active')
		if (prev) {
			prev.inert = true
			prev.classList.remove('active')
		}
		const current = document.body.children[screens.indexOf(name)]
		current.inert = false
		current.classList.add('active')
		currentScreen = name
	}
}