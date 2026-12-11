<script lang="ts">
	import { onMount } from 'svelte';
	import { version } from '$app/environment';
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
	import { playSound, startSound } from '$lib/models/tv-sound';
	import DiceMascot from '$lib/components/Tv/DiceMascot.svelte';
	import TvBoard from '$lib/components/Tv/TvBoard.svelte';
	import TvEventBanner from '$lib/components/Tv/TvEventBanner.svelte';
	import TvFireworks from '$lib/components/Tv/TvFireworks.svelte';
	import TvJournal, { type JournalEntry } from '$lib/components/Tv/TvJournal.svelte';
	import TvRanking from '$lib/components/Tv/TvRanking.svelte';
	import TvSoundPill from '$lib/components/Tv/TvSoundPill.svelte';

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

	function announce(event: TvEvent) {
		const shown: Shown = { ...event, uid: ++uid };
		let entry: JournalEntry;
		if (event.kind === 'score') {
			if (event.cell) flashCell(`${event.playerId}:${event.cell.g}:${event.cell.r}`, event.mood);
			const bonuses = event.bonuses.map((b) => ` · ${b.name} +${b.score}`).join('');
			entry = {
				uid: shown.uid,
				player: event.player,
				color: colors[event.playerId] ?? '#888',
				text: event.row + bonuses,
				points: event.mood === 'sad' ? '✕' : `+${event.score}`,
				tone: event.mood === 'sad' ? 'bad' : event.mood === 'meh' ? 'neutral' : 'good'
			};
		} else if (event.kind === 'lead') {
			entry = {
				uid: shown.uid,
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

	/** Position à l'écran (0 à 1) → position entre les deux haut-parleurs */
	const stereo = (x: number) => (x - 0.5) * 1.4;

	function celebrate(event: Shown) {
		playSound(event.kind === 'score' ? event.mood : event.kind);
		if (!fx) return;
		if (event.kind === 'final') return fx.finale(11000);
		if (event.kind === 'lead') {
			fx.confetti(50, true);
			fx.fireworks(2, 500, true);
		} else if (event.mood === 'jackpot') {
			fx.fireworks(9, 4800);
			fx.confetti(80, true);
		} else if (event.mood === 'great') {
			fx.fireworks(4, 1500);
		} else if (event.mood === 'good') {
			fx.confetti(40);
		} else if (event.mood === 'sad') {
			fx.rain(60, 2600);
		}
	}

	// ---------- Réception de la partie ----------

	function receive(message: TvMessage) {
		if (message?.type !== 'state') return;
		connected = true;
		show(normalizeState(message.state));
	}

	// ---------- Diagnostic affiché sur l'écran d'attente ----------

	// Le petit script en tête de page (lisible même par un vieux navigateur de télé) affiche
	// le navigateur et la taille d'écran. On y ajoute la date de cette version : si elle
	// n'apparaît pas, c'est que le reste de la page n'a pas pu démarrer sur cet écran.
	type Diag = { add(text: string): void; show(visible: boolean): void; remove(): void };
	const diag = () => (window as unknown as { __tvDiag?: Diag }).__tvDiag;
	let mounted = false;
	$: if (mounted) diag()?.show(!(game && players.length));

	function builtAt() {
		const date = new Date(Number(version));
		if (isNaN(date.getTime())) return version;
		const two = (n: number) => String(n).padStart(2, '0');
		return `${two(date.getDate())}/${two(date.getMonth() + 1)} ${two(date.getHours())}h${two(
			date.getMinutes()
		)}`;
	}

	onMount(() => {
		mounted = true;
		diag()?.add(`version du ${builtAt()}`);
		const stopSound = startSound();

		// Démo : le-yams.com/tv?demo joue une partie fictive pour voir les animations
		demo = new URLSearchParams(location.search).has('demo');
		if (demo) {
			connected = true;
			const stopDemo = createDemo(show);
			return () => {
				stopDemo();
				stopSound();
				resetShow();
				diag()?.remove();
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
			stopSound();
			resetShow();
			diag()?.remove();
		};
	});

	// ---------- Affichage ----------

	$: players = game?.players ?? [];
	$: colors = Object.fromEntries(
		players.map((p, i) => [p.id, PLAYER_COLORS[i % PLAYER_COLORS.length] ?? '#888'])
	) as Record<number, string>;
	$: ranking = rankPlayers(players);
	$: finished = isFinished(game);

	// Le tableau prend toute la hauteur ; sa largeur dépend du nombre de joueurs,
	// sans dépasser 60 % de l'écran. Tailles en vh.
	const BOARD_VH = 94;
	let innerWidth = 1920;
	let innerHeight = 1080;
	$: boardMax = (100 * innerWidth * 0.6) / Math.max(1, innerHeight);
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

<svelte:window bind:innerWidth bind:innerHeight />

<svelte:head>
	<title>Yams · TV</title>
	<script>
		/* Fonctions absentes des navigateurs de télé d'avant 2021 (Chrome 64 à 72) */
		(function () {
			if (typeof globalThis === 'undefined') window.globalThis = window;
			function define(target, name, value) {
				if (target[name]) return;
				Object.defineProperty(target, name, { value: value, writable: true, configurable: true });
			}
			define(Object, 'fromEntries', function (entries) {
				var out = {};
				var list = Array.from(entries);
				for (var i = 0; i < list.length; i++) out[list[i][0]] = list[i][1];
				return out;
			});
			define(Array.prototype, 'flat', function (depth) {
				var left = depth === undefined ? 1 : depth;
				return this.reduce(function (all, item) {
					return all.concat(Array.isArray(item) && left > 0 ? item.flat(left - 1) : [item]);
				}, []);
			});
			define(Array.prototype, 'flatMap', function (fn, self) {
				return this.map(fn, self).flat();
			});
			define(window, 'queueMicrotask', function (fn) {
				Promise.resolve().then(fn);
			});
		})();

		/* Diagnostic, écrit en vieux JavaScript pour tourner partout : navigateur, écran, fluidité. */
		(function () {
			if (window.__tvDiag) return;
			var ua = navigator.userAgent;
			var parts = [];
			var m = /(?:Chrome|CriOS)\/(\d+)/.exec(ua);
			if (m) parts.push('Chrome ' + m[1]);
			else if ((m = /Firefox\/(\d+)/.exec(ua))) parts.push('Firefox ' + m[1]);
			else if ((m = /Version\/(\d+).*Safari/.exec(ua))) parts.push('Safari ' + m[1]);
			else parts.push('navigateur inconnu');
			var kinds = [
				[/Web0S|webOS/i, 'webOS'],
				[/Tizen/i, 'Tizen'],
				[/CrKey/i, 'Chromecast'],
				[/Android/i, 'Android'],
				[/SMART-TV|SmartTV|NetCast/i, 'Smart TV'],
				[/Windows/i, 'Windows'],
				[/Mac OS/i, 'Mac']
			];
			for (var i = 0; i < kinds.length; i++) {
				if (kinds[i][0].test(ua)) {
					parts.push(kinds[i][1]);
					break;
				}
			}
			parts.push(window.innerWidth + '×' + window.innerHeight);
			var el = null;
			var visible = true;
			function render() {
				if (!document.body) return;
				if (!el) {
					el = document.createElement('div');
					el.style.cssText =
						'position:fixed;left:2.4vw;bottom:3vh;z-index:5;font:500 1.5vh Poppins,sans-serif;' +
						'letter-spacing:.04em;color:rgba(255,255,255,.4);pointer-events:none';
					document.body.appendChild(el);
				}
				el.style.display = visible ? 'block' : 'none';
				el.textContent = parts.join(' · ');
			}
			window.__tvDiag = {
				add: function (text) {
					if (parts.indexOf(text) < 0) parts.push(text);
					render();
				},
				show: function (value) {
					visible = value;
					render();
				},
				remove: function () {
					if (el && el.parentNode) el.parentNode.removeChild(el);
					el = null;
				}
			};
			if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
			else render();
			var raf = window.requestAnimationFrame;
			if (!raf) return;
			var frames = 0;
			var began = 0;
			raf(function tick(now) {
				if (!began) began = now;
				frames++;
				if (now - began < 2000) raf(tick);
				else window.__tvDiag.add(Math.round((frames * 1000) / (now - began)) + ' images/s');
			});
		})();
	</script>
</svelte:head>

<div class="tv">
	{#if game && players.length}
		<main class="table">
			{#key gameKey}
				<TvBoard {game} {ranking} {colors} {recent} heightVh={BOARD_VH} maxWidthVh={boardMax} />
			{/key}
			<aside class="side">
				<header class="topbar">
					<div class="brand">
						<span class="logo"><DiceMascot mood={face} /></span>
						<span class="title">Cosquer’Yams</span>
						<span class="mode">{game.title}</span>
					</div>
					<div class="tools">
						<TvSoundPill />
						{#if code}<span class="pill">Code {code}</span>{/if}
					</div>
				</header>
				<div class="side-body">
					{#key gameKey}
						<TvRanking {ranking} {colors} {moves} {finished} />
						{#if journalSize}
							<TvJournal entries={journal} size={journalSize} />
						{/if}
					{/key}
				</div>
			</aside>
		</main>
	{:else}
		<div class="lobby" in:fade>
			<span class="lobby-mascot"><DiceMascot mood="idle" /></span>
			<h1 class="lobby-title">Cosquer’Yams</h1>
			{#if code && !connected}
				<p class="hint">Sur le téléphone, touche <b>TV</b> puis saisis ce code</p>
				<div class="tiles">
					{#each code.split('') as letter}
						<span class="tile">{letter}</span>
					{/each}
				</div>
			{:else}
				<p class="hint">
					{connected ? 'La table est prête… en attente des joueurs' : 'En attente de la partie…'}
				</p>
				{#if code}<span class="pill">Code {code}</span>{/if}
			{/if}
			<div class="lobby-sound"><TvSoundPill /></div>
		</div>
	{/if}

	{#if spotlight}
		<div class="dim" transition:fade={{ duration: 400 }}></div>
	{/if}
	<div class="fx">
		<TvFireworks
			bind:this={fx}
			on:launch={(e) => playSound('launch', { pan: stereo(e.detail.x) })}
			on:burst={(e) => playSound('boom', { pan: stereo(e.detail.x) })}
		/>
	</div>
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
	/* Mise en page sans `inset` ni `gap` sur les flex : certains navigateurs de télé sont anciens */
	.tv {
		--gold: #e6c36a;
		--cream: #f4ecd8;
		--muted: rgba(244, 236, 216, 0.55);
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		overflow: hidden;
		/* Feutrine, bords dans la pénombre */
		background: radial-gradient(
				ellipse 120% 110% at 50% 45%,
				rgba(0, 0, 0, 0.12) 40%,
				rgba(0, 0, 0, 0.62) 100%
			),
			url('/yam-texture.jpg');
		font-family: 'Poppins', sans-serif;
		color: #f7f3e8;
	}
	.frame {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 40;
		border: 0.9vh solid #22150b;
		box-shadow: inset 0 0 0 0.15vh rgba(230, 195, 106, 0.3);
		pointer-events: none;
	}

	.table {
		position: absolute;
		top: 3vh;
		right: 3vw;
		bottom: 3vh;
		left: 3vw;
		display: flex;
	}
	.side {
		display: flex;
		min-width: 0;
		flex: 1 1 0;
		flex-direction: column;
		margin-left: 2.6vw;
	}
	.side-body {
		display: flex;
		width: 100%;
		max-width: 96vh;
		min-height: 0;
		flex: 1 1 0;
		flex-direction: column;
		margin: 0 auto;
	}

	.topbar {
		display: flex;
		height: 6vh;
		flex: none;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 2vh;
	}
	.brand,
	.tools {
		display: flex;
		min-width: 0;
		align-items: center;
	}
	.logo {
		width: 5.6vh;
		height: 5.6vh;
		flex: none;
	}
	.title {
		margin-left: 1.4vh;
		font-size: 3vh;
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
		color: var(--gold);
	}
	.mode {
		overflow: hidden;
		margin-left: 1.6vh;
		font-size: 1.9vh;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	.pill {
		border: 0.15vh solid rgba(255, 255, 255, 0.16);
		border-radius: 3vh;
		background: rgba(4, 28, 17, 0.7);
		padding: 0.7vh 1.6vh;
		font-size: 1.8vh;
		font-weight: 500;
		letter-spacing: 0.06em;
		line-height: 1.2;
		white-space: nowrap;
		color: var(--cream);
	}
	.tools .pill {
		margin-left: 1.2vh;
	}

	/* Écran d'attente */
	.lobby {
		display: flex;
		height: 100%;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	.lobby-mascot {
		width: 20vh;
		height: 20vh;
	}
	.lobby-title {
		margin: 2vh 0 0;
		font-size: 7.5vh;
		font-weight: 700;
		line-height: 1.1;
		color: var(--gold);
	}
	.hint {
		margin: 2vh 0 0;
		font-size: 3vh;
		color: rgba(244, 236, 216, 0.85);
	}
	.hint b {
		color: #fff;
	}
	.lobby .pill {
		margin-top: 2.4vh;
	}
	.lobby-sound {
		position: absolute;
		right: 3vw;
		bottom: 4vh;
	}
	.tiles {
		display: flex;
		margin-top: 3.4vh;
	}
	.tile {
		display: flex;
		width: 13vh;
		height: 15vh;
		align-items: center;
		justify-content: center;
		margin: 0 0.8vh;
		border-radius: 1.8vh;
		background: #f4ecd8;
		box-shadow: 0 0.8vh 0 #b9ad8f;
		font-size: 9.5vh;
		font-weight: 700;
		line-height: 1;
		color: #1d2a22;
	}

	/* Effets et bandeaux, au-dessus de la table */
	.dim {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 10;
		background: rgba(0, 0, 0, 0.5);
	}
	.fx {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 20;
		pointer-events: none;
	}
	.stage {
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 30;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
	}
</style>
