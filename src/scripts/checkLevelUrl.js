export function checkLevelUrl(lastNumber) {
	const paramsUrl = new URLSearchParams(window.location.search);
	let numUrl = Number(paramsUrl.get('level'))
	const clearLevel = () => {
		paramsUrl.delete('level');
		const newSearch = paramsUrl.toString() ? `?${paramsUrl.toString()}` : ''
		window.history.replaceState({}, '', window.location.pathname + newSearch)
		numUrl = null
	}
	if (numUrl > lastNumber) clearLevel()
	return {
		numUrl, clearLevel
	}
}