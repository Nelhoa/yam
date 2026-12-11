<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { tweened } from 'svelte/motion';

	/** Score qui défile jusqu'à sa nouvelle valeur, avec l'écart (+30) qui s'envole à côté. */
	export let value: number;
	export let delta = false;

	const shown = tweened(value, { duration: 900, easing: cubicOut });
	let previous = value;
	let diff = 0;
	let changes = 0;

	$: if (value !== previous) {
		diff = value - previous;
		previous = value;
		changes += 1;
		shown.set(value);
	}
</script>

<span class="score">
	{#key changes}
		<span class="num" class:pop={changes > 0}>{Math.round($shown)}</span>
		{#if delta && changes > 0 && diff !== 0}
			<span class="delta" class:down={diff < 0}>{diff > 0 ? '+' : '−'}{Math.abs(diff)}</span>
		{/if}
	{/key}
</span>

<style>
	.score {
		position: relative;
		display: inline-block;
	}
	.num {
		display: inline-block;
	}
	.pop {
		animation: pop 0.6s cubic-bezier(0.2, 1.6, 0.4, 1);
	}
	.delta {
		position: absolute;
		left: 100%;
		top: -35%;
		margin-left: 0.3em;
		font-size: 0.72em;
		white-space: nowrap;
		color: #ffe07a;
		text-shadow: 0 0.1em 0.25em rgba(0, 0, 0, 0.7);
		animation: rise 2.4s ease-out forwards;
		pointer-events: none;
	}
	.delta.down {
		color: #fca5a5;
	}

	@keyframes pop {
		0% {
			transform: scale(1);
		}
		35% {
			transform: scale(1.35);
		}
		100% {
			transform: scale(1);
		}
	}
	@keyframes rise {
		0% {
			transform: translateY(60%) scale(0.6);
			opacity: 0;
		}
		15% {
			transform: translateY(0) scale(1.15);
			opacity: 1;
		}
		70% {
			transform: translateY(-40%) scale(1);
			opacity: 1;
		}
		100% {
			transform: translateY(-110%) scale(0.9);
			opacity: 0;
		}
	}
</style>
