class GridGame {
	constructor(gridContainer, params = {}) {
		if (!gridContainer) {
			throw new Error('GridGame: gridContainer is required');
		}
		this.grid = gridContainer;
		this.size = Math.floor(params.s ?? 40);
		this.gridWidth = params.w ?? 15;
		this.gridHeight = params.h ?? 9;
		this.next = typeof params.next === 'function' ? params.next : null;
		this.debug = Boolean(params.debug);
		this.touchOffsetCells = params.touchOffsetCells ?? 0.3;
		this.touchHitRadius = params.touchHitRadius ?? 14;
		this.win = false;
		this.winArea = {
			cornerX: params.x ?? 5,
			cornerY: params.y ?? 2,
			width: params.areaWidth ?? 5,
			height: params.areaHeight ?? 5
		};

		this.shapes = [];
		this.solution = null;
		this.dragShape = null;
		this.ghostEl = null;
		this.isDragging = false;

		this.startX = 0;
		this.startY = 0;
		this.startPxX = 0;
		this.startPxY = 0;
		this.targetLeft = 0;
		this.targetTop = 0;
		this.touchOffsetPx = 0;
		this.lastMoveX = 0;
		this.lastMoveY = 0;
		this.lastGhostX = null;
		this.lastGhostY = null;

		this.animationFrame = null;
		this.activePointerId = null;
		this.level = [];
		this.partLevel = [];
		this.abortController = new AbortController();

		this.initGrid();
		this.initEvents();
	}

	/**
	 * Обновляет размер ячейки (вызывать из родителя при resize вместо пересоздания класса)
	 */
	setCellSize(newSize) {
		const parsedSize = Math.floor(newSize);
		if (!parsedSize || parsedSize <= 0 || parsedSize === this.size) {
			return;
		}

		const oldSize = this.size;
		this.size = parsedSize;

		// Обновляем размеры контейнера сетки и ячеек
		this.setSize(this.grid, this.gridWidth * this.size, this.gridHeight * this.size);
		const cells = this.grid.querySelectorAll('.cell');
		cells.forEach(cell => this.setSize(cell, this.size, this.size));

		// Пересчитываем размеры и координаты всех фигур
		this.shapes.forEach(shape => {
			if (!shape.el) return;

			const maxX = Math.max(...shape.blocks.map(b => b.dx)) + 1;
			const maxY = Math.max(...shape.blocks.map(b => b.dy)) + 1;
			const widthPx = maxX * this.size;
			const heightPx = maxY * this.size;

			this.setSize(shape.el, widthPx, heightPx);

			// Обновляем SVG внутри фигуры
			const svg = shape.el.querySelector('svg');
			if (svg) {
				svg.setAttribute('width', widthPx);
				svg.setAttribute('height', heightPx);
				const rects = svg.querySelectorAll('rect');
				shape.blocks.forEach((block, idx) => {
					if (rects[idx]) {
						rects[idx].setAttribute('x', block.dx * this.size);
						rects[idx].setAttribute('y', block.dy * this.size);
						rects[idx].setAttribute('width', this.size);
						rects[idx].setAttribute('height', this.size);
					}
				});
			}

			if (shape === this.dragShape && this.isDragging) {
				// Если ресайз произошел прямо во время перетаскивания, масштабируем текущие координаты
				const ratio = this.size / oldSize;
				this.startPxX = Math.round(this.startPxX * ratio);
				this.startPxY = Math.round(this.startPxY * ratio);
				this.targetLeft = Math.round(this.targetLeft * ratio);
				this.targetTop = Math.round(this.targetTop * ratio);
				this.touchOffsetPx = Math.round(this.touchOffsetPx * ratio);

				this.setTranslatePosition(shape.el, this.targetLeft, this.targetTop, 1.04);

				if (this.ghostEl) {
					this.setSize(this.ghostEl, widthPx, heightPx);
					const ghostSvg = this.ghostEl.querySelector('svg');
					if (ghostSvg) {
						ghostSvg.setAttribute('width', widthPx);
						ghostSvg.setAttribute('height', heightPx);
						const ghostRects = ghostSvg.querySelectorAll('rect');
						shape.blocks.forEach((block, idx) => {
							if (ghostRects[idx]) {
								ghostRects[idx].setAttribute('x', block.dx * this.size);
								ghostRects[idx].setAttribute('y', block.dy * this.size);
								ghostRects[idx].setAttribute('width', this.size);
								ghostRects[idx].setAttribute('height', this.size);
							}
						});
					}
					this.updateGhostPreview(this.targetLeft, this.targetTop);
				}
			} else {
				this.setTranslatePosition(shape.el, shape.x * this.size, shape.y * this.size, 1);
			}
		});
	}

