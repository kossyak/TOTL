export async function share(l) {
	const url = window.location.origin + window.location.pathname + (l ? ('?level=' + l) : '')
	const hook = l ? `Can you help me beat Level ${l}? ` : ''
	const description = 'Minimalist logic game with 99 handcrafted levels. No ads, no downloads.'
	const fullMessage = `${hook}${description} ${url}`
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