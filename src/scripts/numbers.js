import {delay} from './delay.js'

export function numbers(size) {
	const container = document.getElementById('number-display')
	const gap = 8
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
	svg.setAttribute('viewBox', `0 0 ${size * 2 + gap} ${size}`)
	container.appendChild(svg)

	return (n) => {
		const numStr = n.toString().padStart(2, '0')
		delay(300).then(() => {
			svg.innerHTML = ''
			for (let i = 0; i < 2; i++) {
				const digit = numStr[i]
				const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
				use.setAttribute('href', `#digit-${digit}`)
				use.setAttribute('x', i * size + (i * gap))
				use.setAttribute('y', '0')
				use.setAttribute('width', size)
				use.setAttribute('height', size)
				svg.appendChild(use)
			}
		})
		const animationType = 'pop'
		svg.classList.add(`animate-${animationType}`)
		svg.onanimationend = () => svg.classList.remove(`animate-${animationType}`)
	}
}