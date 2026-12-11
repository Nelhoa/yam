<script lang="ts">
	import { backOut } from 'svelte/easing';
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

<div
	class="banner {variant}"
	in:fly={{ y: -70, duration: 550, easing: backOut }}
	out:fade={{ duration: 280 }}
>
	<div class="mascot"><DiceMascot mood={face} /></div>

	<div class="text">
		{#if event.kind === 'score'}
			<div class="headline">{headline(event.mood, event.uid)}</div>
			<div class="line">
				<PlayerChip name={event.player} color={color(event.playerId)} size="4.6vh" />
				<b>{event.player}</b>
				<span class="what">{event.mood === 'jackpot' ? 'cinq dés identiques !' : event.row}</span>
			</div>
			{#each event.bonuses as bonus}
				<div class="extra">🎁 {bonus.name} <b>+{bonus.score}</b></div>
			{/each}
		{:else if event.kind === 'lead'}
			<div class="headline">Nouveau leader !</div>
			<div class="line">
				<PlayerChip name={event.player} color={color(event.playerId)} size="4.6vh" />
				<b>{event.player}</b>
				<span class="what">prend la tête</span>
			</div>
		{:else}
			<div class="headline">{event.winners.length > 1 ? 'Égalité !' : 'Victoire !'}</div>
			<div class="line">
				{#each event.winners as winner, i}
					{#if i > 0}<span class="what">et</span>{/if}
					<PlayerChip name={winner.name} color={color(winner.id)} size="4.6vh" />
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
		{:else if event.kind === 'lead'}
			<span class="emoji">👑</span>
		{:else}
			<span class="emoji">🏆</span>
			<span class="final-score">{event.score}<small>pts</small></span>
		{/if}
	</div>
</div>

<style>
	.banner {
		--edge: #e3b34f;
		--accent: var(--gold);
		position: relative;
		display: flex;
		min-width: 46vw;
		max-width: 84vw;
		align-items: center;
		gap: 2vw;
		border: 0.5vh solid var(--edge);
		border-radius: 3.2vh;
		background: linear-gradient(180deg, #4a2c16 0%, #2a170b 100%);
		padding: 2.4vh 3vw 2.4vh 1.6vw;
		box-shadow:
			0 2.4vh 6vh rgba(0, 0, 0, 0.65),
			inset 0 0 0 0.3vh rgba(0, 0, 0, 0.45),
			inset 0 0.4vh 0 0.3vh rgba(255, 255, 255, 0.08);
		color: #fff8e7;
	}
	.mascot {
		width: 17vh;
		height: 17vh;
		flex: none;
		margin: -5.5vh 0 -2vh;
	}
	.text {
		min-width: 0;
		flex: 1;
	}
	.headline {
		font-family: var(--display);
		font-size: 6vh;
		line-height: 1.05;
		color: var(--accent);
		text-shadow:
			0 0.35vh 0 rgba(0, 0, 0, 0.45),
			0 0.8vh 1.6vh rgba(0, 0, 0, 0.4);
	}
	.line {
		display: flex;
		align-items: center;
		gap: 0.8vw;
		margin-top: 1vh;
		font-size: 3.2vh;
		line-height: 1.1;
		white-space: nowrap;
	}
	.line b {
		font-family: var(--display);
		font-size: 3.8vh;
		font-weight: 400;
	}
	.what {
		color: rgba(255, 244, 214, 0.8);
	}
	.extra {
		display: inline-block;
		margin-top: 1vh;
		border-radius: 1vh;
		background: rgba(246, 196, 83, 0.18);
		padding: 0.5vh 1vw;
		font-size: 2.6vh;
		color: #ffe7a3;
	}
	.extra b {
		font-family: var(--display);
		font-weight: 400;
	}
	.points {
		display: flex;
		flex: none;
		align-items: center;
		gap: 1vw;
		font-family: var(--display);
		font-size: 11vh;
		line-height: 1;
		color: var(--accent);
		text-shadow:
			0 0.5vh 0 rgba(0, 0, 0, 0.45),
			0 1vh 2vh rgba(0, 0, 0, 0.45);
		animation: punch 0.7s cubic-bezier(0.2, 1.7, 0.4, 1) 0.25s backwards;
	}
	.emoji {
		font-size: 9vh;
	}
	.final-score small {
		margin-left: 0.4vw;
		font-size: 0.35em;
	}

	/* Variantes */
	.good {
		--accent: #fff4d6;
	}
	.meh {
		--edge: #a8a29e;
		--accent: #d6d3d1;
		background: linear-gradient(180deg, #44403c 0%, #292524 100%);
	}
	.meh .points {
		font-size: 8vh;
	}
	.sad {
		--edge: #7dd3fc;
		--accent: #bae6fd;
		background: linear-gradient(180deg, #24405c 0%, #12233a 100%);
	}
	.stamp {
		display: inline-block;
		transform: rotate(-9deg);
		border: 0.6vh solid #fca5a5;
		border-radius: 1.2vh;
		padding: 0.4vh 1.4vw 0.2vh;
		font-size: 6.5vh;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #fca5a5;
		text-shadow: none;
	}
	.jackpot,
	.final {
		min-width: 58vw;
		padding: 3.4vh 3.4vw 3.4vh 2vw;
		box-shadow:
			0 0 0 0.5vh rgba(255, 231, 163, 0.35),
			0 0 9vh rgba(246, 196, 83, 0.6),
			0 2.4vh 6vh rgba(0, 0, 0, 0.7);
		animation: glow 1.2s ease-in-out infinite alternate;
	}
	.jackpot .mascot,
	.final .mascot {
		width: 22vh;
		height: 22vh;
		margin-top: -8vh;
	}
	.jackpot .headline,
	.final .headline {
		background: linear-gradient(
			100deg,
			#fff3b0 0%,
			#f6c453 35%,
			#fffbe6 50%,
			#f6c453 65%,
			#e9a91f 100%
		);
		background-size: 220% 100%;
		-webkit-background-clip: text;
		background-clip: text;
		font-size: 9.5vh;
		color: transparent;
		text-shadow: none;
		filter: drop-shadow(0 0.4vh 0 rgba(0, 0, 0, 0.5));
		animation: shine 1.6s linear infinite;
	}
	.jackpot .points {
		font-size: 14vh;
	}

	@keyframes punch {
		from {
			transform: scale(0.2) rotate(-12deg);
			opacity: 0;
		}
		to {
			transform: scale(1) rotate(0);
			opacity: 1;
		}
	}
	@keyframes shine {
		to {
			background-position: -220% 0;
		}
	}
	@keyframes glow {
		from {
			box-shadow:
				0 0 0 0.5vh rgba(255, 231, 163, 0.3),
				0 0 6vh rgba(246, 196, 83, 0.45),
				0 2.4vh 6vh rgba(0, 0, 0, 0.7);
		}
		to {
			box-shadow:
				0 0 0 0.9vh rgba(255, 231, 163, 0.5),
				0 0 12vh rgba(246, 196, 83, 0.8),
				0 2.4vh 6vh rgba(0, 0, 0, 0.7);
		}
	}
</style>
