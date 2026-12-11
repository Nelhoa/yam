import { sveltekit } from '@sveltejs/kit/vite';
import type { UserConfig } from 'vite';

// Cloudflare Pages définit NODE_OPTIONS=--use-openssl-ca, option refusée par les Worker
// threads que SvelteKit lance pendant le build (fork.js copie process.env).
if (process.env.NODE_OPTIONS?.includes('--use-openssl-ca')) {
	process.env.NODE_OPTIONS = process.env.NODE_OPTIONS.replace('--use-openssl-ca', '').trim();
}

const config: UserConfig = {
	plugins: [sveltekit()],
	ssr: {
		noExternal: ['chart.js']
	}
};

export default config;
