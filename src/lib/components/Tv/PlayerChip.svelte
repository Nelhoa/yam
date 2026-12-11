<script lang="ts">
	/** Pastille aux couleurs du joueur, avec son initiale. */
	export let name: string;
	export let color: string;
	/** Diamètre, en unité CSS (ex. « 5vh ») */
	export let size = '5vh';

	$: initial = (name.trim()[0] ?? '?').toUpperCase();
</script>

<span class="chip" style="--c: {color}; --s: {size};">{initial}</span>

<style>
	.chip {
		display: inline-flex;
		width: var(--s);
		height: var(--s);
		flex: none;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		border: calc(var(--s) * 0.06) solid rgba(255, 255, 255, 0.8);
		border-radius: 50%;
		background: var(--c);
		font-size: calc(var(--s) * 0.46);
		font-weight: 700;
		line-height: 1;
		color: #fff;
	}
</style>
