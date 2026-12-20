import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
	base: './',
	plugins: [
		VitePWA({
			registerType: 'autoUpdate',
			includeAssets: ['assets/logo.svg', 'assets/apple-touch-icon.png', 'assets/icon512.png'],
			manifest: {
				name: 'TOTL | Minimalist Logic Game',
				short_name: 'TOTL',
				start_url: './',
				scope: './',
				display: 'standalone',
				orientation: 'landscape',
				background_color: '#000000',
				theme_color: '#000000',
				icons: [
					{
						src: 'assets/icon192.png',
						sizes: '192x192',
						type: 'image/png',
						purpose: 'any'
					},
					{
						src: 'assets/icon512.png',
						sizes: '512x512',
						type: 'image/png',
						purpose: 'any'
					},
					{
						src: 'assets/icon512.png',
						sizes: '512x512',
						type: 'image/png',
						purpose: 'maskable'
					}
				]
			}
		})
	]
})