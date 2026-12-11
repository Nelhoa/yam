<script lang="ts">
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
	import type { Mood, Ranked, TvGame } from '$lib/models/tv-events';
	import PlayerChip from './PlayerChip.svelte';
	import TvScore from './TvScore.svelte';

	/**
	 * La feuille de score : une colonne par joueur, toutes les lignes visibles sans scroll.
	 * Elle prend toute la hauteur de l'écran ; les colonnes restent serrées pour que les scores
	 * d'une même ligne se lisent d'un coup d'œil.
	 */
	export let game: TvGame;
	export let ranking: Ranked[];
	export let colors: Record<number, string>;
	/** Cases qui viennent d'être jouées (clé « joueur:groupe:ligne ») → note du coup */
	export let recent: Record<string, Mood> = {};
	/** Hauteur disponible et largeur maximale, en vh */
	export let heightVh = 94;
	export let maxWidthVh = 105;

	/** Hauteur d'une ligne de sous-total par rapport à une ligne normale */
	const SUB = 0.62;
	/** Hauteur de l'en-tête (jeton, prénom, total), en vh */
	const HEAD = 13.5;

	type Row =
		| { kind: 'cell'; g: number; r: number; name: string; zebra: number }
		| { kind: 'sub'; g: number; name: string };

	$: rows = game.groups.flatMap((group, g): Row[] => [
		...group.rows.map((row, r): Row => ({ kind: 'cell', g, r, name: row.name, zebra: r % 2 })),
		{ kind: 'sub', g, name: group.name }
	]);
	$: cellRows = rows.filter((row) => row.kind === 'cell').length;
	$: template = rows
		.map((row) => (row.kind === 'cell' ? 'minmax(0, 1fr)' : `minmax(0, ${SUB}fr)`))
		.join(' ');

	// Les lignes se partagent la hauteur ; le texte grossit avec elles, jusqu'à une limite
	$: rowVh = (heightVh - HEAD - 0.5) / (cellRows + (rows.length - cellRows) * SUB);
	$: textVh = Math.min(rowVh, 5.6);
	// Colonnes : juste la place d'un score, rétrécies s'il y a beaucoup de joueurs
	$: longest = Math.max(6, ...rows.map((row) => row.name.length));
	$: labelVh = longest * textVh * 0.56 * 0.6 + 4;
	$: count = Math.max(1, game.players.length);
	$: colVh = Math.max(7, Math.min(Math.max(10, textVh * 2.4), (maxWidthVh - labelVh) / count));

	// Case ouverte sur le téléphone du marqueur : entourée, avec sa ligne et sa colonne éclairées
	$: picked = game.selected;

	$: rankOf = new Map(ranking.map((p) => [p.id, p.rank]));
	$: leaderScore = ranking[0]?.score ?? 0;
	$: isLeader = (score: number) => leaderScore > 0 && score === leaderScore;

	// Tour en cours : le joueur le moins avancé donne le numéro du tour
	$: played = game.players.map(
		(p) => p.groups.flatMap((group) => group.cells).filter((c) => c.editable && c.done).length
	);
	$: turns =
		game.players[0]?.groups.flatMap((group) => group.cells).filter((c) => c.editable).length ?? 0;
	$: turn = Math.min(turns, Math.min(...played) + 1);
	$: over = turns > 0 && played.every((n) => n >= turns);
</script>

<div
	class="board"
	style="--num: {textVh * 0.68}vh; --lab: {textVh * 0.56}vh; --dot: {textVh *
		0.18}vh; grid-template-columns: max-content repeat({count}, {colVh}vh); grid-template-rows: {HEAD}vh {template};"
