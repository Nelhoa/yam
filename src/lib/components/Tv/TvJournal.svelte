<script lang="ts" context="module">
	export type JournalEntry = {
		uid: number;
		icon: string;
		player: string;
		color: string;
		text: string;
		points: string;
		tone: 'good' | 'neutral' | 'bad';
	};
</script>

<script lang="ts">
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import PlayerChip from './PlayerChip.svelte';

	/** Les derniers coups joués, le plus récent en haut. */
	export let entries: JournalEntry[];
	/** Nombre de lignes réservées : la hauteur ne bouge pas quand le journal se remplit */
	export let size = 3;
</script>

<section class="journal">
	<h3>Derniers coups</h3>
	<div class="lines" style="--lines: {size};">
		{#each entries.slice(0, size) as entry, i (entry.uid)}
			<div
				class="line"
				class:old={i > 0}
				animate:flip={{ duration: 400 }}
				in:fly={{ x: 40, duration: 400 }}
			>
				<span class="icon">{entry.icon}</span>
				<PlayerChip name={entry.player} color={entry.color} size="3.2vh" />
				<span class="who">{entry.player}</span>
				<span class="what">{entry.text}</span>
				<span class="points {entry.tone}">{entry.points}</span>
			</div>
		{:else}
			<div class="empty">La partie commence… à vous de jouer !</div>
		{/each}
	</div>
</section>

<style>
	.journal {
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 0.7vh;
		border: 0.25vh solid rgba(201, 160, 74, 0.55);
		border-radius: 1.6vh;
		background: linear-gradient(180deg, rgba(4, 46, 25, 0.78), rgba(2, 28, 15, 0.86));
		padding: 1.2vh 1.2vw 1.4vh;
		box-shadow: 0 1vh 2.4vh rgba(0, 0, 0, 0.4);
	}
	.lines {
		display: flex;
		height: calc(var(--lines) * 3.8vh + (var(--lines) - 1) * 0.7vh);
		flex-direction: column;
		gap: 0.7vh;
		overflow: hidden;
	}
	h3 {
		margin: 0;
		font-size: 1.5vh;
		font-weight: 600;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: rgba(255, 244, 214, 0.55);
	}
	.line {
		display: flex;
		height: 3.8vh;
		align-items: center;
		gap: 0.6vw;
		font-size: 2.2vh;
		line-height: 1;
	}
	.line.old {
		opacity: 0.62;
	}
	.icon {
		width: 3vh;
		font-size: 2.4vh;
		text-align: center;
	}
	.who {
		font-family: var(--display);
		font-size: 2.4vh;
	}
	.what {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		color: rgba(255, 244, 214, 0.8);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.points {
		font-family: var(--display);
		font-size: 2.6vh;
	}
	.points.good {
		color: var(--gold);
	}
	.points.bad {
		color: #7dd3fc;
	}
	.empty {
		display: flex;
		height: 3.8vh;
		align-items: center;
		font-size: 2vh;
		color: rgba(255, 244, 214, 0.6);
	}
</style>
