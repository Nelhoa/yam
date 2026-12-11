<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { headline, type TvEvent } from '$lib/models/tv-events';
	import DiceMascot from './DiceMascot.svelte';
	import PlayerChip from './PlayerChip.svelte';

	/** Le bandeau qui annonce un coup, un nouveau leader ou la victoire. */
	export let event: TvEvent & { uid: number };
	export let colors: Record<number, string>;

	const FACES = { jackpot: 'wow', great: 'happy', good: 'happy', meh: 'meh', sad: 'sad' } as const;

	$: variant = event.kind === 'score' ? event.mood : event.kind;
	$: face = event.kind === 'score' ? FACES[event.mood] : event.kind === 'final' ? 'wow' : 'happy';
	$: color = (id: number) => colors[id] ?? '#888';
</script>

<div class="banner {variant}" in:fly={{ y: -50, duration: 400 }} out:fade={{ duration: 250 }}>
	<div class="mascot"><DiceMascot mood={face} /></div>

	<div class="text">
		{#if event.kind === 'score'}
			<div class="headline">{headline(event.mood, event.uid)}</div>
			<div class="line">
				<PlayerChip name={event.player} color={color(event.playerId)} size="4.2vh" />
				<b>{event.player}</b>
				<span class="what">{event.mood === 'jackpot' ? 'cinq dés identiques !' : event.row}</span>
			</div>
			{#each event.bonuses as bonus}
				<div class="extra">{bonus.name} <b>+{bonus.score}</b></div>
			{/each}
		{:else if event.kind === 'lead'}
			<div class="headline">Nouveau leader !</div>
			<div class="line">
				<PlayerChip name={event.player} color={color(event.playerId)} size="4.2vh" />
				<b>{event.player}</b>
				<span class="what">prend la tête</span>
			</div>
		{:else}
			<div class="headline">{event.winners.length > 1 ? 'Égalité !' : 'Victoire !'}</div>
			<div class="line">
				{#each event.winners as winner, i}
					{#if i > 0}<span class="what and">et</span>{/if}
					<PlayerChip name={winner.name} color={color(winner.id)} size="4.2vh" />
					<b>{winner.name}</b>
				{/each}
				<span class="what"
					>{event.winners.length > 1 ? 'gagnent la partie' : 'gagne la partie'}</span
				>
			</div>
		{/if}
	</div>

	<div class="points">
		{#if event.kind === 'score'}
			{#if event.mood === 'sad'}
				<span class="stamp">Barré</span>
			{:else}
				+{event.score}
			{/if}
		{:else}
			{#if event.kind === 'final'}<span class="trophy">🏆</span>{/if}
			<span>{event.score}<small>pts</small></span>
		{/if}
	</div>
</div>

<style>
	.banner {
		--accent: var(--gold);
		display: flex;
		min-width: 44vw;
		max-width: 86vw;
		align-items: center;
		box-sizing: border-box;
		border: 0.25vh solid var(--accent);
		border-radius: 2vh;
		background: rgba(12, 20, 15, 0.96);
		padding: 2.2vh 3.2vw 2.2vh 1.8vw;
		box-shadow: 0 2vh 5vh rgba(0, 0, 0, 0.55);
		color: #f7f3e8;
	}
	.mascot {
		width: 14vh;
		height: 14vh;
		flex: none;
		margin: -1vh 2vw -1vh 0;
	}
	.text {
		min-width: 0;
		flex: 1;
		margin-right: 2.6vw;
	}
	.headline {
		font-size: 5vh;
		font-weight: 700;
		line-height: 1.1;
		color: var(--accent);
	}
	.line {
		display: flex;
		align-items: center;
		margin-top: 1vh;
		font-size: 2.8vh;
		line-height: 1.1;
		white-space: nowrap;
	}
	.line b {
		margin: 0 0.8vw 0 0.6vw;
		font-size: 3.2vh;
		font-weight: 600;
	}
	.what {
		color: rgba(244, 236, 216, 0.75);
	}
	.what.and {
		margin-right: 0.8vw;
	}
	.extra {
		display: inline-block;
		margin-top: 1vh;
		border-radius: 0.8vh;
		background: rgba(230, 195, 106, 0.14);
		padding: 0.5vh 1vw;
		font-size: 2.4vh;
		color: var(--gold);
	}
	.extra b {
		font-weight: 700;
	}
	.points {
		display: flex;
		flex: none;
		align-items: center;
		font-size: 9vh;
		font-weight: 700;
		line-height: 1;
		white-space: nowrap;
		color: var(--accent);
		animation: punch 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) 0.2s backwards;
	}
	.points small {
		margin-left: 0.4vw;
		font-size: 0.32em;
		font-weight: 600;
	}
	.trophy {
		margin-right: 1.2vw;
		font-size: 0.8em;
	}

	/* Variantes */
	.good {
		--accent: #f4ecd8;
	}
	.meh {
		--accent: #b8b4ac;
	}
	.meh .points {
		font-size: 7vh;
	}
	.sad {
		--accent: #9cc9e8;
	}
	.stamp {
		display: inline-block;
		transform: rotate(-6deg);
		border: 0.4vh solid #e79a9a;
		border-radius: 1vh;
		padding: 0.6vh 1.2vw 0.4vh;
		font-size: 4.8vh;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #e79a9a;
	}
	.jackpot,
	.final {
		min-width: 56vw;
		border-width: 0.4vh;
		padding: 3vh 3.4vw 3vh 2vw;
	}
	.jackpot .mascot,
	.final .mascot {
		width: 18vh;
		height: 18vh;
	}
	.jackpot .headline,
	.final .headline {
		font-size: 7.5vh;
	}
	.jackpot .points,
	.final .points {
		font-size: 12vh;
	}

	@keyframes punch {
		from {
			transform: scale(0.4);
			opacity: 0;
		}
		to {
			transform: scale(1);
			opacity: 1;
		}
	}
</style>
