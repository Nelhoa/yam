<script lang="ts">
	import { backOut } from 'svelte/easing';
	import { scale } from 'svelte/transition';
	import type { Mood, Ranked, TvGame } from '$lib/models/tv-events';
	import PlayerChip from './PlayerChip.svelte';
	import TvScore from './TvScore.svelte';

	/** La feuille de score : une colonne par joueur, toutes les lignes visibles sans scroll. */
	export let game: TvGame;
	export let ranking: Ranked[];
	export let colors: Record<number, string>;
	/** Cases qui viennent d'être jouées (clé « joueur:groupe:ligne ») → note du coup */
	export let recent: Record<string, Mood> = {};

	/** Hauteur d'une ligne de sous-total par rapport à une ligne normale */
	const SUB = 0.72;

	type Row =
		| { kind: 'cell'; g: number; r: number; name: string; zebra: number }
		| { kind: 'sub'; g: number; name: string };

	$: rows = game.groups.flatMap((group, g): Row[] => [
		...group.rows.map((row, r): Row => ({ kind: 'cell', g, r, name: row.name, zebra: r % 2 })),
		{ kind: 'sub', g, name: group.name }
	]);
	$: cellRows = rows.filter((row) => row.kind === 'cell').length;
	// Les lignes se partagent la hauteur disponible ; le texte grossit quand il y a moins de lignes
	$: rowVh = Math.min(5.2, 68 / (cellRows + (rows.length - cellRows) * SUB));
	$: template = rows
		.map((row) => (row.kind === 'cell' ? 'minmax(0, 1fr)' : `minmax(0, ${SUB}fr)`))
		.join(' ');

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
	$: over = turns > 0 && played.every((count) => count >= turns);
</script>

<div
	class="board"
	style="--row: {rowVh}vh; grid-template-columns: minmax(0, 1.35fr) repeat({game.players
		.length}, minmax(0, 1fr)); grid-template-rows: auto {template};"
