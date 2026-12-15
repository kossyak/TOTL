export function typeText(container, text, onComplete) {
	container.innerHTML = ''
	let currentText = ''
	let index = 0
	let timeoutId = null
	const type = () => {
		if (index < text.length) {
			currentText += text.charAt(index)
			container.textContent = currentText
			index++
			timeoutId = setTimeout(type, 12)
		} else {
			container.textContent = text
			onComplete()
		}
	}
	type()
	return () => {
		if (timeoutId) clearTimeout(timeoutId)
	}
}