	loadLevel(matrix, solution = null) {
		if (!Array.isArray(matrix)) {
			throw new Error('GridGame.loadLevel: matrix must be an array');
		}
		this.win = false;
		this.resetDragState();
		this.clearShapes();
		this.solution = solution;
		this.shapes = matrix
			.filter(blocks => Array.isArray(blocks) && blocks.length > 0)
			.map((blocks, index) => this.createShapeObject(blocks, index));
		this.renderShapes();
	}

	resetDragState() {
		if (this.animationFrame) {
			cancelAnimationFrame(this.animationFrame);
			this.animationFrame = null;
		}
		if (this.ghostEl) {
			this.ghostEl.remove();
			this.ghostEl = null;
		}
		if (this.dragShape?.el) {
			this.dragShape.el.style.transition = '';
		}
		this.dragShape = null;
		this.isDragging = false;
		this.activePointerId = null;
		this.touchOffsetPx = 0;
		this.lastMoveX = 0;
		this.lastMoveY = 0;
		this.lastGhostX = null;
		this.lastGhostY = null;
	}

	/**
	 * Полная очистка слушателей при размонтировании компонента в родителе
	 */
	destroy() {
		this.resetDragState();
		this.abortController.abort();
		this.grid.innerHTML = '';
	}

	clearShapes() {
		const existingShapes = this.grid.querySelectorAll('.shape-container, .shape-ghost');
		existingShapes.forEach(el => el.remove());
		this.shapes = [];
	}

	createShapeObject(blocks, index) {
		const minX = Math.min(...blocks.map(b => b.x));
		const minY = Math.min(...blocks.map(b => b.y));
		const localBlocks = blocks.map(b => ({ dx: b.x - minX, dy: b.y - minY }));
		return {
			id: index,
			x: minX,
			y: minY,
			oldX: minX,
			oldY: minY,
			color: blocks[0]?.color || '#ffffff',
			blocks: localBlocks,
			el: null
		};
	}

	initGrid() {
		this.grid.innerHTML = '';
		this.grid.style.touchAction = 'none';
		this.grid.style.userSelect = 'none';
		this.setSize(this.grid, this.gridWidth * this.size, this.gridHeight * this.size);

		const fragment = document.createDocumentFragment();
		for (let i = 0; i < this.gridWidth * this.gridHeight; i++) {
			const cell = document.createElement('div');
			cell.className = 'cell';
			this.setSize(cell, this.size, this.size);

			if (this.debug) {
				const x = i % this.gridWidth;
				const y = Math.floor(i / this.gridWidth);
				cell.addEventListener('click', () => {
					const index = this.partLevel.findIndex(item => item.x === x && item.y === y);
					if (index === -1) {
						this.partLevel.push({ x, y, cell });
					} else {
						this.partLevel.splice(index, 1);
					}
					cell.classList.toggle('active');
				});
			}
			fragment.append(cell);
		}
		this.grid.append(fragment);
	}

	createShapeSvg(shape, widthPx, heightPx, rectClass = 'shape-rect', fillColor = null, isGhost = false) {
		const svgNS = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS(svgNS, 'svg');
		svg.setAttribute('width', widthPx);
		svg.setAttribute('height', heightPx);
		svg.style.display = 'block';
		svg.style.touchAction = 'none';
		svg.style.overflow = 'visible';
		svg.style.pointerEvents = 'none';

		shape.blocks.forEach(block => {
			const rect = document.createElementNS(svgNS, 'rect');
			rect.setAttribute('class', rectClass);
			rect.setAttribute('x', block.dx * this.size);
			rect.setAttribute('y', block.dy * this.size);
			rect.setAttribute('width', this.size);
			rect.setAttribute('height', this.size);
			rect.style.pointerEvents = isGhost ? 'none' : 'auto';

			if (fillColor) {
				rect.setAttribute('fill', fillColor);
				rect.setAttribute('stroke', fillColor);
				rect.setAttribute('stroke-width', '1.5');
			}
			svg.appendChild(rect);
		});
		return svg;
	}

