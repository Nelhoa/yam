<script lang="ts">
	import {
		canCast,
		connectCode,
		disconnectTv,
		normalizeCode,
		realtimeEnabled,
		startCast,
		tvCode,
		tvStatus
	} from '$lib/models/tv-cast';
	import { cn } from '$lib/utils/cn';
	import { fade, fly } from 'svelte/transition';

	let open = false;
	let code = '';
	let input: HTMLInputElement;

	$: connected = $tvStatus === 'connected';
	$: if (connected) open = false;

	function toggle() {
		if (connected || $tvStatus === 'connecting') return disconnectTv();
		open = !open;
		code = '';
		if (open) setTimeout(() => input?.focus(), 50);
	}

	function submit() {
		if (normalizeCode(code).length === 4) connectCode(code);
	}

	function cast() {
		open = false;
		startCast();
	}
</script>

<div class="relative">
	<button
		class={cn(
			'rounded px-3 py-[1px] transition-colors',
			connected ? 'bg-green-600' : $tvStatus === 'error' ? 'bg-orange-600' : 'bg-black/20'
		)}
		on:click={toggle}
	>
		{#if connected}
			📺 {$tvCode ?? 'TV'} ✕
		{:else if $tvStatus === 'connecting'}
			📺 Connexion… ✕
		{:else}
			📺 TV
		{/if}
	</button>

	{#if open}
		<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
		<div class="fixed inset-0 z-40" on:click={() => (open = false)} transition:fade={{ duration: 100 }}></div>
		<div
			class="absolute bottom-[calc(100%+10px)] left-1/2 z-50 w-[260px] -translate-x-1/2 rounded-lg border border-white/10 bg-black/70 p-4 text-white shadow-2xl backdrop-blur"
			transition:fly={{ y: 10, duration: 150 }}
		>
			{#if realtimeEnabled}
				<div class="text-sm font-semibold">Code affiché sur la TV</div>
				<div class="mt-1 text-xs text-white/60">Ouvre le-yams.com/tv sur la télé</div>
				<form class="mt-3 flex gap-2" on:submit|preventDefault={submit}>
					<input
						bind:this={input}
						bind:value={code}
						maxlength="4"
						autocapitalize="characters"
						autocomplete="off"
						placeholder="ABCD"
						class="w-full min-w-0 rounded bg-white/10 px-2 py-1 text-center font-poppins text-xl font-bold uppercase tracking-[0.3em] outline-none placeholder:text-white/20 focus:bg-white/20"
					/>
					<button
						class="shrink-0 rounded bg-green-600 px-3 font-semibold disabled:opacity-40"
						disabled={normalizeCode(code).length !== 4}>OK</button
					>
				</form>
			{/if}
			{#if canCast}
				<button
					class={cn('w-full rounded bg-white/10 py-1 text-sm', realtimeEnabled && 'mt-3')}
					on:click={cast}>Caster sur un Chromecast</button
				>
			{/if}
			{#if !realtimeEnabled && !canCast}
				<div class="text-sm">Affichage TV indisponible sur ce navigateur.</div>
			{/if}
			{#if $tvStatus === 'error'}
				<div class="mt-2 text-xs text-orange-300">La connexion a échoué, réessaie.</div>
			{/if}
		</div>
	{/if}
</div>
