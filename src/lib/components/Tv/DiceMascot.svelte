<script lang="ts">
	/** Le dé mascotte de la télé : il réagit aux coups des joueurs. */
	export let mood: 'idle' | 'happy' | 'wow' | 'meh' | 'sad' = 'idle';

	const INK = '#3a2716';

	function star(cx: number, cy: number, outer: number, inner: number) {
		return Array.from({ length: 10 }, (_, i) => {
			const radius = i % 2 === 0 ? outer : inner;
			const angle = (Math.PI / 5) * i - Math.PI / 2;
			return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(
				cy +
				radius * Math.sin(angle)
			).toFixed(2)}`;
		}).join(' ');
	}
</script>

<svg viewBox="0 0 120 120" class="mascot {mood}" aria-hidden="true">
	<ellipse class="shadow" cx="56" cy="114" rx="40" ry="4.5" fill="#000" opacity="0.28" />

	{#if mood === 'sad'}
		<ellipse cx="13" cy="114" rx="10" ry="2.6" fill="#7dd3fc" opacity="0.85" />
		<ellipse cx="97" cy="115" rx="10" ry="2.6" fill="#7dd3fc" opacity="0.85" />
	{/if}

	<g class="body">
		<!-- Le dé : dessus, côté, face avant -->
		<path
			d="M16 30 L32 12 H106 L90 30 Z"
			fill="#efe8d6"
			stroke={INK}
			stroke-width="3.5"
			stroke-linejoin="round"
		/>
		<path
			d="M90 30 L106 12 V88 L90 106 Z"
			fill="#d6ccb6"
			stroke={INK}
			stroke-width="3.5"
			stroke-linejoin="round"
		/>
		<rect
			x="14"
			y="30"
			width="76"
			height="76"
			rx="8"
			fill="#fffdf6"
			stroke={INK}
			stroke-width="3.5"
		/>
		<ellipse cx="48" cy="21" rx="5.5" ry="2.8" fill={INK} />
		<ellipse cx="76" cy="21" rx="5.5" ry="2.8" fill={INK} />
		<ellipse cx="98" cy="40" rx="2.8" ry="4.6" fill={INK} />
		<ellipse cx="98" cy="59" rx="2.8" ry="4.6" fill={INK} />
		<ellipse cx="98" cy="78" rx="2.8" ry="4.6" fill={INK} />

		<!-- Joues -->
		<ellipse cx="28" cy="80" rx="6.5" ry="4.2" fill="#ff9aa2" opacity="0.75" />
		<ellipse cx="76" cy="80" rx="6.5" ry="4.2" fill="#ff9aa2" opacity="0.75" />

		{#if mood === 'idle'}
			<g class="blink">
				<circle cx="39" cy="64" r="6" fill={INK} />
				<circle cx="65" cy="64" r="6" fill={INK} />
				<circle cx="41" cy="62" r="2" fill="#fff" />
				<circle cx="67" cy="62" r="2" fill="#fff" />
			</g>
			<path
				d="M43 80 Q52 88 61 80"
				fill="none"
				stroke={INK}
				stroke-width="3.5"
				stroke-linecap="round"
			/>
		{:else if mood === 'happy'}
			<path
				d="M32 67 Q39 56 46 67 M58 67 Q65 56 72 67"
				fill="none"
				stroke={INK}
				stroke-width="4"
				stroke-linecap="round"
			/>
			<path
				d="M39 76 Q52 97 65 76 Z"
				fill="#8f2d2d"
				stroke={INK}
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<ellipse cx="52" cy="87" rx="5.5" ry="3" fill="#ff7b8a" />
		{:else if mood === 'wow'}
			<polygon
				points={star(39, 63, 9.5, 4.2)}
				fill="#f6c453"
				stroke={INK}
				stroke-width="2"
				stroke-linejoin="round"
				class="twinkle"
			/>
			<polygon
				points={star(65, 63, 9.5, 4.2)}
				fill="#f6c453"
				stroke={INK}
				stroke-width="2"
				stroke-linejoin="round"
				class="twinkle"
			/>
			<ellipse cx="52" cy="86" rx="7.5" ry="9" fill="#8f2d2d" stroke={INK} stroke-width="3" />
			<ellipse cx="52" cy="90" rx="4.5" ry="3.4" fill="#ff7b8a" />
		{:else if mood === 'meh'}
			<path
				d="M31 59 H47 M57 59 H73"
				fill="none"
				stroke={INK}
				stroke-width="3.5"
				stroke-linecap="round"
			/>
			<circle cx="41" cy="66" r="4.6" fill={INK} />
			<circle cx="67" cy="66" r="4.6" fill={INK} />
			<path
				d="M42 85 Q47 81 52 85 T62 85"
				fill="none"
				stroke={INK}
				stroke-width="3.5"
				stroke-linecap="round"
			/>
			<path
				class="sweat"
				d="M80 36 Q87 46 80 50 Q73 46 80 36 Z"
				fill="#7dd3fc"
				stroke={INK}
				stroke-width="1.6"
				stroke-linejoin="round"
			/>
		{:else}
			<!-- Sourcils, yeux fermés, bouche qui pleure -->
			<path
				d="M30 53 L46 58 M74 53 L58 58"
				fill="none"
				stroke={INK}
				stroke-width="3.5"
				stroke-linecap="round"
			/>
			<path
				d="M32 63 Q39 71 46 63 M58 63 Q65 71 72 63"
				fill="none"
				stroke={INK}
				stroke-width="4"
				stroke-linecap="round"
			/>
			<path
				d="M39 94 Q52 73 65 94 Q52 87 39 94 Z"
				fill="#8f2d2d"
				stroke={INK}
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<!-- Les larmes jaillissent en arc de chaque côté -->
			<path
				class="tear"
				d="M34 68 Q16 74 12 112"
				fill="none"
				stroke="#7dd3fc"
				stroke-width="5.5"
				stroke-linecap="round"
			/>
			<path
				class="tear"
				d="M70 68 Q90 74 97 113"
				fill="none"
				stroke="#7dd3fc"
				stroke-width="5.5"
				stroke-linecap="round"
			/>
			<path
				class="tear glint"
				d="M34 68 Q16 74 12 112"
				fill="none"
				stroke="#e0f2fe"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<path
				class="tear glint"
				d="M70 68 Q90 74 97 113"
				fill="none"
				stroke="#e0f2fe"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
		{/if}
	</g>
</svg>

<style>
	.mascot {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.body {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}
	.idle .body {
		animation: float 3.2s ease-in-out infinite;
	}
	.happy .body {
		animation: bounce 0.7s ease-in-out infinite;
	}
	.wow .body {
		animation: jump 0.9s ease-in-out infinite;
	}
	.meh .body {
		transform: rotate(-4deg);
	}
	.sad .body {
		animation: sob 0.42s ease-in-out infinite;
	}
	.happy .shadow,
	.wow .shadow {
		transform-box: fill-box;
		transform-origin: center;
		animation: shadow 0.7s ease-in-out infinite;
	}
	.wow .shadow {
		animation-duration: 0.9s;
	}
	.blink {
		transform-box: fill-box;
		transform-origin: center;
		animation: blink 4.5s infinite;
	}
	.twinkle {
		transform-box: fill-box;
		transform-origin: center;
		animation: twinkle 0.6s ease-in-out infinite alternate;
	}
	.tear {
		stroke-dasharray: 8 9;
		animation: tear 0.45s linear infinite;
	}
	.sweat {
		transform-box: fill-box;
		animation: sweat 1.5s ease-in infinite;
	}

	@keyframes float {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3%);
		}
	}
	@keyframes bounce {
		0%,
		100% {
			transform: translateY(0) scale(1.05, 0.95);
		}
		45% {
			transform: translateY(-13%) scale(0.97, 1.03);
		}
	}
	@keyframes jump {
		0%,
		100% {
			transform: translateY(0) rotate(0) scale(1.06, 0.94);
		}
		30% {
			transform: translateY(-20%) rotate(-7deg) scale(0.97, 1.03);
		}
		60% {
			transform: translateY(-17%) rotate(7deg);
		}
	}
	@keyframes sob {
		0%,
		100% {
			transform: translateY(0) rotate(-1.3deg);
		}
		50% {
			transform: translateY(1.6%) rotate(1.3deg) scale(1.01, 0.985);
		}
	}
	@keyframes shadow {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.28;
		}
		45% {
			transform: scale(0.75);
			opacity: 0.16;
		}
	}
	@keyframes blink {
		0%,
		92%,
		100% {
			transform: scaleY(1);
		}
		95% {
			transform: scaleY(0.1);
		}
	}
	@keyframes twinkle {
		from {
			transform: scale(0.9) rotate(-8deg);
		}
		to {
			transform: scale(1.15) rotate(8deg);
		}
	}
	@keyframes tear {
		to {
			stroke-dashoffset: -17;
		}
	}
	@keyframes sweat {
		0% {
			transform: translateY(-3px);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translateY(16px);
			opacity: 0;
		}
	}
</style>
