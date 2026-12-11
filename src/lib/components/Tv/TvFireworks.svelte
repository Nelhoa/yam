<script lang="ts" context="module">
	/**
	 * Qualité des effets (1 = complète). Elle baisse toute seule quand l'écran n'arrive pas
	 * à suivre, et reste basse tant que la page est ouverte.
	 */
	let quality = 1;
</script>

<script lang="ts">
	import { createEventDispatcher, onMount } from 'svelte';

	/**
	 * Effets plein écran : feux d'artifice, confettis, pluie de larmes.
	 * Deux calques : les étincelles s'effacent en fondu (elles laissent une traînée),
	 * les confettis et les gouttes sont redessinés nets à chaque image.
	 * La boucle d'animation ne tourne que tant qu'il reste des particules.
	 *
	 * Pour rester fluide sur une télé, les calques sont dessinés en 720p au plus (puis étirés),
	 * et le nombre de particules diminue si les images prennent trop de temps.
	 *
	 * Événements `launch` (une fusée part) et `burst` (elle explose), avec `x` entre 0 (gauche)
	 * et 1 (droite) : la page s'en sert pour jouer le son au bon moment, du bon côté.
	 */
	const dispatch = createEventDispatcher<{ launch: { x: number }; burst: { x: number } }>();

	type Particle = {
		kind: 'rocket' | 'spark' | 'confetti' | 'drop';
		x: number;
		y: number;
		vx: number;
		vy: number;
		age: number;
		ttl: number;
		color: string;
		/** Teinte de l'explosion, pour une fusée */
		hue: number;
		size: number;
		rot: number;
		spin: number;
		targetY: number;
	};

	const HUES = [45, 0, 330, 195, 275, 130, 25];
	const GOLD = [45, 38, 52];
	/** Au-delà de cette durée moyenne par image (ms), on allège les effets */
	const TOO_SLOW = 38;
	/** Nombre d'images sur lequel on fait la moyenne */
	const SAMPLE = 40;

	let trailCanvas: HTMLCanvasElement;
	let cleanCanvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let clean: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let unit = 1; // 1 = écran 1080p
	let cap = 0;
	let particles: Particle[] = [];
	let timers: ReturnType<typeof setTimeout>[] = [];
	let raf = 0;
	let last = 0;
	// Mesure de fluidité : durée cumulée et nombre d'images de la série en cours
	let sampleMs = 0;
	let samples = 0;

	const rand = (min: number, max: number) => min + Math.random() * (max - min);
	const pick = (list: number[]) => list[Math.floor(Math.random() * list.length)] ?? 45;
	const hsl = (hue: number, light: number) => `hsl(${hue}, 100%, ${Math.round(light)}%)`;
	const scaled = (count: number) => Math.max(1, Math.round(count * quality));
	const wantedCap = () => (quality > 0.6 ? 720 : 540);

	function resize() {
		cap = wantedCap();
		const ratio = Math.min(1, cap / Math.max(1, window.innerHeight));
		W = trailCanvas.width = cleanCanvas.width = Math.round(window.innerWidth * ratio);
		H = trailCanvas.height = cleanCanvas.height = Math.round(window.innerHeight * ratio);
		unit = H / 1080;
	}

	function later(fn: () => void, ms: number) {
		const timer = setTimeout(() => {
			timers = timers.filter((t) => t !== timer);
			fn();
			start();
		}, ms);
		timers.push(timer);
	}

	function start() {
		if (raf || !ctx || !clean) return;
		// La qualité a baissé pendant l'effet précédent : on repart sur des calques plus petits
		if (cap !== wantedCap()) resize();
		last = performance.now();
		sampleMs = samples = 0;
		raf = requestAnimationFrame(frame);
	}

	function particle(kind: Particle['kind'], values: Partial<Particle>): Particle {
		return {
			kind,
			x: 0,
			y: 0,
			vx: 0,
			vy: 0,
			age: 0,
			ttl: 1,
			color: '#fff',
			hue: 45,
			size: 3,
			rot: 0,
			spin: 0,
			targetY: 0,
			...values
		};
	}

	function rocket(hues = HUES) {
		const targetY = rand(0.14, 0.46) * H;
		const x = rand(0.1, 0.9);
		const hue = pick(hues);
		dispatch('launch', { x });
		particles.push(
			particle('rocket', {
				x: x * W,
				y: H + 10,
				vx: rand(-40, 40) * unit,
				vy: -(H - targetY) / 0.75,
				ttl: 3,
				color: hsl(hue, 80),
				hue,
				size: 3 * unit,
				targetY
			})
		);
	}

	function explode(from: Particle, into: Particle[]) {
		const count = scaled(rand(34, 46));
		const speed = rand(380, 560) * unit;
		const second = pick(HUES);
		const ring = Math.random() < 0.3;
		for (let i = 0; i < count; i++) {
			const angle = (i / count) * Math.PI * 2 + rand(-0.06, 0.06);
			const velocity = speed * (ring ? rand(0.92, 1) : Math.sqrt(Math.random()));
			into.push(
				particle('spark', {
					x: from.x,
					y: from.y,
					vx: Math.cos(angle) * velocity,
					vy: Math.sin(angle) * velocity,
					ttl: rand(0.9, 1.6),
					color: hsl(Math.random() < 0.3 ? second : from.hue, rand(58, 72)),
					size: rand(2.4, 3.8) * unit
				})
			);
		}
	}

	/**
	 * Si les images traînent pendant toute une série (et pas juste un à-coup), on enlève tout de
	 * suite une particule sur deux et on en créera moins ensuite.
	 */
	function watchSpeed(elapsed: number, alive: Particle[]) {
		// Peu de particules : rien à mesurer. Très longue pause : l'onglet était caché.
		if (alive.length < 30 || elapsed > 250) return alive;
		sampleMs += elapsed;
		samples += 1;
		if (samples < SAMPLE) return alive;
		const average = sampleMs / samples;
		sampleMs = samples = 0;
		if (average < TOO_SLOW || quality <= 0.4) return alive;
		quality = Math.max(0.4, quality * 0.7);
		return alive.filter((p, i) => p.kind === 'rocket' || i % 2 === 0);
	}

	function frame(now: number) {
		if (!ctx || !clean) return;
		const elapsed = now - last;
		const dt = Math.min(0.05, elapsed / 1000);
		last = now;

		// On efface en fondu : les étincelles laissent une traînée
		ctx.globalCompositeOperation = 'destination-out';
		ctx.globalAlpha = 1;
		ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
		ctx.fillRect(0, 0, W, H);
		ctx.globalCompositeOperation = 'lighter';
		clean.setTransform(1, 0, 0, 1, 0, 0);
		clean.clearRect(0, 0, W, H);

		const gravity = 520 * unit;
		let alive: Particle[] = [];
		let drops = 0;
		for (const p of particles) {
			p.age += dt;
			if (p.kind === 'rocket') {
				p.vy += gravity * 0.35 * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				if (p.y <= p.targetY || p.vy >= 0) {
					explode(p, alive);
					dispatch('burst', { x: W ? p.x / W : 0.5 });
					continue;
				}
				ctx.globalAlpha = 0.9;
				ctx.fillStyle = p.color;
				ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
			} else if (p.kind === 'spark') {
				const drag = Math.exp(-2.1 * dt);
				p.vx *= drag;
				p.vy = p.vy * drag + gravity * 0.45 * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				const fade = 1 - (p.age / p.ttl) ** 2;
				if (fade > 0) {
					ctx.globalAlpha = fade;
					ctx.fillStyle = p.color;
					ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
				}
			} else if (p.kind === 'confetti') {
				p.vy = Math.min(p.vy + gravity * 0.3 * dt, 620 * unit);
				p.vx += Math.sin(p.age * 3 + p.rot) * 30 * unit * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.rot += p.spin * dt;
				// Rotation + bascule du confetti, sans save/restore (plus léger)
				const cos = Math.cos(p.rot);
				const sin = Math.sin(p.rot);
				const tilt = Math.cos(p.age * p.spin);
				clean.setTransform(cos, sin, -sin * tilt, cos * tilt, p.x, p.y);
				clean.fillStyle = p.color;
				clean.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
			} else {
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				drops += 1;
			}
			if (p.age < p.ttl && p.y < H + 40) alive.push(p);
		}

		if (drops) {
			// Toutes les gouttes en un seul tracé
			clean.setTransform(1, 0, 0, 1, 0, 0);
			clean.strokeStyle = 'rgba(140, 200, 240, 0.8)';
			clean.lineWidth = 3 * unit;
			clean.lineCap = 'round';
			clean.beginPath();
			for (const p of alive) {
				if (p.kind !== 'drop') continue;
				clean.moveTo(p.x, p.y);
				clean.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
			}
			clean.stroke();
		}

		alive = watchSpeed(elapsed, alive);
		particles = alive;

		if (particles.length || timers.length) {
			raf = requestAnimationFrame(frame);
		} else {
			raf = 0;
			ctx.clearRect(0, 0, W, H);
			clean.setTransform(1, 0, 0, 1, 0, 0);
			clean.clearRect(0, 0, W, H);
		}
	}

	/** Tire `count` fusées réparties sur `over` millisecondes. */
	export function fireworks(count = 5, over = 1500, gold = false) {
		for (let i = 0; i < count; i++) {
			later(() => rocket(gold ? GOLD : HUES), (i / count) * over + rand(0, 120));
		}
		start();
	}

	/** Pluie de confettis depuis le haut de l'écran. */
	export function confetti(count = 60, gold = false) {
		const total = scaled(count);
		for (let i = 0; i < total; i++) {
			particles.push(
				particle('confetti', {
					x: rand(0.05, 0.95) * W,
					y: rand(-0.35, -0.02) * H,
					vx: rand(-70, 70) * unit,
					vy: rand(180, 420) * unit,
					ttl: 5,
					color: hsl(pick(gold ? GOLD : HUES), rand(55, 68)),
					size: rand(12, 19) * unit,
					rot: rand(0, Math.PI * 2),
					spin: rand(-7, 7)
				})
			);
		}
		start();
	}

	/** Averse de larmes pendant `over` millisecondes. */
	export function rain(count = 60, over = 2400) {
		const total = scaled(count);
		for (let i = 0; i < total; i++) {
			later(
				() => {
					particles.push(
						particle('drop', {
							x: rand(-0.05, 1) * W,
							y: -30,
							vx: 90 * unit,
							vy: rand(950, 1300) * unit,
							ttl: 2
						})
					);
				},
				rand(0, over)
			);
		}
		start();
	}

	/** Bouquet final : fusées en continu + confettis dorés. */
	export function finale(duration = 10000) {
		for (let t = 0; t < duration; t += rand(380, 620)) later(() => rocket(), t);
		confetti(70, true);
		later(() => confetti(60), duration * 0.45);
	}

	export function stop() {
		timers.forEach(clearTimeout);
		timers = [];
		particles = [];
	}

	onMount(() => {
		ctx = trailCanvas.getContext('2d');
		clean = cleanCanvas.getContext('2d');
		resize();
		window.addEventListener('resize', resize);
		return () => {
			window.removeEventListener('resize', resize);
			stop();
			cancelAnimationFrame(raf);
		};
	});
</script>

<canvas bind:this={trailCanvas} class="fx"></canvas>
<canvas bind:this={cleanCanvas} class="fx"></canvas>

<style>
	.fx {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