	renderShapes() {
		const fragment = document.createDocumentFragment();
		this.shapes.forEach(shape => {
			const container = document.createElement('div');
			container.className = 'shape-container';
			container.style.touchAction = 'none';
			container.style.pointerEvents = 'none';

			const maxX = Math.max(...shape.blocks.map(b => b.dx)) + 1;
			const maxY = Math.max(...shape.blocks.map(b => b.dy)) + 1;
			const widthPx = maxX * this.size;
			const heightPx = maxY * this.size;

			this.setSize(container, widthPx, heightPx);
			this.setTranslatePosition(container, shape.x * this.size, shape.y * this.size);

			const svg = this.createShapeSvg(shape, widthPx, heightPx, 'shape-rect', shape.color, false);
			container.appendChild(svg);
			shape.el = container;
			fragment.append(container);
		});
		this.grid.append(fragment);
	}

	createGhost(shape) {
		if (this.ghostEl) {
			this.ghostEl.remove();
		}
		const ghost = document.createElement('div');
		ghost.className = 'shape-ghost';
		ghost.style.pointerEvents = 'none';
		ghost.style.touchAction = 'none';

		const widthPx = parseInt(shape.el.style.width, 10);
		const heightPx = parseInt(shape.el.style.height, 10);
		this.setSize(ghost, widthPx, heightPx);
		this.setTranslatePosition(ghost, shape.x * this.size, shape.y * this.size);

		const svg = this.createShapeSvg(shape, widthPx, heightPx, 'ghost-rect', shape.color, true);
		ghost.appendChild(svg);
		this.grid.append(ghost);
		this.ghostEl = ghost;
		this.lastGhostX = shape.x;
		this.lastGhostY = shape.y;
	}

	findShapeAtPoint(clientX, clientY, isTouch) {
		const clickedElement = document.elementFromPoint(clientX, clientY);
		if (clickedElement && clickedElement.classList.contains('shape-rect')) {
			const container = clickedElement.closest('.shape-container');
			const exactShape = this.shapes.find(s => s.el === container);
			if (exactShape) {
				return exactShape;
			}
		}

		if (!isTouch || this.touchHitRadius <= 0) {
			return null;
		}

		const gridRect = this.grid.getBoundingClientRect();
		const localX = clientX - gridRect.left;
		const localY = clientY - gridRect.top;
		let closestShape = null;
		let minDistanceSq = this.touchHitRadius * this.touchHitRadius;

		for (const shape of this.shapes) {
			for (const block of shape.blocks) {
				const blockLeft = (shape.x + block.dx) * this.size;
				const blockTop = (shape.y + block.dy) * this.size;
				const blockRight = blockLeft + this.size;
				const blockBottom = blockTop + this.size;

				const closestX = Math.max(blockLeft, Math.min(localX, blockRight));
				const closestY = Math.max(blockTop, Math.min(localY, blockBottom));
				const dx = localX - closestX;
				const dy = localY - closestY;
				const distSq = dx * dx + dy * dy;

				if (distSq <= minDistanceSq) {
					minDistanceSq = distSq;
					closestShape = shape;
				}
			}
		}
		return closestShape;
	}

	onStartDrag(event, shape) {
		if (this.isDragging || !shape) return;
		event.preventDefault();
		event.stopPropagation();

		this.dragShape = shape;
		this.isDragging = true;
		this.activePointerId = event.pointerId ?? null;

		const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen';
		this.touchOffsetPx = isTouch ? Math.round(this.size * this.touchOffsetCells) : 0;

		this.startX = Math.round(event.clientX);
		this.startY = Math.round(event.clientY);
		this.lastMoveX = this.startX;
		this.lastMoveY = this.startY;

		this.startPxX = shape.x * this.size;
		this.startPxY = Math.max(0, shape.y * this.size - this.touchOffsetPx);
		this.targetLeft = this.startPxX;
		this.targetTop = this.startPxY;

		shape.oldX = shape.x;
		shape.oldY = shape.y;

		this.shapes.forEach(s => {
			if (s.el) s.el.style.zIndex = '1';
		});
		shape.el.style.zIndex = '10';
		shape.el.style.transition = 'none';

		this.setTranslatePosition(shape.el, this.startPxX, this.startPxY, 1.04);
		this.createGhost(shape);
		this.updateGhostPreview(this.startPxX, this.startPxY);
		this.triggerHaptic(8);
	}

