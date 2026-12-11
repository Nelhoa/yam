<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import {
		openTvChannel,
		randomCode,
		realtimeEnabled,
		type PresentationConnectionLike,
		type TvMessage
	} from '$lib/models/tv-cast';
	import { createDemo } from '$lib/models/tv-demo';
	import {
		PLAYER_COLORS,
		diffStates,
		eventDuration,
		isFinished,
		normalizeState,
		rankPlayers,
		sameGame,
		type Mood,
		type TvEvent,
		type TvGame
	} from '$lib/models/tv-events';
	import DiceMascot from '$lib/components/Tv/DiceMascot.svelte';
	import TvBoard from '$lib/components/Tv/TvBoard.svelte';
	import TvEventBanner from '$lib/components/Tv/TvEventBanner.svelte';
	import TvFireworks from '$lib/components/Tv/TvFireworks.svelte';
	import TvJournal, { type JournalEntry } from '$lib/components/Tv/TvJournal.svelte';
	import TvRanking from '$lib/components/Tv/TvRanking.svelte';

	let game: TvGame | null = null;
	let connected = false;
	let code: string | undefined;
	let demo = false;

	// ---------- Le spectacle : bandeaux, effets, journal ----------

	type Shown = TvEvent & { uid: number };
	let uid = 0;
	let queue: Shown[] = [];
	let current: Shown | null = null;
	let journal: JournalEntry[] = [];
	let recent: Record<string, Mood> = {};
	let moves: Record<number, number> = {};
	let fx: TvFireworks | undefined;
	/** Change à chaque nouvelle partie : la table est alors redessinée de zéro */
	let gameKey = 0;

	const timers = new Set<ReturnType<typeof setTimeout>>();
	function later(fn: () => void, ms: number) {
		const timer = setTimeout(() => {
			timers.delete(timer);
			fn();
		}, ms);
		timers.add(timer);
	}

	function resetShow() {
		timers.forEach(clearTimeout);
		timers.clear();
		fx?.stop();
		queue = [];
		current = null;
		journal = [];
		recent = {};
		moves = {};
		gameKey += 1;
	}

	/** Nouvel état complet de la partie : on en déduit ce qui vient de se passer. */
	function show(next: TvGame | null) {
		const events = diffStates(game, next);
		if (!sameGame(game, next)) resetShow();
		else if (game && next) trackRankMoves(game, next);
		game = next;
		events.forEach(announce);
	}

	function trackRankMoves(before: TvGame, after: TvGame) {
		if (!before.players.some((p) => p.score > 0)) return;
		const oldRanks = new Map(rankPlayers(before.players).map((p) => [p.id, p.rank]));
		const changed: Record<number, number> = {};
		for (const player of rankPlayers(after.players)) {
			const old = oldRanks.get(player.id);
			if (old !== undefined && old !== player.rank) changed[player.id] = old - player.rank;
		}
		const ids = Object.keys(changed).map(Number);
		if (!ids.length) return;
		moves = { ...moves, ...changed };
		later(() => {
			moves = Object.fromEntries(Object.entries(moves).filter(([id]) => !ids.includes(Number(id))));
		}, 8000);
	}

	const ICONS: Record<Mood, string> = {
		jackpot: '🎆',
		great: '🔥',
		good: '👍',
		meh: '😐',
		sad: '😭'
	};

	function announce(event: TvEvent) {
		const shown: Shown = { ...event, uid: ++uid };
		let entry: JournalEntry;
		if (event.kind === 'score') {
			if (event.cell) flashCell(`${event.playerId}:${event.cell.g}:${event.cell.r}`, event.mood);
			const bonuses = event.bonuses.map((b) => ` · ${b.name} +${b.score}`).join('');
			entry = {
				uid: shown.uid,
				icon: ICONS[event.mood],
				player: event.player,
				color: colors[event.playerId] ?? '#888',
				text: event.row + bonuses,
				points: event.mood === 'sad' ? '✕' : `+${event.score}`,
				tone: event.mood === 'sad' ? 'bad' : event.mood === 'meh' ? 'neutral' : 'good'
			};
		} else if (event.kind === 'lead') {
			entry = {
				uid: shown.uid,
				icon: '👑',
				player: event.player,
				color: colors[event.playerId] ?? '#888',
				text: 'prend la tête',
				points: String(event.score),
				tone: 'good'
			};
		} else {
			const winner = event.winners[0];
			entry = {
				uid: shown.uid,
				icon: '🏆',
				player: event.winners.map((w) => w.name).join(' & '),
				color: (winner && colors[winner.id]) ?? '#888',
				text: 'victoire !',
				points: String(event.score),
				tone: 'good'
			};
		}
		journal = [entry, ...journal].slice(0, 3);
		// Si les coups s'enchaînent plus vite que les bandeaux, on ne garde que les plus récents
		queue = [...queue, shown].slice(-4);
		play();
	}

	function flashCell(key: string, mood: Mood) {
		recent = { ...recent, [key]: mood };
		later(() => {
			recent = Object.fromEntries(Object.entries(recent).filter(([k]) => k !== key));
		}, 6500);
	}

	function play() {
		if (current || !queue.length) return;
		const [next, ...rest] = queue;
		if (!next) return;
		queue = rest;
		current = next;
		celebrate(next);
		const hurry = rest.length > 1 ? 0.65 : 1;
		later(
			() => {
				current = null;
				later(play, 450);
			},
			eventDuration(next) * hurry
		);
	}

	function celebrate(event: Shown) {
		if (!fx) return;
		if (event.kind === 'final') return fx.finale(11000);
		if (event.kind === 'lead') {
			fx.confetti(90, true);
			fx.fireworks(2, 500, true);
		} else if (event.mood === 'jackpot') {
			fx.fireworks(12, 4800);
			fx.confetti(140, true);
		} else if (event.mood === 'great') {
			fx.fireworks(5, 1500);
		} else if (event.mood === 'good') {
			fx.confetti(70);
		} else if (event.mood === 'sad') {
			fx.rain(80, 2600);
		}
	}

	// ---------- Réception de la partie ----------

	function receive(message: TvMessage) {
		if (message?.type !== 'state') return;
		connected = true;
		show(normalizeState(message.state));
	}

	onMount(() => {
		// Démo : le-yams.com/tv?demo joue une partie fictive pour voir les animations
		demo = new URLSearchParams(location.search).has('demo');
		if (demo) {
			connected = true;
			const stopDemo = createDemo(show);
			return () => {
				stopDemo();
				resetShow();
			};
		}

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
			conn.onmessage = (e) => receive(JSON.parse(e.data));
			conn.onclose = conn.onterminate = () => (connected = false);
			try {
				conn.send(JSON.stringify({ type: 'hello' }));
			} catch {
				/* le contrôleur renverra l'état à la connexion */
			}
		};
		receiver?.connectionList.then((list) => {
			list.connections.forEach(handle);
			list.onconnectionavailable = (e) => handle(e.connection);
		});

		// 2. Ouverte dans un autre onglet du même navigateur (test sans Chromecast)
		const bc = 'BroadcastChannel' in window ? new BroadcastChannel('yam-tv') : undefined;
		if (bc) {
			bc.onmessage = (e) => receive(e.data);
			bc.postMessage({ type: 'hello' } satisfies TvMessage);
		}

		// 3. Code à saisir sur le téléphone, messages via Supabase Realtime
		let remote: ReturnType<typeof openTvChannel> | undefined;
		if (realtimeEnabled && !receiver) {
			code = localStorage.getItem('yam-tv-screen-code') ?? randomCode();
			localStorage.setItem('yam-tv-screen-code', code);
			remote = openTvChannel(code, receive, (status) => {
				// Demande l'état complet à chaque (re)connexion
				if (status === 'connected') remote?.send({ type: 'hello' });
			});
		}

		return () => {
			bc?.close();
			remote?.close();
			resetShow();
		};
	});

	// ---------- Affichage ----------

	$: players = game?.players ?? [];
	$: colors = Object.fromEntries(
		players.map((p, i) => [p.id, PLAYER_COLORS[i % PLAYER_COLORS.length] ?? '#888'])
	) as Record<number, string>;
	$: ranking = rankPlayers(players);
	$: finished = isFinished(game);

	// La grille s'élargit avec le nombre de joueurs, le podium prend le reste
	$: boardShare = Math.min(63, 34 + players.length * 7.5);
	// Le journal laisse sa place à la liste des joueurs hors podium
	$: others = Math.max(0, players.length - 3);
	$: journalSize = others === 0 ? 3 : others <= 2 ? 2 : others <= 4 ? 1 : 0;

	const FACES = { jackpot: 'wow', great: 'happy', good: 'happy', meh: 'meh', sad: 'sad' } as const;
	let face: 'idle' | 'happy' | 'wow' | 'meh' | 'sad' = 'idle';
	$: face = !current ? 'idle' : current.kind === 'score' ? FACES[current.mood] : 'happy';
	$: spotlight =
		!!current &&
		(current.kind === 'final' || (current.kind === 'score' && current.mood === 'jackpot'));
