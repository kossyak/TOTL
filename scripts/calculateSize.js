export function calculateSize() {
	const minViewportSide = Math.min(window.innerWidth, window.innerHeight)
	const s = Math.floor(minViewportSide / 11)
	document.documentElement.style.setProperty('--size', `${s}px`)
	return s
}