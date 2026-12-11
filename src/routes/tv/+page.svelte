<script lang="ts">
	import { onMount } from 'svelte';
	import { flip } from 'svelte/animate';
	import { fly, fade } from 'svelte/transition';
	import { cn } from '$lib/utils/cn';
	import {
		openTvChannel,
		randomCode,
		realtimeEnabled,
		type PresentationConnectionLike,
		type TvMessage,
		type TvPlayer,
		type TvState
	} from '$lib/models/tv-cast';

	let state: TvState = null;
	let connected = false;
	let code: string | undefined;
	let isCastReceiver = false;

	function apply(message: TvMessage) {
		if (message?.type === 'state') state = message.state;
	}

	onMount(() => {
		// 1. Ouverte par le Chromecast via la Presentation API
		type Receiver = {
			connectionList: Promise<{
				connections: PresentationConnectionLike[];
				onconnectionavailable: ((e: { connection: PresentationConnectionLike }) => void) | null;
			}>;
		};
		const receiver = (navigator as unknown as { presentation?: { receiver?: Receiver } })
			.presentation?.receiver;
		const handle = (conn: PresentationConnectionLike) => {
			connected = true;
			conn.onmessage = (e) => apply(JSON.parse(e.data));
			conn.onclose = conn.onterminate = () => (connected = false);
			try {
				conn.send(JSON.stringify({ type: 'hello' }));
			} catch {
				/* le contrôleur renverra l'état à la connexion */
			}
		};
		isCastReceiver = !!receiver;
		receiver?.connectionList.then((list) => {
			list.connections.forEach(handle);
			list.onconnectionavailable = (e) => handle(e.connection);
		});

		// 2. Ouverte dans un autre onglet du même navigateur (test sans Chromecast)
		const bc = 'BroadcastChannel' in window ? new BroadcastChannel('yam-tv') : undefined;
		if (bc) {
			bc.onmessage = (e) => {
				connected = true;
				apply(e.data);
			};
			bc.postMessage({ type: 'hello' } satisfies TvMessage);
		}
		// 3. Code à saisir sur le téléphone, messages via Supabase Realtime
		let remote: ReturnType<typeof openTvChannel> | undefined;
		if (realtimeEnabled && !receiver) {
			code = localStorage.getItem('yam-tv-screen-code') ?? randomCode();
			localStorage.setItem('yam-tv-screen-code', code);
			const onRemote = (msg: TvMessage) => {
				if (msg?.type === 'state') connected = true;
				apply(msg);
			};
			remote = openTvChannel(code, onRemote, (status) => {
				// Demande l'état complet à chaque (re)connexion
				if (status === 'connected') remote?.send({ type: 'hello' });
			});
		}

		return () => {
			bc?.close();
			remote?.close();
		};
	});

	// Classement avec ex aequo (1, 2, 2, 4…)
	type Ranked = TvPlayer & { rank: number };
	$: ranking = [...(state?.players ?? [])]
		.sort((a, b) => b.score - a.score)
		.map((p, i, arr) => ({ ...p, rank: arr.findIndex((o) => o.score === p.score) + 1 })) as Ranked[];
	$: podium = [ranking[1], ranking[0], ranking[2]].filter(Boolean) as Ranked[];
	$: others = ranking.slice(3);
	$: leaderScore = ranking[0]?.score ?? 0;

	const medals = ['🥇', '🥈', '🥉'];
	// Hauteur relative des marches (en % de l'espace libre sous les noms)
	const podiumHeights: Record<number, number> = { 1: 100, 2: 72, 3: 50 };
	const stepHeight = (rank: number) => podiumHeights[rank] ?? 35;

	// Lignes à plat : cases + sous-total par groupe
	type Row =
		| { kind: 'cell'; g: number; r: number; name: string; zebra: number }
		| { kind: 'subtotal'; g: number; name: string };
	$: rows = (state?.groups ?? []).flatMap((group, g) => [
		...group.rows.map((name, r) => ({ kind: 'cell', g, r, name, zebra: r % 2 }) as Row),
		{ kind: 'subtotal', g, name: group.name } as Row
	]);
	$: playerCount = state?.players.length ?? 0;
	const zebra = ['rgba(255,255,255,0.06)', 'rgba(0,0,0,0.15)'];