</script>

<svelte:head>
	<title>Yams · TV</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link href="https://fonts.googleapis.com/css2?family=Lilita+One&display=swap" rel="stylesheet" />
</svelte:head>

<div class="tv">
	{#if game && players.length}
		<header class="topbar">
			<div class="brand">
				<span class="logo"><DiceMascot mood={face} /></span>
				<span class="title">Cosquer’Yams</span>
				<span class="pill mode">{game.title}</span>
			</div>
			{#if code}
				<span class="pill">📺 {code}</span>
			{/if}
		</header>

		<main
			class="table"
			style="grid-template-columns: minmax(0, {boardShare}fr) minmax(0, {100 - boardShare}fr);"
		>
			{#key gameKey}
				<TvBoard {game} {ranking} {colors} {recent} />
				<aside class="side">
					<TvRanking {ranking} {colors} {moves} {finished} />
					{#if journalSize}
						<TvJournal entries={journal} size={journalSize} />
					{/if}
				</aside>
			{/key}
		</main>
	{:else}
		<div class="lobby" in:fade>
			<span class="lobby-mascot"><DiceMascot mood="idle" /></span>
			<h1 class="lobby-title">Cosquer’Yams</h1>
			{#if code && !connected}
				<p class="hint">Sur le téléphone, touche <b>📺 TV</b> puis saisis ce code</p>
				<div class="tiles">
					{#each code.split('') as letter}
						<span class="tile">{letter}</span>
					{/each}
				</div>
			{:else}
				<p class="hint">
					{connected ? 'La table est prête… en attente des joueurs' : 'En attente de la partie…'}
				</p>
				{#if code}<span class="pill">📺 {code}</span>{/if}
			{/if}
		</div>
	{/if}

	{#if spotlight}
		<div class="dim" transition:fade={{ duration: 400 }}></div>
	{/if}
	<div class="fx"><TvFireworks bind:this={fx} /></div>
	<div class="stage">
		{#if current}
			{#key current.uid}
				<TvEventBanner event={current} {colors} />
			{/key}
		{/if}
	</div>
	<div class="frame"></div>
</div>

<style>
	.tv {
		--gold: #f6c453;
		--cream: #fff4d6;
		--display: 'Lilita One', 'Poppins', sans-serif;
		position: fixed;
		inset: 0;
		overflow: hidden;
		/* Lampe au-dessus de la table, bords dans la pénombre, feutrine */
		background: radial-gradient(
				ellipse 75% 65% at 50% 40%,
				rgba(255, 233, 160, 0.22),
				rgba(255, 233, 160, 0) 62%
			),
			radial-gradient(ellipse 120% 110% at 50% 45%, rgba(0, 0, 0, 0) 48%, rgba(0, 0, 0, 0.62) 100%),
			url('/yam-texture.jpg');
		font-family: 'Poppins', sans-serif;
		color: #fff8e7;
	}
	/* Bord en bois de la table, liseré en laiton */
	.frame {
		position: absolute;
		inset: 0;
		z-index: 40;
		border: 1.5vh solid;
		border-image: linear-gradient(
				135deg,
				#7b4a22 0%,
				#4a2913 22%,
				#8b5a2b 45%,
				#55301a 68%,
				#7b4a22 100%
			)
			1;
		box-shadow:
			inset 0 0 0 0.35vh rgba(246, 196, 83, 0.6),
			inset 0 0 5vh 1vh rgba(0, 0, 0, 0.45);
		pointer-events: none;
	}

	.topbar {
		position: absolute;
		top: 3.5vh;
		right: 3.4vw;
		left: 3.4vw;
		display: flex;
		height: 7vh;
		align-items: center;
		justify-content: space-between;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 1vw;
	}
	.logo {
		width: 7.4vh;
		height: 7.4vh;
	}
	.title,
	.lobby-title {
		background: linear-gradient(180deg, #fff3b0 0%, #f6c453 55%, #e0961a 100%);
		-webkit-background-clip: text;
		background-clip: text;
		font-family: var(--display);
		font-weight: 400;
		line-height: 1.1;
		color: transparent;
		filter: drop-shadow(0 0.35vh 0 rgba(60, 30, 5, 0.85))
			drop-shadow(0 0.8vh 1.2vh rgba(0, 0, 0, 0.45));
	}
	.title {
		font-size: 5.2vh;
	}
	.pill {
		border: 0.2vh solid rgba(246, 196, 83, 0.45);
		border-radius: 3vh;
		background: rgba(2, 28, 15, 0.6);
		padding: 0.6vh 1.2vw;
		font-size: 2vh;
		font-weight: 600;
		letter-spacing: 0.06em;
		color: var(--cream);
	}
	.pill.mode {
		margin-left: 0.4vw;
	}

	.table {
		position: absolute;
		top: 12.1vh;
		right: 3.4vw;
		bottom: 3.5vh;
		left: 3.4vw;
		display: grid;
		gap: 2.2vw;
	}
	.side {
		display: flex;
		min-height: 0;
		flex-direction: column;
		gap: 1.8vh;
	}

	/* Écran d'attente */
	.lobby {
		display: flex;
		height: 100%;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2.4vh;
	}
	.lobby-mascot {
		width: 24vh;
		height: 24vh;
	}
	.lobby-title {
		margin: 0;
		font-size: 10vh;
	}
	.hint {
		margin: 0;
		font-size: 3.2vh;
		color: rgba(255, 244, 214, 0.85);
	}
	.hint b {
		color: #fff;
	}
	.tiles {
		display: flex;
		gap: 1.6vh;
		margin-top: 1vh;
	}
	.tile {
		display: grid;
		width: 13vh;
		height: 15vh;
		place-items: center;
		border-radius: 2.2vh;
		background: linear-gradient(180deg, #fffdf6 0%, #ece2ca 100%);
		box-shadow:
			0 1vh 0 #b9aa88,
			0 2.2vh 3.5vh rgba(0, 0, 0, 0.5);
		font-family: var(--display);
		font-size: 10.5vh;
		line-height: 1;
		color: #3a2716;
	}

	/* Effets et bandeaux, au-dessus de la table */
	.dim {
		position: absolute;
		inset: 0;
		z-index: 10;
		background: rgba(0, 0, 0, 0.55);
	}
	.fx {
		position: absolute;
		inset: 0;
		z-index: 20;
		pointer-events: none;
	}
	.stage {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.stage > :global(*) {
		grid-area: 1 / 1;
	}
</style>