	getClampedGridCoords(shape, leftPx, topPx) {
		const rawX = Math.round(leftPx / this.size);
		const rawY = Math.round(topPx / this.size);
		const maxX = this.gridWidth - Math.max(...shape.blocks.map(b => b.dx)) - 1;
		const maxY = this.gridHeight - Math.max(...shape.blocks.map(b => b.dy)) - 1;
		return {
			x: Math.max(0, Math.min(rawX, maxX)),
			y: Math.max(0, Math.min(rawY, maxY))
		};
	}

	isPositionValid(targetShape, testX, testY) {
		const maxX = this.gridWidth - Math.max(...targetShape.blocks.map(b => b.dx)) - 1;
		const maxY = this.gridHeight - Math.max(...targetShape.blocks.map(b => b.dy)) - 1;
		if (testX < 0 || testX > maxX || testY < 0 || testY > maxY) {
			return false;
		}

		const occupied = new Set();
		for (const otherShape of this.shapes) {
			if (otherShape === targetShape) continue;
			for (const block of otherShape.blocks) {
				occupied.add(`${otherShape.x + block.dx},${otherShape.y + block.dy}`);
			}
		}

		for (const block of targetShape.blocks) {
			const key = `${testX + block.dx},${testY + block.dy}`;
			if (occupied.has(key)) {
				return false;
			}
		}
		return true;
	}

	findBestPosition(shape, leftPx, topPx) {
		const { x: targetX, y: targetY } = this.getClampedGridCoords(shape, leftPx, topPx);
		if (this.isPositionValid(shape, targetX, targetY)) {
			return { x: targetX, y: targetY };
		}

		const candidates = [
			{ x: targetX, y: targetY - 1 },
			{ x: targetX, y: targetY + 1 },
			{ x: targetX - 1, y: targetY },
			{ x: targetX + 1, y: targetY },
			{ x: targetX - 1, y: targetY - 1 },
			{ x: targetX + 1, y: targetY - 1 },
			{ x: targetX - 1, y: targetY + 1 },
			{ x: targetX + 1, y: targetY + 1 }
		];

		let bestPos = null;
		let minDistanceSq = Infinity;

		for (const pos of candidates) {
			if (this.isPositionValid(shape, pos.x, pos.y)) {
				const dx = pos.x * this.size - leftPx;
				const dy = pos.y * this.size - topPx;
				const distSq = dx * dx + dy * dy;
				if (distSq < minDistanceSq && distSq <= (this.size * 1.15) ** 2) {
					minDistanceSq = distSq;
					bestPos = pos;
				}
			}
		}
		return bestPos;
	}

	updateGhostPreview(leftPx, topPx) {
		if (!this.dragShape || !this.ghostEl) return;
		const bestPos = this.findBestPosition(this.dragShape, leftPx, topPx);
		if (bestPos) {
			this.ghostEl.style.opacity = '0.28';
			this.setTranslatePosition(this.ghostEl, bestPos.x * this.size, bestPos.y * this.size);
			if (bestPos.x !== this.lastGhostX || bestPos.y !== this.lastGhostY) {
				this.lastGhostX = bestPos.x;
				this.lastGhostY = bestPos.y;
				this.triggerHaptic(4);
			}
		} else {
			this.ghostEl.style.opacity = '0';
			this.lastGhostX = null;
			this.lastGhostY = null;
		}
	}

	triggerHaptic(duration = 6) {
		if (
			typeof navigator !== 'undefined' &&
			typeof navigator.vibrate === 'function' &&
			(!navigator.userActivation || navigator.userActivation.hasBeenActive)
		) {
			try {
				navigator.vibrate(duration)
			} catch (_) {
			}
		}
	}

	initEvents() {
		const { signal } = this.abortController;

		if (this.debug) {
			document.addEventListener('keydown', (event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					this.partLevel.forEach(part => {
						part.cell.classList.toggle('lock');
						delete part.cell;
					});
					this.level.push(this.partLevel);
					this.partLevel = [];
					console.log(JSON.stringify(this.level));
				}
				if (event.key === '0') {
					this.grid.classList.toggle('editor');
				}
			}, { signal });
		}

