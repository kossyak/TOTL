export async function share(l) {
	const shareData = {
		title: document.title,
		text: 'Minimalist logic game with 99 handcrafted levels. No ads, no downloads. ' + (l ? `Can you help me beat Level ${l}?` : 'How far can you get?'),
		url: window.location.origin + window.location.pathname + (l ? ('?level=' + l) : '')
	}
	console.log(shareData)
	if (navigator.share) {
		try {
			await navigator.share(shareData)
		} catch {}
	} else {
		try {
			await navigator.clipboard.writeText(shareData.url)
		} catch {}
	}
}