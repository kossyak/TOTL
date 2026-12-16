export async function share() {
	const url = window.location.origin + window.location.pathname
	const hook = 'Minimalist logic game with 99 handcrafted levels. No ads, no downloads.'
	const fullMessage = `${hook} ${url}`
	if (navigator.share) {
		try {
			await navigator.share({
				title: document.title,
				text: fullMessage
			})
		} catch {}
	} else {
		try {
			await navigator.clipboard.writeText(fullMessage)
		} catch {}
	}
}