>
	<div class="corner">
		<span class="k">{over ? 'Partie' : 'Tour'}</span>
		<span class="v">{over ? 'terminée' : `${turn}/${turns}`}</span>
	</div>
	{#each game.players as player (player.id)}
		{@const lead = isLeader(player.score)}
		<div class="head" class:lead>
			{#if lead}<span class="crown">👑</span>{/if}
			<span class="token">
				<PlayerChip name={player.name} color={colors[player.id] ?? '#888'} size="4.4vh" />
				<span class="rank">{rankOf.get(player.id) ?? ''}</span>
			</span>
			<span class="name">{player.name}</span>
			<span class="total"><TvScore value={player.score} delta /></span>
		</div>
	{/each}

	{#each rows as row}
		{#if row.kind === 'cell'}
			<div class="label z{row.zebra}">{row.name}</div>
			{#each game.players as player (player.id)}
				{@const cell = player.groups[row.g]?.cells[row.r]}
				{@const mood = recent[`${player.id}:${row.g}:${row.r}`]}
				<div
					class="cell z{row.zebra} {mood ? `flash ${mood}` : ''}"
					class:lead={isLeader(player.score)}
				>
					{#if cell}
						{#key `${cell.score}-${cell.done}`}
							<span class="val" in:scale={{ start: 2.2, duration: 500, easing: backOut }}>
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
				<div class="sub" class:lead={isLeader(player.score)}>{subtotal > 0 ? subtotal : ''}</div>
			{/each}
		{/if}
	{/each}
</div>

<style>
	.board {
		display: grid;
		height: 100%;
		min-height: 0;
		overflow: hidden;
		border: 0.4vh solid #c9a04a;
		border-radius: 2.2vh;
		background: linear-gradient(180deg, rgba(4, 46, 25, 0.8), rgba(2, 28, 15, 0.88));
		box-shadow:
			0 1.4vh 3.5vh rgba(0, 0, 0, 0.5),
			inset 0 0 0 0.25vh rgba(0, 0, 0, 0.45);
		--num: calc(var(--row) * 0.66);
		--lab: calc(var(--row) * 0.52);
	}

	/* En-tête */
	.corner {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.2vh;
		padding: 1.2vh 1.2vw;
	}
	.corner .k {
		font-size: 1.5vh;
		font-weight: 600;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: rgba(255, 244, 214, 0.55);
	}
	.corner .v {
		font-family: var(--display);
		font-size: 3.4vh;
		line-height: 1;
		color: var(--gold);
	}
	.head {
		position: relative;
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.4vh;
		padding: 1.5vh 0.3vw 1vh;
	}
	.head.lead {
		background: linear-gradient(180deg, rgba(246, 196, 83, 0.3), rgba(246, 196, 83, 0.12));
	}
	.crown {
		position: absolute;
		top: 0.1vh;
		left: 50%;
		z-index: 1;
		font-size: 2.4vh;
		line-height: 1;
		animation: crown 2.4s ease-in-out infinite;
	}
	.token {
		position: relative;
		display: inline-flex;
	}
	.rank {
		position: absolute;
		right: -0.9vh;
		bottom: -0.4vh;
		display: grid;
		width: 2.3vh;
		height: 2.3vh;
		place-items: center;
		border-radius: 50%;
		background: #fff8e7;
		font-family: var(--display);
		font-size: 1.5vh;
		line-height: 1;
		color: #3a2716;
		box-shadow: 0 0.2vh 0.4vh rgba(0, 0, 0, 0.5);
	}
	.name {
		max-width: 100%;
		overflow: hidden;
		padding: 0 0.2vw;
		font-size: 2vh;
		font-weight: 600;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-shadow: 0 0.15vh 0.3vh rgba(0, 0, 0, 0.6);
	}
	.total {
		border-radius: 1vh;
		background: rgba(0, 0, 0, 0.38);
		padding: 0.35vh 0.9vw 0.25vh;
		font-family: var(--display);
		font-size: 3.2vh;
		line-height: 1;
	}
	.head.lead .total {
		background: linear-gradient(180deg, #ffe58a, #e9a91f);
		color: #4a2a06;
		box-shadow: 0 0.3vh 0.8vh rgba(0, 0, 0, 0.35);
	}

	/* Lignes */
	.label,
	.cell {
		display: flex;
		min-height: 0;
		align-items: center;
		border-top: 0.12vh solid rgba(0, 0, 0, 0.22);
	}
	.label {
		overflow: hidden;
		padding: 0 1.2vw;
		font-size: var(--lab);
		font-weight: 600;
		color: var(--cream);
		white-space: nowrap;
	}
	.cell {
		position: relative;
		justify-content: center;
		border-left: 0.12vh solid rgba(0, 0, 0, 0.22);
		font-size: var(--num);
		font-weight: 700;
		line-height: 1;
	}
	.z0 {
		background-color: rgba(255, 255, 255, 0.07);
	}
	.z1 {
		background-color: rgba(0, 0, 0, 0.1);
	}
	.cell.lead,
	.sub.lead {
		background-image: linear-gradient(rgba(246, 196, 83, 0.13), rgba(246, 196, 83, 0.13));
	}
	.val {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		text-shadow: 0 0.15vh 0.3vh rgba(0, 0, 0, 0.65);
	}
	.bonus {
		color: var(--gold);
	}
	.crossed {
		font-size: 0.85em;
		color: #fda4af;
		opacity: 0.75;
	}
	.todo {
		width: calc(var(--row) * 0.2);
		height: calc(var(--row) * 0.2);
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.16);
	}

	/* Sous-totaux */
	.sublabel,
	.sub {
		display: flex;
		min-height: 0;
		align-items: center;
		background-color: rgba(0, 0, 0, 0.34);
		border-top: 0.12vh solid rgba(201, 160, 74, 0.35);
	}
	.sublabel {
		overflow: hidden;
		padding: 0 1.2vw;
		font-size: calc(var(--row) * 0.36);
		font-weight: 600;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: rgba(255, 244, 214, 0.5);
		white-space: nowrap;
	}
	.sub {
		justify-content: center;
		font-family: var(--display);
		font-size: calc(var(--row) * 0.52);
		color: rgba(246, 196, 83, 0.9);
	}

	/* Case qui vient d'être jouée */
	.flash::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		animation: flash 1.2s ease-in-out 5;
	}
	.flash.jackpot::after,
	.flash.great::after {
		--glow: 246, 196, 83;
	}
	.flash.good::after {
		--glow: 134, 239, 172;
	}
	.flash.meh::after {
		--glow: 226, 232, 240;
	}
	.flash.sad::after {
		--glow: 125, 211, 252;
	}

	@keyframes flash {
		0%,
		100% {
			background-color: rgba(var(--glow), 0);
			box-shadow: inset 0 0 0 0 rgba(var(--glow), 0);
		}
		50% {
			background-color: rgba(var(--glow), 0.3);
			box-shadow: inset 0 0 0 0.35vh rgba(var(--glow), 0.95);
		}
	}
	@keyframes crown {
		0%,
		100% {
			transform: translate(-50%, 0) rotate(-6deg);
		}
		50% {
			transform: translate(-50%, 0.4vh) rotate(6deg);
		}
	}
</style>