>
	<div class="corner">
		<span class="k">{over ? 'Partie' : 'Tour'}</span>
		<span class="v">{over ? 'terminée' : `${turn}/${turns}`}</span>
	</div>
	{#each game.players as player (player.id)}
		<div
			class="head"
			class:lead={isLeader(player.score)}
			class:cross={picked?.playerId === player.id}
		>
			<span class="token">
				<PlayerChip
					name={player.name}
					color={colors[player.id] ?? '#888'}
					size="{Math.min(4.6, colVh * 0.42)}vh"
				/>
				<span class="rank">{rankOf.get(player.id) ?? ''}</span>
			</span>
			<span class="name" style="font-size: {Math.min(2.1, colVh * 0.2)}vh;">{player.name}</span>
			<span class="total" style="font-size: {Math.min(3.6, colVh * 0.32)}vh;">
				<TvScore value={player.score} delta />
			</span>
		</div>
	{/each}

	{#each rows as row}
		{#if row.kind === 'cell'}
			{@const inRow = picked?.group === row.g && picked?.cell === row.r}
			<div class="label z{row.zebra}" class:cross={inRow}>{row.name}</div>
			{#each game.players as player (player.id)}
				{@const cell = player.groups[row.g]?.cells[row.r]}
				{@const mood = recent[`${player.id}:${row.g}:${row.r}`]}
				{@const inColumn = picked?.playerId === player.id}
				<div
					class="cell z{row.zebra} {mood ? `flash ${mood}` : ''}"
					class:lead={isLeader(player.score)}
					class:cross={inRow || inColumn}
					class:picked={inRow && inColumn}
				>
					{#if cell}
						{#key `${cell.score}-${cell.done}`}
							<span class="val" in:scale={{ start: 2, duration: 450, easing: backOut }}>
								{#if cell.done && cell.score > 0}
									<span class:bonus={!cell.editable}
										>{cell.editable ? cell.score : `+${cell.score}`}</span
									>
								{:else if cell.editable && cell.done}
									<span class="crossed">✕</span>
								{:else if cell.editable}
									<span class="todo"></span>
								{/if}
							</span>
						{/key}
					{/if}
				</div>
			{/each}
		{:else}
			<div class="sublabel">{row.name}</div>
			{#each game.players as player (player.id)}
				{@const subtotal = player.groups[row.g]?.subtotal ?? 0}
				<div
					class="sub"
					class:lead={isLeader(player.score)}
					class:cross={picked?.playerId === player.id}
				>
					{subtotal > 0 ? subtotal : ''}
				</div>
			{/each}
		{/if}
	{/each}
</div>

<style>
	.board {
		display: grid;
		height: 100%;
		flex: none;
		overflow: hidden;
		box-sizing: border-box;
		border: 0.15vh solid rgba(255, 255, 255, 0.14);
		border-radius: 1.6vh;
		background: rgba(4, 28, 17, 0.82);
		box-shadow: 0 1vh 3vh rgba(0, 0, 0, 0.35);
	}

	/* En-tête */
	.corner {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		padding: 0 2vh 1.4vh 1.8vh;
	}
	.corner .k {
		font-size: 1.5vh;
		font-weight: 600;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.corner .v {
		margin-top: 0.4vh;
		font-size: 3vh;
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
		color: var(--cream);
	}
	.head {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		padding: 0 0.3vh 1.2vh;
	}
	.head.lead {
		background-color: rgba(230, 195, 106, 0.13);
	}
	.token {
		position: relative;
		display: inline-flex;
	}
	.rank {
		position: absolute;
		right: -0.9vh;
		bottom: -0.4vh;
		display: flex;
		width: 2.1vh;
		height: 2.1vh;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		background: #f4ecd8;
		font-size: 1.4vh;
		font-weight: 700;
		line-height: 1;
		color: #1d2a22;
	}
	.name {
		max-width: 100%;
		overflow: hidden;
		margin-top: 0.6vh;
		font-weight: 500;
		line-height: 1.25;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--cream);
	}
	.total {
		margin-top: 0.5vh;
		font-weight: 700;
		line-height: 1.1;
	}
	.head.lead .total {
		color: var(--gold);
	}

	/* Lignes */
	.label,
	.cell {
		display: flex;
		min-height: 0;
		align-items: center;
	}
	.label {
		padding: 0 2vh 0 1.8vh;
		font-size: var(--lab);
		font-weight: 500;
		white-space: nowrap;
		color: var(--cream);
	}
	.cell {
		position: relative;
		justify-content: center;
		font-size: var(--num);
		font-weight: 600;
		line-height: 1;
	}
	.z0 {
		background-color: rgba(255, 255, 255, 0.055);
	}
	.cell.lead,
	.sub.lead {
		background-image: linear-gradient(rgba(230, 195, 106, 0.1), rgba(230, 195, 106, 0.1));
	}
	.val {
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}
	.bonus {
		color: var(--gold);
	}
	.crossed {
		font-size: 0.8em;
		font-weight: 400;
		color: rgba(244, 236, 216, 0.4);
	}
	.todo {
		width: var(--dot);
		height: var(--dot);
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.13);
	}

	/* Sous-totaux */
	.sublabel,
	.sub {
		display: flex;
		min-height: 0;
		align-items: center;
		background-color: rgba(0, 0, 0, 0.28);
	}
	.sublabel {
		padding: 0 2vh 0 1.8vh;
		font-size: calc(var(--lab) * 0.62);
		font-weight: 600;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--muted);
	}
	.sub {
		justify-content: center;
		font-size: calc(var(--num) * 0.72);
		font-weight: 600;
		color: rgba(230, 195, 106, 0.85);
	}

	/* Case ouverte sur le téléphone : sa ligne et sa colonne s'éclairent, la case est entourée */
	.cross {
		box-shadow: inset 0 0 0 100vh rgba(255, 255, 255, 0.09);
	}
	.label.cross {
		color: var(--gold);
	}
	.head.cross .name {
		color: var(--gold);
	}
	.picked::before {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		box-sizing: border-box;
		border: 0.45vh solid var(--gold);
		border-radius: 0.7vh;
		background: rgba(230, 195, 106, 0.4);
		pointer-events: none;
		animation: picking 0.7s ease-in-out infinite alternate;
	}
	.picked .todo {
		background: var(--gold);
	}

	/* Case qui vient d'être jouée : un cadre qui clignote (opacité seule, pour rester fluide) */
	.flash::after {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		box-sizing: border-box;
		border: 0.3vh solid rgb(var(--glow));
		background: rgba(var(--glow), 0.22);
		opacity: 0;
		pointer-events: none;
		animation: flash 1.2s ease-in-out 4;
	}
	.flash.jackpot::after,
	.flash.great::after {
		--glow: 230, 195, 106;
	}
	.flash.good::after {
		--glow: 150, 215, 170;
	}
	.flash.meh::after {
		--glow: 200, 200, 195;
	}
	.flash.sad::after {
		--glow: 140, 195, 235;
	}

	@keyframes picking {
		from {
			opacity: 0.55;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes flash {
		50% {
			opacity: 1;
		}
	}
</style>
