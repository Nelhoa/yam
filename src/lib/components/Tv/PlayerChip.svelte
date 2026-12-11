<script lang="ts">
	/** Jeton de poker aux couleurs du joueur, avec son initiale. */
	export let name: string;
	export let color: string;
	/** Diamètre, en unité CSS (ex. « 5vh ») */
	export let size = '5vh';

	$: initial = (name.trim()[0] ?? '?').toUpperCase();
</script>

<span class="chip" style="--c: {color}; --s: {size};"><span>{initial}</span></span>

<style>
	.chip {
		position: relative;
		display: inline-grid;
		flex: none;
		width: var(--s);
		height: var(--s);
		place-items: center;
		border-radius: 50%;
		background: repeating-conic-gradient(var(--c) 0 22.5deg, #fff8e7 22.5deg 45deg);
		box-shadow:
			0 calc(var(--s) * 0.07) calc(var(--s) * 0.16) rgba(0, 0, 0, 0.5),
			inset 0 0 0 calc(var(--s) * 0.03) rgba(0, 0, 0, 0.28);
	}
	.chip::before {
		content: '';
		position: absolute;
		inset: 15%;
		border-radius: 50%;
		background: var(--c);
		box-shadow:
			inset 0 0 0 calc(var(--s) * 0.035) rgba(255, 248, 231, 0.9),
			inset 0 calc(var(--s) * -0.09) calc(var(--s) * 0.14) rgba(0, 0, 0, 0.28);
	}
	.chip span {
		position: relative;
		font-family: var(--display, sans-serif);
		font-size: calc(var(--s) * 0.44);
		line-height: 1;
		color: #fff;
		text-shadow: 0 calc(var(--s) * 0.03) calc(var(--s) * 0.06) rgba(0, 0, 0, 0.55);
	}
</style>
