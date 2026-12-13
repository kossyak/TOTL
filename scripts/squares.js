export function squares() {
	const squares = [
		document.getElementById('square1'),
		document.getElementById('square2'),
		document.getElementById('square3')
	]
	let current = 0
	function animateSquares() {
		squares.forEach(square => square.classList.remove('hidden'))
		squares[current].classList.add('hidden')
		current = (current + 1) % squares.length
	}
	setInterval(animateSquares, 1000)
}