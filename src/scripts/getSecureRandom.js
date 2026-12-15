export function getSecureRandom(min, max) {
	const array = new Uint32Array(1)
	window.crypto.getRandomValues(array)
	const normalized = array[0] / (0xffffffff + 1)
	return min + normalized * (max - min)
}