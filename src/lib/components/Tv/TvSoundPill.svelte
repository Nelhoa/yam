<script lang="ts">
	import { soundStatus, toggleMute } from '$lib/models/tv-sound';

	/** État du son : un clic (ou la touche M) le coupe ou le remet. */
</script>

{#if $soundStatus !== 'unsupported'}
	<button
		class="sound"
		class:blocked={$soundStatus === 'blocked'}
		class:muted={$soundStatus === 'muted'}
		type="button"
		aria-label={$soundStatus === 'on' ? 'Couper le son' : 'Activer le son'}
		on:click={toggleMute}
	>
		{#if $soundStatus === 'on'}
			🔊
		{:else if $soundStatus === 'muted'}
			🔇 Son coupé
		{:else}
			🔇 Son : clique ou appuie sur OK
		{/if}
	</button>
{/if}

<style>
	.sound {
		cursor: pointer;
		border: 0.15vh solid rgba(255, 255, 255, 0.16);
		border-radius: 3vh;
		background: rgba(4, 28, 17, 0.7);
		padding: 0.7vh 1.6vh;
		font-family: inherit;
		font-size: 1.8vh;
		font-weight: 500;
		line-height: 1.2;
		white-space: nowrap;
		color: #f4ecd8;
	}
	.sound:focus {
		outline: 0.3vh solid #e6c36a;
		outline-offset: 0.3vh;
	}
	.muted {
		color: rgba(244, 236, 216, 0.55);
	}
	.blocked {
		border-color: #e6c36a;
		color: #e6c36a;
		animation: nudge 1.6s ease-in-out infinite;
	}
	@keyframes nudge {
		50% {
			opacity: 0.45;
		}
	}
</style>
