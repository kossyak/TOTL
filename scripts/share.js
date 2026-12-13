export async function share(l) {
	const url = window.location.origin + window.location.pathname + (l ? ('?level=' + l) : '')
	const text = 'Minimalist logic game with 99 handcrafted levels. No ads, no downloads. ' +
		(l ? `Can you help me beat Level ${l}?` : 'How far can you get?');
	const fullMessage = `${text} ${url}`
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