		const handlePointerDown = (event) => {
			if (this.isDragging || this.win) return;
			if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') {
				return;
			}
			const isTouch = event.pointerType === 'touch' || event.pointerType === 'pen';
			const targetShape = this.findShapeAtPoint(event.clientX, event.clientY, isTouch);
			if (targetShape) {
				this.onStartDrag(event, targetShape);
			}
		};

		const handlePointerMove = (event) => {
			if (!this.dragShape || !this.isDragging) return;
			if (this.activePointerId !== null && event.pointerId !== this.activePointerId) return;
			event.preventDefault();

			const currentX = Math.round(event.clientX);
			const currentY = Math.round(event.clientY);
			if (currentX === this.lastMoveX && currentY === this.lastMoveY) {
				return;
			}
			this.lastMoveX = currentX;
			this.lastMoveY = currentY;

			const left = this.startPxX + (currentX - this.startX);
			const top = this.startPxY + (currentY - this.startY);
			const widthPx = parseInt(this.dragShape.el.style.width, 10) || 0;
			const heightPx = parseInt(this.dragShape.el.style.height, 10) || 0;

			this.targetLeft = Math.max(0, Math.min(left, this.gridWidth * this.size - widthPx));
			this.targetTop = Math.max(0, Math.min(top, this.gridHeight * this.size - heightPx));

			if (!this.animationFrame) {
				this.animationFrame = requestAnimationFrame(() => {
					if (this.dragShape?.el) {
						this.setTranslatePosition(this.dragShape.el, this.targetLeft, this.targetTop, 1.04);
						this.updateGhostPreview(this.targetLeft, this.targetTop);
					}
					this.animationFrame = null;
				});
			}
		};

		const handlePointerUp = (event) => {
			if (!this.dragShape || !this.isDragging) return;
			if (this.activePointerId !== null && event.pointerId !== this.activePointerId) return;
			event.preventDefault();

			if (this.animationFrame) {
				cancelAnimationFrame(this.animationFrame);
				this.animationFrame = null;
			}

			const shape = this.dragShape;
			const bestPos = this.findBestPosition(shape, this.targetLeft, this.targetTop);

			if (bestPos) {
				shape.x = bestPos.x;
				shape.y = bestPos.y;
				this.triggerHaptic(10);
			} else {
				shape.x = shape.oldX;
				shape.y = shape.oldY;
			}

			shape.el.style.transition = '';
			this.setTranslatePosition(shape.el, shape.x * this.size, shape.y * this.size, 1);
			shape.el.style.zIndex = '2';

			this.resetDragState();

			if (this.checkAllShapesPlaced() && this.next) {
				const res = this.next()
				this.win = !res
			}
		};

		this.grid.addEventListener('pointerdown', handlePointerDown, { signal, passive: false });
		document.addEventListener('pointermove', handlePointerMove, { signal, passive: false });
		document.addEventListener('pointerup', handlePointerUp, { signal, passive: false });
		document.addEventListener('pointercancel', handlePointerUp, { signal, passive: false });
		document.addEventListener('contextmenu', (event) => {
			if (this.isDragging) {
				event.preventDefault();
			}
		}, { signal });
	}

	setTranslatePosition(element, left, top, scale = 1) {
		const strictLeft = Math.round(left);
		const strictTop = Math.round(top);
		element.style.transform = scale === 1
			? `translate3d(${strictLeft}px, ${strictTop}px, 0)`
			: `translate3d(${strictLeft}px, ${strictTop}px, 0) scale(${scale})`;
	}

	setSize(element, width, height) {
		element.style.width = `${width}px`;
		element.style.height = `${height}px`;
	}

	checkAllShapesPlaced() {
		const { cornerX, cornerY, width: areaWidth, height: areaHeight } = this.winArea;
		const occupied = new Set();
		for (const shape of this.shapes) {
			for (const block of shape.blocks) {
				const x = shape.x + block.dx;
				const y = shape.y + block.dy;
				if (x >= cornerX && x < cornerX + areaWidth && y >= cornerY && y < cornerY + areaHeight) {
					occupied.add(`${x},${y}`);
				}
			}
		}
		return occupied.size === areaWidth * areaHeight;
	}
}

export { GridGame };
