<script lang="ts">
	import { onDestroy } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { tweened } from 'svelte/motion';

	/**
	 * Score qui défile jusqu'à sa nouvelle valeur. Avec `delta`, l'écart (+30) s'affiche d'abord
	 * un instant à la place du score.
	 */
	export let value: number;
	export let delta = false;

	const shown = tweened(value, { duration: 900, easing: cubicOut });
	let previous = value;
	let diff = 0;
	let changes = 0;
	let announcing = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	$: if (value !== previous) {
		diff = value - previous;
		previous = value;
		changes += 1;
		clearTimeout(timer);
		if (delta) {
			const target = value;
			announcing = true;
			timer = setTimeout(() => {
				announcing = false;
				shown.set(target);
			}, 1300);
		} else {
			shown.set(value);
		}
	}

	onDestroy(() => clearTimeout(timer));
</script>

{#key `${changes}:${announcing}`}
	{#if announcing}
		<span class="num pop gain" class:down={diff < 0}>{diff > 0 ? '+' : '−'}{Math.abs(diff)}</span>
	{:else}
		<span class="num" class:pop={changes > 0}>{Math.round($shown)}</span>
	{/if}
{/key}

<style>
	.num {
		display: inline-block;
	}
	.pop {
		animation: pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1);
	}
	.gain {
		color: #96d7aa;
	}
	.gain.down {
		color: #e79a9a;
	}

	@keyframes pop {
		0% {
			transform: scale(1);
		}
		35% {
			transform: scale(1.3);
		}
		100% {
			transform: scale(1);
		}
	}
</style>
