<script lang="ts">
	import { onMount } from 'svelte';

	/**
	 * Effets plein écran : feux d'artifice, confettis, pluie de larmes.
	 * Deux calques : les étincelles s'effacent en fondu (elles laissent une traînée),
	 * les confettis et les gouttes sont redessinés nets à chaque image.
	 * La boucle d'animation ne tourne que tant qu'il reste des particules.
	 */

	type Particle = {
		kind: 'rocket' | 'spark' | 'confetti' | 'drop';
		x: number;
		y: number;
		vx: number;
		vy: number;
		age: number;
		ttl: number;
		hue: number;
		light: number;
		size: number;
		rot: number;
		spin: number;
		targetY: number;
	};

	const HUES = [45, 0, 330, 195, 275, 130, 25];
	const GOLD = [45, 38, 52];

	let trailCanvas: HTMLCanvasElement;
	let cleanCanvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let clean: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let unit = 1; // 1 = écran 1080p
	let particles: Particle[] = [];
	let timers: ReturnType<typeof setTimeout>[] = [];
	let raf = 0;
	let last = 0;

	const rand = (min: number, max: number) => min + Math.random() * (max - min);
	const pick = (list: number[]) => list[Math.floor(Math.random() * list.length)] ?? 45;

	function resize() {
		W = trailCanvas.width = cleanCanvas.width = window.innerWidth;
		H = trailCanvas.height = cleanCanvas.height = window.innerHeight;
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
		last = performance.now();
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
			hue: 45,
			light: 60,
			size: 3,
			rot: 0,
			spin: 0,
			targetY: 0,
			...values
		};
	}

	function rocket(hues = HUES) {
		const targetY = rand(0.14, 0.46) * H;
		particles.push(
			particle('rocket', {
				x: rand(0.1, 0.9) * W,
				y: H + 10,
				vx: rand(-40, 40) * unit,
				vy: -(H - targetY) / 0.75,
				ttl: 3,
				hue: pick(hues),
				size: 3.2 * unit,
				targetY
			})
		);
	}

	function explode(from: Particle, into: Particle[]) {
		const count = Math.round(rand(55, 75));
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
					ttl: rand(0.9, 1.7),
					hue: Math.random() < 0.3 ? second : from.hue,
					light: rand(58, 72),
					size: rand(2.2, 3.8) * unit
				})
			);
		}
	}

	function frame(now: number) {
		if (!ctx || !clean) return;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;

		// On efface en fondu : les étincelles laissent une traînée
		ctx.globalCompositeOperation = 'destination-out';
		ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
		ctx.fillRect(0, 0, W, H);
		clean.clearRect(0, 0, W, H);

		const gravity = 520 * unit;
		const alive: Particle[] = [];
		for (const p of particles) {
			p.age += dt;
			if (p.kind === 'rocket') {
				p.vy += gravity * 0.35 * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				if (p.y <= p.targetY || p.vy >= 0) {
					explode(p, alive);
					continue;
				}
				ctx.globalCompositeOperation = 'lighter';
				ctx.fillStyle = `hsla(${p.hue}, 100%, 80%, 0.9)`;
				ctx.beginPath();
				ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
				ctx.fill();
			} else if (p.kind === 'spark') {
				const drag = Math.exp(-2.1 * dt);
				p.vx *= drag;
				p.vy = p.vy * drag + gravity * 0.45 * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				const fade = 1 - (p.age / p.ttl) ** 2;
				ctx.globalCompositeOperation = 'lighter';
				ctx.fillStyle = `hsla(${p.hue}, 100%, ${p.light}%, ${Math.max(0, fade)})`;
				ctx.beginPath();
				ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
				ctx.fill();
			} else if (p.kind === 'confetti') {
				p.vy = Math.min(p.vy + gravity * 0.3 * dt, 620 * unit);
				p.vx += Math.sin(p.age * 3 + p.rot) * 30 * unit * dt;
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				p.rot += p.spin * dt;
				clean.save();
				clean.translate(p.x, p.y);
				clean.rotate(p.rot);
				clean.scale(1, Math.cos(p.age * p.spin));
				clean.fillStyle = `hsl(${p.hue}, 90%, ${p.light}%)`;
				clean.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
				clean.restore();
			} else {
				p.x += p.vx * dt;
				p.y += p.vy * dt;
				clean.strokeStyle = `hsla(199, 95%, ${p.light}%, 0.85)`;
				clean.lineWidth = p.size;
				clean.lineCap = 'round';
				clean.beginPath();
				clean.moveTo(p.x, p.y);
				clean.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
				clean.stroke();
			}
			if (p.age < p.ttl && p.y < H + 40) alive.push(p);
		}
		particles = alive;

		if (particles.length || timers.length) {
			raf = requestAnimationFrame(frame);
		} else {
			raf = 0;
			ctx.clearRect(0, 0, W, H);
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
	export function confetti(count = 80, gold = false) {
		for (let i = 0; i < count; i++) {
			particles.push(
				particle('confetti', {
					x: rand(0.05, 0.95) * W,
					y: rand(-0.35, -0.02) * H,
					vx: rand(-70, 70) * unit,
					vy: rand(180, 420) * unit,
					ttl: 5,
					hue: pick(gold ? GOLD : HUES),
					light: rand(52, 66),
					size: rand(11, 19) * unit,
					rot: rand(0, Math.PI * 2),
					spin: rand(-7, 7)
				})
			);
		}
		start();
	}

	/** Averse de larmes pendant `over` millisecondes. */
	export function rain(count = 80, over = 2400) {
		for (let i = 0; i < count; i++) {
			later(
				() => {
					particles.push(
						particle('drop', {
							x: rand(-0.05, 1) * W,
							y: -30,
							vx: 90 * unit,
							vy: rand(950, 1300) * unit,
							ttl: 2,
							light: rand(70, 82),
							size: rand(2.6, 4) * unit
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
		for (let t = 0; t < duration; t += rand(260, 480)) later(() => rocket(), t);
		confetti(120, true);
		later(() => confetti(100), duration * 0.45);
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
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
