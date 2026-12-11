<script lang="ts" context="module">
	export type JournalEntry = {
		uid: number;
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
	<div class="lines" style="height: {size * 4.2}vh;">
		{#each entries.slice(0, size) as entry, i (entry.uid)}
			<div
				class="line"
				class:old={i > 0}
				animate:flip={{ duration: 400 }}
				in:fly={{ x: 40, duration: 400 }}
			>
				<PlayerChip name={entry.player} color={entry.color} size="3vh" />
				<span class="who">{entry.player}</span>
				<span class="what">{entry.text}</span>
				<span class="points {entry.tone}">{entry.points}</span>
			</div>
		{:else}
			<div class="line empty">La partie commence… à vous de jouer !</div>
		{/each}
	</div>
</section>

<style>
	.journal {
		flex: none;
		margin-top: 1.8vh;
		border: 0.15vh solid rgba(255, 255, 255, 0.14);
		border-radius: 1.6vh;
		background: rgba(4, 28, 17, 0.82);
		padding: 1.3vh 2vh 0.9vh;
	}
	h3 {
		margin: 0 0 0.4vh;
		font-size: 1.5vh;
		font-weight: 600;
		letter-spacing: 0.22em;
		line-height: 1.3;
		text-transform: uppercase;
		color: var(--muted);
	}
	.lines {
		overflow: hidden;
	}
	.line {
		display: flex;
		height: 4.2vh;
		align-items: center;
		font-size: 2.1vh;
		line-height: 1;
	}
	.line.old {
		opacity: 0.6;
	}
	.who {
		margin: 0 1vh 0 1.1vh;
		font-weight: 600;
	}
	.what {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: rgba(244, 236, 216, 0.75);
	}
	.points {
		margin-left: 1vh;
		font-size: 2.4vh;
		font-weight: 700;
	}
	.points.good {
		color: var(--gold);
	}
	.points.bad {
		color: #8cc3eb;
	}
	.empty {
		color: var(--muted);
	}
</style>
