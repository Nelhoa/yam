<script lang="ts">
	import { startTv, stopTv, tvStatus, TV_PATH } from '$lib/models/tv-cast';
	import { cn } from '$lib/utils/cn';

	function toggle() {
		if ($tvStatus === 'connected') stopTv();
		else if ($tvStatus === 'idle') startTv();
		// Navigateur sans Presentation API (iPhone, Firefox…) : on ouvre la vue TV dans un onglet
		else if ($tvStatus === 'unsupported') window.open(TV_PATH, '_blank');
	}
</script>

<button
	class={cn(
		'rounded px-3 py-[1px] transition-colors',
		$tvStatus === 'connected' ? 'bg-green-600' : 'bg-black/20'
	)}
	disabled={$tvStatus === 'connecting'}
	on:click={toggle}
	title={$tvStatus === 'unsupported'
		? 'Caster non disponible sur ce navigateur : ouvre la vue TV dans un onglet'
		: 'Afficher la partie sur un Chromecast'}
>
	{#if $tvStatus === 'connected'}
		📺 Sur la TV ✕
	{:else if $tvStatus === 'connecting'}
		📺 Connexion…
	{:else}
		📺 TV
	{/if}
</button>
