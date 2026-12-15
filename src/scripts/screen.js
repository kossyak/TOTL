export function screen() {
	const screens = ['menu', 'game']
	let currentScreen = 'menu'
	return (name) => {
		if (!name) {
			name = currentScreen
		}
		const container = document.querySelector('main')
		const prev = container.querySelector('section.active')
		if (prev) {
			prev.inert = true
			prev.classList.remove('active')
		}
		const current = container.children[screens.indexOf(name)]
		current.inert = false
		current.classList.add('active')
		currentScreen = name
	}
}