</script>

<svelte:head>
	<title>Yams · TV</title>
</svelte:head>

<div
	class="yamBackground fixed inset-0 overflow-hidden bg-red-800 bg-cover font-poppins text-white"
	style="font-size: 1.6vh;"
>
	{#if !state || state.players.length === 0}
		<div class="flex h-full flex-col items-center justify-center gap-[3vh]" in:fade>
			<img
				src="https://cdn-icons-png.flaticon.com/512/8027/8027947.png"
				alt="Logo du yam"
				class="w-[18vh] animate-bounce drop-shadow"
			/>
			<div class="text-[6vh] font-bold">Cosquer’Yams !</div>
			{#if code && !connected}
				<div class="mt-[2vh] text-center text-[2.8vh] text-white/70">
					Sur le téléphone : <b>📺 TV</b>, puis saisis le code
				</div>
				<div
					class="rounded-[2vh] bg-black/25 px-[4vh] py-[1.5vh] text-[14vh] font-black leading-none tracking-[0.15em] shadow-2xl"
				>
					{code}
				</div>
			{:else}
				<div class="text-[2.6vh] text-white/60">
					{connected ? 'En attente des joueurs…' : 'En attente de la partie…'}
				</div>
			{/if}
		</div>
	{:else}
		<div class="grid h-full grid-cols-[minmax(0,62fr)_minmax(0,38fr)] gap-[3vw] px-[4vw] py-[4vh]">
			<!-- GRILLE -->
			<div
				class="grid min-h-0 overflow-hidden rounded-[1.4vh] bg-black/10 shadow-2xl"
				style={`grid-template-columns: minmax(0, 1.5fr) repeat(${playerCount}, minmax(0, 1fr)); grid-template-rows: auto repeat(${rows.length}, minmax(0, 1fr));`}
			>
				<!-- En-tête -->
				<div class="flex items-end px-[1vw] pb-[1vh] text-[2.4vh] font-bold leading-tight">
					{state.title}
				</div>
				{#each state.players as player (player.id)}
					{@const isLeader = player.score === leaderScore && leaderScore > 0}
					<div class="flex min-w-0 flex-col items-center justify-end gap-[0.6vh] px-[0.3vw] py-[1vh]">
						<div class="h-[2.6vh] text-[2.4vh] leading-none">{isLeader ? '👑' : ''}</div>
						{#key player.score}
							<div
								class={cn(
									'rounded-[0.8vh] px-[0.8vw] py-[0.4vh] text-[3vh] font-bold leading-none',
									isLeader ? 'bg-yellow-400 text-red-900' : 'bg-black/20'
								)}
								in:fly={{ y: 15 }}
							>
								{player.score}
							</div>
						{/key}
						<div
							class="w-full truncate text-center text-[2.1vh] font-semibold"
							style="text-shadow: 1px 1px 2px rgba(0,0,0,50%);"
						>
							{player.name}
						</div>
					</div>
				{/each}

				<!-- Lignes -->
				{#each rows as row}
					{#if row.kind === 'cell'}
						<div
							class="flex min-h-0 items-center truncate border-b border-r border-black/[.15] px-[1vw] text-[2.1vh] font-semibold"
							style={`background-color: ${zebra[row.zebra]}`}
						>
							{row.name}
						</div>
						{#each state.players as player (player.id)}
							{@const cell = player.groups[row.g]?.cells[row.r]}
							<div
								class="flex min-h-0 items-center justify-center border-b border-r border-black/[.15]"
								style={`background-color: ${zebra[row.zebra]}`}
							>
								{#if cell}
									{#key `${cell.score}-${cell.done}`}
										<div in:fly={{ y: 12 }} class="flex items-center justify-center">
											{#if cell.done && cell.score > 0}
												<span
													class={cn(
														'text-[2.6vh] font-bold',
														!cell.editable && 'text-green-400'
													)}
													style="text-shadow: 1px 1px 2px rgba(0,0,0,70%);"
												>
													{cell.score}
												</span>
											{:else if cell.editable && !cell.done}
												<span
													class="block h-[1.4vh] w-[1.4vh] rounded-full border border-green-400/60 bg-green-700/50"
												></span>
											{:else if cell.editable}
												<span class="text-[2.2vh] font-bold opacity-30">✕</span>
											{/if}
										</div>
									{/key}
								{/if}
							</div>
						{/each}
					{:else}
						<div class="flex min-h-0 items-center truncate px-[1vw] text-[1.6vh] text-white/40">
							{row.name}
						</div>
						{#each state.players as player (player.id)}
							{@const subtotal = player.groups[row.g]?.subtotal ?? 0}
							<div class="flex min-h-0 items-center justify-center text-[2vh] font-semibold text-white/50">
								{subtotal > 0 ? subtotal : ''}
							</div>
						{/each}
					{/if}
				{/each}
			</div>

			<!-- PODIUM + CLASSEMENT -->
			<div
				class="grid min-h-0 gap-[3vh]"
				style={`grid-template-rows: auto minmax(0, 60fr)${
					others.length ? ` minmax(0, ${Math.min(others.length * 10, 45)}fr)` : ''
				};`}
			>
				<div class="text-center text-[4.5vh] font-bold leading-none drop-shadow">Classement</div>

				<div class="flex min-h-0 items-end justify-center gap-[1vw]">
					{#each podium as player (player.id)}
						<div
							class="flex h-full w-1/3 min-w-0 flex-col items-center"
							animate:flip={{ duration: 600 }}
						>
							<div style={`flex: ${100 - stepHeight(player.rank)} 1 0`}></div>
							<div class="text-[5.5vh] leading-none">{medals[player.rank - 1] ?? ''}</div>
							<div
								class="mt-[0.8vh] w-full truncate text-center text-[2.8vh] font-bold"
								style="text-shadow: 1px 1px 3px rgba(0,0,0,60%);"
							>
								{player.name}
							</div>
							{#key player.score}
								<div class="text-[4vh] font-bold leading-tight" in:fly={{ y: 15 }}>
									{player.score}
								</div>
							{/key}
							<div
								class={cn(
									'mt-[1vh] flex w-full flex-col items-center justify-start rounded-t-[1.2vh] pt-[2vh] shadow-2xl transition-all duration-700',
									player.rank === 1
										? 'bg-gradient-to-b from-yellow-300 to-yellow-600 text-red-900'
										: player.rank === 2
										? 'bg-gradient-to-b from-gray-100 to-gray-400 text-red-900'
										: player.rank === 3
										? 'bg-gradient-to-b from-orange-300 to-orange-700 text-red-950'
										: 'bg-black/20'
								)}
								style={`flex: ${stepHeight(player.rank)} 1 0; min-height: 0;`}
							>
								<div class="text-[7vh] font-black leading-none opacity-80">{player.rank}</div>
								<div class="mt-auto w-[80%] pb-[2vh]">
									<div class="h-[0.8vh] overflow-hidden rounded-full bg-black/20">
										<div
											class="h-full rounded-full bg-white/70 transition-all duration-700"
											style={`width: ${Math.round(player.progress * 100)}%`}
										></div>
									</div>
								</div>
							</div>
						</div>
					{/each}
				</div>

				{#if others.length > 0}
					<div class="flex min-h-0 flex-col justify-start gap-[1vh]">
						{#each others as player (player.id)}
							<div
								class="flex max-h-[7vh] min-h-0 flex-1 items-center gap-[1vw] overflow-hidden rounded-[1vh] bg-black/20 px-[1.2vw]"
								animate:flip={{ duration: 600 }}
							>
								<div class="w-[3vh] text-[2.6vh] font-bold text-white/60">{player.rank}</div>
								<div class="flex-1 truncate text-[2.4vh] font-semibold">{player.name}</div>
								{#key player.score}
									<div class="text-[2.8vh] font-bold" in:fly={{ y: 10 }}>{player.score}</div>
								{/key}
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}
	{#if code && state && state.players.length > 0}
		<div class="absolute bottom-[1vh] right-[1.5vw] text-[1.6vh] font-semibold text-white/40">
			📺 {code}
		</div>
	{/if}
</div>
