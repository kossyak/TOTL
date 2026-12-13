const WIDTH = 5;
const HEIGHT = 5;

const sharedGrid = [];
const solverGrid = [];
for (let y = 0; y < HEIGHT; y++) {
	sharedGrid.push(new Array(WIDTH).fill(0));
	solverGrid.push(new Array(WIDTH).fill(false));
}

let sharedUsedShapes = [];
const neighborsBuffer = [];
const dirs = [{x: 1, y: 0}, {x: -1, y: 0}, {x: 0, y: 1}, {x: 0, y: -1}];

let currentSeed = 123456789;

function prng() {
	let t = currentSeed += 0x6D2B79F5;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clearGrid(matrix, value) {
	for (let y = 0; y < HEIGHT; y++) {
		for (let x = 0; x < WIDTH; x++) {
			matrix[y][x] = value;
		}
	}
}

function shuffle(array) {
	for (let i = array.length - 1; i > 0; i--) {
		const j = Math.floor(prng() * (i + 1));
		const temp = array[i];
		array[i] = array[j];
		array[j] = temp;
	}
	return array;
}

function generateTargetSizes(difficulty, anchorType) {
	const sizes = [];
	let remaining = 25;

	let minSize = 3;
	let maxSize = 5;
	if (difficulty === 0) { minSize = 5; maxSize = 7; }
	if (difficulty === 1) { minSize = 4; maxSize = 5; }
	if (difficulty === 2) { minSize = 2; maxSize = 4; }

	if (anchorType === 1) {
		const giant = Math.floor(prng() * 2) + 7;
		sizes.push(giant);
		remaining -= giant;
		minSize = Math.max(2, minSize - 1);
		maxSize = Math.max(3, maxSize - 1);
	} else if (anchorType === 2) {
		minSize = 2;
		maxSize = 3;
	}

	while (remaining > 0) {
		if (remaining <= maxSize) {
			if (remaining >= minSize) {
				sizes.push(remaining);
				remaining = 0;
			} else {
				if (sizes.length > 0) {
					const idx = Math.floor(prng() * sizes.length);
					const limit = (anchorType === 2) ? 3 : 8;
					if (sizes[idx] + remaining <= limit) {
						sizes[idx] += remaining;
						remaining = 0;
					} else { return null; }
				} else { return null; }
			}
		} else {
			const size = Math.floor(prng() * (maxSize - minSize + 1)) + minSize;
			sizes.push(size);
			remaining -= size;
		}
	}

	return shuffle(sizes);
}

function validateSymmetry(shapes, symmetryType) {
	if (symmetryType === 0) return true;

	const sizeCounts = {};
	for (let i = 0; i < shapes.length; i++) {
		const len = shapes[i].length;
		sizeCounts[len] = (sizeCounts[len] || 0) + 1;
	}

	const counts = Object.values(sizeCounts);

	if (symmetryType === 1) {
		return counts.some(function(c) { return c >= 2; });
	}

	if (symmetryType === 2) {
		return counts.some(function(c) { return c >= 3; });
	}

	return true;
}

function buildGeometryByConfig(sizes) {
	clearGrid(sharedGrid, 0);
	const shapes = [];
	let currentShapeId = 1;

	for (let s = 0; s < sizes.length; s++) {
		const targetSize = sizes[s];
		const shapeCells = [];

		let startCell = null;
		for (let y = 0; y < HEIGHT; y++) {
			for (let x = 0; x < WIDTH; x++) {
				if (sharedGrid[y][x] === 0) {
					startCell = {x: x, y: y};
					break;
				}
			}
			if (startCell) break;
		}

		if (!startCell) return null;

		sharedGrid[startCell.y][startCell.x] = currentShapeId;
		shapeCells.push(startCell);

		while (shapeCells.length < targetSize) {
			neighborsBuffer.length = 0;

			for (let i = 0; i < shapeCells.length; i++) {
				const cell = shapeCells[i];
				for (let d = 0; d < 4; d++) {
					const nx = cell.x + dirs[d].x;
					const ny = cell.y + dirs[d].y;
					if (nx >= 0 && nx < WIDTH && ny >= 0 && ny < HEIGHT && sharedGrid[ny][nx] === 0) {
						let alreadyIn = false;
						for (let b = 0; b < neighborsBuffer.length; b++) {
							if (neighborsBuffer[b].x === nx && neighborsBuffer[b].y === ny) {
								alreadyIn = true;
								break;
							}
						}
						if (!alreadyIn) {
							neighborsBuffer.push({x: nx, y: ny});
						}
					}
				}
			}

			if (neighborsBuffer.length === 0) return null;

			const randN = neighborsBuffer[Math.floor(prng() * neighborsBuffer.length)];
			sharedGrid[randN.y][randN.x] = currentShapeId;
			shapeCells.push(randN);
		}

		let minX = WIDTH;
		let minY = HEIGHT;
		for (let i = 0; i < shapeCells.length; i++) {
			if (shapeCells[i].x < minX) minX = shapeCells[i].x;
			if (shapeCells[i].y < minY) minY = shapeCells[i].y;
		}

		const normalized = [];
		for (let i = 0; i < shapeCells.length; i++) {
			normalized.push({
				x: shapeCells[i].x - minX,
				y: shapeCells[i].y - minY,
				origX: minX,
				origY: minY
			});
		}

		shapes.push(normalized);
		currentShapeId++;
	}
	return shapes;
}

function countSolutions(shapes) {
	let solutionsCount = 0;
	clearGrid(solverGrid, false);

	if (sharedUsedShapes.length !== shapes.length) {
		sharedUsedShapes = new Array(shapes.length).fill(false);
	} else {
		sharedUsedShapes.fill(false);
	}

	function canPlace(shape, startX, startY) {
		for (let i = 0; i < shape.length; i++) {
			const tx = startX + shape[i].x;
			const ty = startY + shape[i].y;
			if (tx < 0 || tx >= WIDTH || ty < 0 || ty >= HEIGHT || solverGrid[ty][tx]) return false;
		}
		return true;
	}

	function place(shape, startX, startY, val) {
		for (let i = 0; i < shape.length; i++) {
			solverGrid[startY + shape[i].y][startX + shape[i].x] = val;
		}
	}

	function solve() {
		if (solutionsCount > 1) return;

		let fx = -1;
		let fy = -1;
		for (let y = 0; y < HEIGHT; y++) {
			for (let x = 0; x < WIDTH; x++) {
				if (!solverGrid[y][x]) { fx = x; fy = y; break; }
			}
			if (fx !== -1) break;
		}

		if (fx === -1) { solutionsCount++; return; }

		for (let i = 0; i < shapes.length; i++) {
			if (sharedUsedShapes[i]) continue;
			const shape = shapes[i];

			for (let j = 0; j < shape.length; j++) {
				const startX = fx - shape[j].x;
				const startY = fy - shape[j].y;
				if (canPlace(shape, startX, startY)) {
					place(shape, startX, startY, true);
					sharedUsedShapes[i] = true;
					solve();
					place(shape, startX, startY, false);
					sharedUsedShapes[i] = false;
				}
			}
		}
	}

	solve();
	return solutionsCount;
}

function processLevelResult(shapes, cornerX, cornerY) {
	const shiftedShapes = [];
	const solutionCoords = [];

	for (let i = 0; i < shapes.length; i++) {
		const shape = shapes[i];
		const absoluteBlocks = [];

		solutionCoords.push({
			x: shape[0].origX,
			y: shape[0].origY
		});

		for (let j = 0; j < shape.length; j++) {
			absoluteBlocks.push({
				x: cornerX + shape[j].x,
				y: cornerY + shape[j].y
			});
		}
		shiftedShapes.push(absoluteBlocks);
	}

	return {
		shapes: shiftedShapes,
		solution: solutionCoords
	};
}

self.onmessage = function(e) {
	const cfg = e.data;
	let attempts = 0;

	const cornerX = cfg.corner_x !== undefined ? cfg.corner_x : 0;
	const cornerY = cfg.corner_y !== undefined ? cfg.corner_y : 0;

	currentSeed = cfg.user_seed;

	while (true) {
		attempts++;

		const targetSizes = generateTargetSizes(cfg.difficulty, cfg.anchor_type);
		if (!targetSizes) continue;

		const shapes = buildGeometryByConfig(targetSizes);
		if (!shapes) continue;

		if (!validateSymmetry(shapes, cfg.symmetry_type)) continue;

		const shuffledShapes = shuffle([].concat(shapes));
		const solutions = countSolutions(shuffledShapes);

		if (solutions === 1) {
			const result = processLevelResult(shuffledShapes, cornerX, cornerY);
			self.postMessage({
				shapes: result.shapes,
				solution: result.solution,
				attempts: attempts
			});
			break;
		}
	}
};
