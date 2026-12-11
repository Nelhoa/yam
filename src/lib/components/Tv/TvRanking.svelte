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
	const stepHeight = (rank: number) => HEIGHTS[rank] ?? 34;
</script>

<section class="ranking">
	<h2 class="heading">{finished ? 'Podium final' : 'Classement'}</h2>

	<div class="podium">
		{#each podium as player (player.id)}
			{@const first = started && player.rank === 1}
			<div class="col" class:first animate:flip={{ duration: 700 }}>
				<div class="spacer" style="flex-grow: {100 - stepHeight(player.rank)};"></div>
				<div class="who">
					{#if first}<span class="crown">{finished ? '🏆' : '👑'}</span>{/if}
					<span class="token">
						<PlayerChip name={player.name} color={colors[player.id] ?? '#888'} size="7vh" />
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
				<div class="step r{player.rank}" style="flex-grow: {stepHeight(player.rank)};">
					<span class="num">{player.rank}</span>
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
					<PlayerChip name={player.name} color={colors[player.id] ?? '#888'} size="3.8vh" />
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
		gap: 1.4vh;
	}
	.heading {
		margin: 0;
		font-family: var(--display);
		font-size: 5vh;
		font-weight: 400;
		letter-spacing: 0.04em;
		line-height: 1;
		text-align: center;
		color: var(--gold);
		text-shadow:
			0 0.3vh 0 #7a4a12,
			0 0.7vh 1.4vh rgba(0, 0, 0, 0.55);
	}

	/* Podium */
	.podium {
		position: relative;
		display: flex;
		min-height: 0;
		flex: 1 1 0;
		justify-content: center;
		gap: 0.7vw;
		padding: 0 0.6vw 0.9vh;
	}
	.podium::after {
		content: '';
		position: absolute;
		right: 0;
		bottom: 0;
		left: 0;
		height: 0.9vh;
		border-radius: 0.5vh;
		background: linear-gradient(180deg, #9a6532, #5a3418);
		box-shadow: 0 0.6vh 1.2vh rgba(0, 0, 0, 0.45);
	}
	.col {
		position: relative;
		display: flex;
		min-width: 0;
		max-width: 36%;
		flex: 1 1 0;
		flex-direction: column;
		align-items: center;
	}
	/* Projecteur sur le premier */
	.col.first::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: -25%;
		width: 150%;
		background: linear-gradient(180deg, rgba(255, 238, 180, 0.34), rgba(255, 238, 180, 0) 78%);
		clip-path: polygon(40% 0, 60% 0, 100% 100%, 0 100%);
		filter: blur(1vh);
		pointer-events: none;
	}
	.spacer {
		flex-basis: 0;
		flex-shrink: 1;
		transition: flex-grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.who {
		position: relative;
		display: flex;
		width: 100%;
		flex-direction: column;
		align-items: center;
		padding-bottom: 0.7vh;
	}
	.crown {
		font-size: 3.6vh;
		line-height: 1;
		animation: crown 2.4s ease-in-out infinite;
	}
	.token {
		position: relative;
		display: inline-flex;
	}
	.tears {
		position: absolute;
		right: -3.4vh;
		bottom: -0.6vh;
		width: 4.6vh;
		height: 4.6vh;
	}
	.cry {
		width: 4.2vh;
		height: 4.2vh;
		flex: none;
	}
	.name {
		max-width: 100%;
		overflow: hidden;
		margin-top: 0.5vh;
		font-family: var(--display);
		font-size: 3.2vh;
		line-height: 1.15;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-shadow: 0 0.2vh 0.5vh rgba(0, 0, 0, 0.6);
	}
	.score {
		font-family: var(--display);
		font-size: 5.2vh;
		line-height: 1.05;
		text-shadow: 0 0.3vh 0.7vh rgba(0, 0, 0, 0.55);
	}
	.first .score {
		color: var(--gold);
	}
	.gap {
		font-size: 1.8vh;
		font-weight: 600;
		line-height: 1.2;
		color: rgba(255, 244, 214, 0.65);
	}
	.move {
		display: inline-block;
		font-size: 0.6em;
		color: #fca5a5;
		animation: nudge 0.8s ease-in-out infinite;
	}
	.move.up {
		color: #86efac;
	}

	.step {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 7vh;
		flex-basis: 0;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		border-radius: 1.2vh 1.2vh 0 0;
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.35));
		box-shadow:
			0 1vh 2.4vh rgba(0, 0, 0, 0.45),
			inset 0 0.7vh 0 rgba(255, 255, 255, 0.38),
			inset 0 -5vh 5vh rgba(0, 0, 0, 0.16);
		color: #4a2a06;
		transition: flex-grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.step.r1 {
		background: linear-gradient(180deg, #ffe58a 0%, #f5bd2f 40%, #c98a12 100%);
	}
	.step.r2 {
		background: linear-gradient(180deg, #f8fafc 0%, #cbd2db 45%, #8f98a6 100%);
		color: #3b4252;
	}
	.step.r3 {
		background: linear-gradient(180deg, #f6c08c 0%, #d08a45 45%, #93541c 100%);
		color: #4a2408;
	}
	.num {
		margin-top: 1.4vh;
		font-family: var(--display);
		font-size: 8vh;
		line-height: 1;
		opacity: 0.85;
		text-shadow: 0 0.25vh 0 rgba(255, 255, 255, 0.4);
	}
	.bar {
		position: absolute;
		right: 12%;
		bottom: 1.6vh;
		left: 12%;
		height: 0.8vh;
		overflow: hidden;
		border-radius: 1vh;
		background: rgba(0, 0, 0, 0.22);
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 1vh;
		background: rgba(255, 255, 255, 0.85);
		transition: width 0.7s ease;
	}

	/* Les suivants */
	.others {
		display: flex;
		min-height: 0;
		flex: 0 1 auto;
		flex-direction: column;
		gap: 0.8vh;
	}
	.other {
		display: flex;
		min-height: 0;
		flex: 1 1 5.4vh;
		max-height: 5.4vh;
		align-items: center;
		gap: 0.8vw;
		border: 0.2vh solid rgba(201, 160, 74, 0.4);
		border-radius: 1.2vh;
		background: rgba(2, 28, 15, 0.7);
		padding: 0 1vw;
	}
	.rk {
		width: 2.2vh;
		font-family: var(--display);
		font-size: 2.6vh;
		color: rgba(255, 244, 214, 0.6);
	}
	.nm {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		font-family: var(--display);
		font-size: 2.6vh;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.behind {
		font-size: 1.8vh;
		font-weight: 600;
		color: rgba(255, 244, 214, 0.55);
	}
	.sc {
		min-width: 5vh;
		font-family: var(--display);
		font-size: 3vh;
		text-align: right;
	}

	@keyframes crown {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg);
		}
		50% {
			transform: translateY(-0.6vh) rotate(6deg);
		}
	}
	@keyframes nudge {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.4vh);
		}
	}
</style>
