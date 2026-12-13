function getCryptoRandomInt(max) {
	if (max <= 1) return 0
	const array = new Uint32Array(1)
	window.crypto.getRandomValues(array)
	return array[0] % max
}

function generateLevel(editorLevel, gridWidth, gridHeight) {
	const occupied = new Set()

	return editorLevel.map(blocks => {
		const minX = Math.min(...blocks.map(b => b.x))
		const minY = Math.min(...blocks.map(b => b.y))

		const localBlocks = blocks.map(b => ({
			dx: b.x - minX,
			dy: b.y - minY
		}))

		const shapeW = Math.max(...localBlocks.map(b => b.dx)) + 1
		const shapeH = Math.max(...localBlocks.map(b => b.dy)) + 1

		let startX = 0
		let startY = 0

		for (let attempt = 0; attempt < 100; attempt++) {
			const randX = getCryptoRandomInt(gridWidth - shapeW + 1)
			const randY = getCryptoRandomInt(gridHeight - shapeH + 1)

			const hasCollision = localBlocks.some(b =>
				occupied.has(`${randX + b.dx},${randY + b.dy}`)
			)

			if (!hasCollision) {
				startX = randX
				startY = randY
				break
			}
		}

		return localBlocks.map(b => {
			const finalX = startX + b.dx
			const finalY = startY + b.dy
			occupied.add(`${finalX},${finalY}`)
			return { x: finalX, y: finalY }
		})
	})
}
export { generateLevel }