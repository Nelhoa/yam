<script lang="ts">
	import { flip } from 'svelte/animate';
	import type { Ranked } from '$lib/models/tv-events';
	import DiceMascot from './DiceMascot.svelte';
	import PlayerChip from './PlayerChip.svelte';
	import TvScore from './TvScore.svelte';

	/** Podium des trois premiers + liste des suivants. */
	export let ranking: Ranked[];
	export let colors: Record<number, string>;
	/** Places gagnées (+) ou perdues (−) récemment, par joueur */
	export let moves: Record<number, number> = {};
	export let finished = false;

	$: podium = [ranking[1], ranking[0], ranking[2]].filter((p): p is Ranked => !!p);
	$: others = ranking.slice(3);
	$: leaderScore = ranking[0]?.score ?? 0;
	$: started = leaderScore > 0;
	$: last = ranking[ranking.length - 1];
	$: lastId = finished && last && last.rank > 1 ? last.id : undefined;

	const HEIGHTS: Record<number, number> = { 1: 100, 2: 70, 3: 46 };
	// Avant le premier coup, tout le monde est à égalité : marches basses et neutres
	$: stepHeight = (rank: number) => (started ? HEIGHTS[rank] ?? 34 : 40);
</script>

<section class="ranking">
	<h2 class="heading">{finished ? 'Classement final' : 'Classement'}</h2>

	<div class="podium">
		{#each podium as player (player.id)}
			{@const first = started && player.rank === 1}
			<div class="col" class:first animate:flip={{ duration: 700 }}>
				<div class="spacer" style="flex-grow: {100 - stepHeight(player.rank)};"></div>
				<div class="who">
					<span class="token">
						<PlayerChip name={player.name} color={colors[player.id] ?? '#888'} size="6.4vh" />
						{#if player.id === lastId}<span class="tears"><DiceMascot mood="sad" /></span>{/if}
					</span>
					<span class="name">
						{player.name}
						{#if moves[player.id]}
							<span class="move" class:up={(moves[player.id] ?? 0) > 0}
								>{(moves[player.id] ?? 0) > 0 ? '▲' : '▼'}</span
							>
						{/if}
					</span>
					<span class="score"><TvScore value={player.score} /></span>
					<span class="gap">
						{#if !started}
							&nbsp;
						{:else if player.rank === 1}
							en tête
						{:else}
							−{leaderScore - player.score} pts
						{/if}
					</span>
				</div>
				<div
					class="step r{player.rank}"
					class:idle={!started}
					style="flex-grow: {stepHeight(player.rank)};"
				>
					<span class="num">{started ? player.rank : ''}</span>
					<span class="bar"><span style="width: {Math.round(player.progress * 100)}%;"></span></span
					>
				</div>
			</div>
		{/each}
	</div>

	{#if others.length}
		<div class="others">
			{#each others as player (player.id)}
				<div class="other" animate:flip={{ duration: 700 }}>
					<span class="rk">{player.rank}</span>
					<PlayerChip name={player.name} color={colors[player.id] ?? '#888'} size="3.6vh" />
					<span class="nm">
						{player.name}
						{#if moves[player.id]}
							<span class="move" class:up={(moves[player.id] ?? 0) > 0}
								>{(moves[player.id] ?? 0) > 0 ? '▲' : '▼'}</span
							>
						{/if}
					</span>
					{#if player.id === lastId}<span class="cry"><DiceMascot mood="sad" /></span>{/if}
					<span class="behind">−{leaderScore - player.score}</span>
					<span class="sc"><TvScore value={player.score} /></span>
				</div>
			{/each}
		</div>
	{/if}
</section>

<style>
	.ranking {
		display: flex;
		min-height: 0;
		flex: 1 1 0;
		flex-direction: column;
	}
	.heading {
		flex: none;
		margin: 0 0 1.2vh;
		font-size: 1.7vh;
		font-weight: 600;
		letter-spacing: 0.22em;
		line-height: 1;
		text-align: center;
		text-transform: uppercase;
		color: var(--muted);
	}

	/* Podium */
	.podium {
		display: flex;
		min-height: 0;
		flex: 1 1 0;
		justify-content: center;
		border-bottom: 0.2vh solid rgba(255, 255, 255, 0.2);
		padding: 0 1vh;
	}
	.col {
		display: flex;
		min-width: 0;
		max-width: 34%;
		flex: 1 1 0;
		flex-direction: column;
		align-items: center;
		margin: 0 0.6vh;
	}
	.spacer {
		flex-basis: 0;
		flex-shrink: 1;
		transition: flex-grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.who {
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		padding-bottom: 0.8vh;
	}
	.token {
		position: relative;
		display: inline-flex;
	}
	.tears {
		position: absolute;
		right: -3.6vh;
		bottom: -0.6vh;
		width: 4.6vh;
		height: 4.6vh;
	}
	.cry {
		width: 4vh;
		height: 4vh;
		flex: none;
		margin-right: 1vh;
	}
	.name {
		max-width: 100%;
		overflow: hidden;
		margin-top: 0.6vh;
		font-size: 2.6vh;
		font-weight: 600;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.score {
		font-size: 4.8vh;
		font-weight: 700;
		line-height: 1.1;
	}
	.first .score {
		color: var(--gold);
	}
	.gap {
		font-size: 1.7vh;
		font-weight: 500;
		line-height: 1.2;
		color: var(--muted);
	}
	.move {
		display: inline-block;
		font-size: 0.6em;
		color: #e79a9a;
	}
	.move.up {
		color: #96d7aa;
	}

	.step {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 6.5vh;
		flex-basis: 0;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		border-radius: 1vh 1vh 0 0;
		background: #6f7a74;
		color: rgba(0, 0, 0, 0.5);
		transition: flex-grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.step.r1 {
		background: #d7b356;
	}
	.step.r2 {
		background: #b4bbc6;
	}
	.step.r3 {
		background: #b9835a;
	}
	.step.idle {
		background: rgba(255, 255, 255, 0.12);
	}
	.num {
		margin-top: 1vh;
		font-size: 6vh;
		font-weight: 800;
		line-height: 1;
	}
	.bar {
		position: absolute;
		right: 14%;
		bottom: 1.4vh;
		left: 14%;
		height: 0.6vh;
		overflow: hidden;
		border-radius: 1vh;
		background: rgba(0, 0, 0, 0.18);
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 1vh;
		background: rgba(255, 255, 255, 0.8);
		transition: width 0.7s ease;
	}

	/* Les suivants */
	.others {
		display: flex;
		min-height: 0;
		flex: 0 1 auto;
		flex-direction: column;
		margin-top: 0.4vh;
	}
	.other {
		display: flex;
		min-height: 0;
		max-height: 5.2vh;
		flex: 1 1 5.2vh;
		align-items: center;
		margin-top: 0.8vh;
		border-radius: 1vh;
		background: rgba(4, 28, 17, 0.7);
		padding: 0 1.6vh;
	}
	.rk {
		width: 3vh;
		font-size: 2.2vh;
		font-weight: 600;
		color: var(--muted);
	}
	.nm {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		margin-left: 1.2vh;
		font-size: 2.3vh;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.behind {
		font-size: 1.7vh;
		font-weight: 500;
		color: var(--muted);
	}
	.sc {
		min-width: 6.5vh;
		font-size: 2.7vh;
		font-weight: 700;
		text-align: right;
	}
</style>
