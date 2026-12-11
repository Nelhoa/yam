import { writable } from 'svelte/store';
import type { Mood } from './tv-events';

/**
 * Les sons de la page télé, fabriqués à la volée avec la Web Audio API :
 * aucun fichier à télécharger, donc rien à attendre sur la télé.
 *
 * `scheduleSound` ne fait que programmer des notes sur un contexte audio : il marche aussi
 * sur un OfflineAudioContext, ce qui permet de contrôler les niveaux sans haut-parleur.
 */

export type SoundName = Mood | 'lead' | 'final' | 'boom' | 'launch';
export const SOUND_NAMES: SoundName[] = [
	'good',
	'great',
	'jackpot',
	'meh',
	'sad',
	'lead',
	'final',
	'boom',
	'launch'
];

export type SoundOptions = {
	/** -1 = tout à gauche, 1 = tout à droite */
	pan?: number;
	gain?: number;
};

// ---------- Les instruments ----------

type Out = { ctx: BaseAudioContext; node: AudioNode };

const SILENT = 0.0001;
const VOLUME = 0.8;

const N = {
	B3: 246.94,
	C4: 261.63,
	Db4: 277.18,
	D4: 293.66,
	E4: 329.63,
	G4: 392,
	C5: 523.25,
	E5: 659.25,
	G5: 783.99,
	C6: 1046.5,
	E6: 1318.51,
	G6: 1567.98,
	C7: 2093
};
const SPARKLE = [N.C6, N.E6, N.G6, N.C7, N.G6, N.E6];

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext) {
	let buffer = noiseBuffers.get(ctx);
	if (!buffer) {
		buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		noiseBuffers.set(ctx, buffer);
	}
	return buffer;
}

type Tone = {
	freq: number;
	at: number;
	dur: number;
	gain: number;
	type?: OscillatorType;
	attack?: number;
	/** Fréquence atteinte à la fin de la note (glissando) */
	to?: number;
};

/** Note qui s'éteint toute seule (cloche, percussion). */
function tone(out: Out, { freq, at, dur, gain, type = 'sine', attack = 0.006, to }: Tone) {
	const osc = out.ctx.createOscillator();
	const amp = out.ctx.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freq, at);
	if (to) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
	amp.gain.setValueAtTime(SILENT, at);
	amp.gain.linearRampToValueAtTime(gain, at + attack);
	amp.gain.exponentialRampToValueAtTime(SILENT, at + dur);
	osc.connect(amp).connect(out.node);
	osc.start(at);
	osc.stop(at + dur + 0.02);
}

type Hiss = {
	at: number;
	dur: number;
	gain: number;
	filter: BiquadFilterType;
	freq: number;
	to?: number;
	q?: number;
	attack?: number;
	hold?: number;
};

/** Souffle filtré : caisse claire, cymbale, explosion, pluie. */
function hiss(
	out: Out,
	{ at, dur, gain, filter: type, freq, to, q = 0.8, attack = 0.004, hold = 0 }: Hiss
) {
	const { ctx } = out;
	const source = ctx.createBufferSource();
	const filter = ctx.createBiquadFilter();
	const amp = ctx.createGain();
	source.buffer = noiseBuffer(ctx);
	source.loop = true;
	filter.type = type;
	filter.Q.value = q;
	filter.frequency.setValueAtTime(freq, at);
	if (to) filter.frequency.exponentialRampToValueAtTime(to, at + dur);
	amp.gain.setValueAtTime(SILENT, at);
	amp.gain.linearRampToValueAtTime(gain, at + attack);
	amp.gain.setValueAtTime(gain, at + attack + hold);
	amp.gain.exponentialRampToValueAtTime(SILENT, at + dur);
	source.connect(filter).connect(amp).connect(out.node);
	source.start(at, Math.random() * 1.5);
	source.stop(at + dur + 0.02);
}

function bell(out: Out, freq: number, at: number, gain: number, dur = 0.7) {
	tone(out, { freq, at, dur, gain });
	tone(out, { freq: freq * 2, at, dur: dur * 0.6, gain: gain * 0.3 });
	tone(out, { freq: freq * 4.2, at, dur: 0.09, gain: gain * 0.15 });
}

/** Cuivre de fanfare : deux dents de scie légèrement désaccordées, filtre qui s'ouvre à l'attaque. */
function brass(out: Out, freq: number, at: number, dur: number, gain: number) {
	const { ctx } = out;
	const filter = ctx.createBiquadFilter();
	const amp = ctx.createGain();
	filter.type = 'lowpass';
	filter.Q.value = 1.2;
	filter.frequency.setValueAtTime(freq * 1.5, at);
	filter.frequency.exponentialRampToValueAtTime(freq * 5, at + 0.05);
	filter.frequency.exponentialRampToValueAtTime(freq * 3, at + dur);
	amp.gain.setValueAtTime(SILENT, at);
	amp.gain.linearRampToValueAtTime(gain, at + 0.025);
	amp.gain.setValueAtTime(gain, at + dur);
	amp.gain.exponentialRampToValueAtTime(SILENT, at + dur + 0.12);
	for (const detune of [-7, 7]) {
		const osc = ctx.createOscillator();
		osc.type = 'sawtooth';
		osc.frequency.value = freq;
		osc.detune.value = detune;
		osc.connect(filter);
		osc.start(at);
		osc.stop(at + dur + 0.15);
	}
	filter.connect(amp).connect(out.node);
}

/** Trombone qui se plaint : la note s'affaisse, le filtre fait « wah ». */
function trombone(
	out: Out,
	freq: number,
	at: number,
	dur: number,
	gain: number,
	sag = 0.97,
	vibrato = false
) {
	const { ctx } = out;
	const osc = ctx.createOscillator();
	const filter = ctx.createBiquadFilter();
	const amp = ctx.createGain();
	osc.type = 'sawtooth';
	osc.frequency.setValueAtTime(freq * 1.015, at);
	osc.frequency.exponentialRampToValueAtTime(freq, at + 0.06);
	osc.frequency.setValueAtTime(freq, at + dur * 0.55);
	osc.frequency.exponentialRampToValueAtTime(freq * sag, at + dur);
	if (vibrato) {
		const lfo = ctx.createOscillator();
		const depth = ctx.createGain();
		lfo.frequency.value = 5.5;
		depth.gain.setValueAtTime(0, at);
		depth.gain.linearRampToValueAtTime(freq * 0.018, at + dur * 0.5);
		lfo.connect(depth).connect(osc.frequency);
		lfo.start(at);
		lfo.stop(at + dur + 0.12);
	}
	filter.type = 'lowpass';
	filter.Q.value = 2.5;
	filter.frequency.setValueAtTime(freq * 1.2, at);
	filter.frequency.exponentialRampToValueAtTime(freq * 4.5, at + dur * 0.3);
	filter.frequency.exponentialRampToValueAtTime(freq * 1.3, at + dur);
	amp.gain.setValueAtTime(SILENT, at);
	amp.gain.linearRampToValueAtTime(gain, at + 0.04);
	amp.gain.setValueAtTime(gain, at + dur * 0.7);
	amp.gain.exponentialRampToValueAtTime(SILENT, at + dur + 0.08);
	osc.connect(filter).connect(amp).connect(out.node);
	osc.start(at);
	osc.stop(at + dur + 0.12);
}

/** Deux jetons qui s'entrechoquent : un score vient d'être posé. */
function chip(out: Out, at: number) {
	hiss(out, { at, dur: 0.04, gain: 0.3, filter: 'bandpass', freq: 3200, q: 3 });
	hiss(out, { at: at + 0.06, dur: 0.035, gain: 0.2, filter: 'bandpass', freq: 3800, q: 3 });
	tone(out, { freq: 2300, at, dur: 0.035, gain: 0.06, type: 'triangle' });
}

/** Roulement de caisse claire qui monte. */
function roll(out: Out, at: number, dur: number, gain: number) {
	for (let t = 0; t < dur; t += 0.045) {
		const level = gain * (0.25 + (0.75 * t) / dur);
		hiss(out, { at: at + t, dur: 0.05, gain: level, filter: 'highpass', freq: 1400 });
	}
}

function cymbal(out: Out, at: number, dur: number, gain: number) {
	hiss(out, { at, dur, gain, filter: 'highpass', freq: 5200 });
}

function timpani(out: Out, at: number, gain: number) {
	tone(out, { freq: 130, to: 62, at, dur: 0.5, gain, attack: 0.004 });
}

function sparkle(out: Out, at: number, count: number, gain: number) {
	for (let i = 0; i < count; i++) {
		bell(out, SPARKLE[i % SPARKLE.length] ?? N.C6, at + i * 0.105, gain, 0.5);
	}
}

// ---------- Les sons ----------

const SOUNDS: Record<SoundName, (out: Out, at: number) => void> = {
	/** « Pas mal ! » : trois notes de carillon qui montent */
	good(out, at) {
		chip(out, at);
		[N.C5, N.E5, N.G5].forEach((freq, i) => bell(out, freq, at + 0.1 + i * 0.1, 0.2, 0.5));
		bell(out, N.C6, at + 0.42, 0.22, 0.9);
	},
	/** « Superbe ! » : petite fanfare, les feux d'artifice suivent */
	great(out, at) {
		chip(out, at);
		[N.C5, N.E5, N.G5].forEach((freq, i) => brass(out, freq, at + 0.1 + i * 0.11, 0.09, 0.1));
		[N.C5, N.E5, N.G5, N.C6].forEach((freq) => brass(out, freq, at + 0.44, 0.55, 0.06));
		sparkle(out, at + 0.46, 3, 0.09);
	},
	/** Yam : roulement de tambour, montée, grand accord et pluie de clochettes */
	jackpot(out, at) {
		roll(out, at, 0.7, 0.2);
		[N.C5, N.E5, N.G5, N.C6].forEach((freq, i) => brass(out, freq, at + 0.7 + i * 0.12, 0.1, 0.1));
		const hit = at + 1.2;
		[N.C4, N.G4, N.C5, N.E5, N.G5, N.C6].forEach((freq) => brass(out, freq, hit, 1.4, 0.05));
		cymbal(out, hit, 1.8, 0.16);
		timpani(out, hit, 0.4);
		sparkle(out, hit + 0.1, 15, 0.06);
	},
	/** « Bof… » : deux notes qui retombent */
	meh(out, at) {
		chip(out, at);
		trombone(out, N.E4, at + 0.12, 0.2, 0.13);
		trombone(out, N.C4, at + 0.38, 0.42, 0.13, 0.92);
	},
	/** Case barrée : le trombone triste, sous la pluie */
	sad(out, at) {
		[N.D4, N.Db4, N.C4].forEach((freq, i) => trombone(out, freq, at + 0.1 + i * 0.42, 0.34, 0.16));
		trombone(out, N.B3, at + 1.36, 1.2, 0.16, 0.9, true);
		hiss(out, {
			at: at + 0.2,
			dur: 2.8,
			hold: 1.6,
			attack: 0.5,
			gain: 0.03,
			filter: 'bandpass',
			freq: 4200,
			q: 0.5
		});
	},
	/** Nouveau leader : « ta-ta-taaa » et coup de cymbale */
	lead(out, at) {
		roll(out, at, 0.36, 0.16);
		brass(out, N.G4, at + 0.36, 0.08, 0.1);
		brass(out, N.G4, at + 0.48, 0.08, 0.1);
		[N.C5, N.E5, N.G5].forEach((freq) => brass(out, freq, at + 0.6, 0.7, 0.07));
		cymbal(out, at + 0.6, 1.1, 0.12);
	},
	/** Victoire : la fanfare complète */
	final(out, at) {
		roll(out, at, 0.5, 0.18);
		timpani(out, at + 0.5, 0.35);
		const melody: [freq: number, start: number, dur: number][] = [
			[N.G4, 0.5, 0.12],
			[N.C5, 0.66, 0.12],
			[N.E5, 0.82, 0.12],
			[N.G5, 0.98, 0.38],
			[N.E5, 1.42, 0.12],
			[N.G5, 1.58, 0.12]
		];
		melody.forEach(([freq, start, dur]) => brass(out, freq, at + start, dur, 0.11));
		[N.C4, N.G4].forEach((freq) => brass(out, freq, at + 0.5, 1.2, 0.04));
		cymbal(out, at + 0.98, 0.8, 0.08);
		const hit = at + 1.76;
		[N.C4, N.G4, N.C5, N.E5, N.G5, N.C6].forEach((freq) => brass(out, freq, hit, 1.9, 0.05));
		cymbal(out, hit, 2.4, 0.16);
		timpani(out, hit, 0.4);
		sparkle(out, hit + 0.15, 18, 0.06);
	},
	/** Une fusée explose, puis les étincelles crépitent en retombant */
	boom(out, at) {
		hiss(out, { at, dur: 0.9, gain: 0.34, filter: 'lowpass', freq: 2400, to: 140, q: 0.7 });
		tone(out, { freq: 120, to: 42, at, dur: 0.38, gain: 0.4, attack: 0.004 });
		for (let i = 0; i < 9; i++) {
			hiss(out, {
				at: at + 0.18 + Math.random() * 0.8,
				dur: 0.025,
				gain: 0.03 + Math.random() * 0.05,
				filter: 'highpass',
				freq: 3800
			});
		}
	},
	/** Une fusée part en sifflant */
	launch(out, at) {
		tone(out, { freq: 520, to: 1500, at, dur: 0.7, gain: 0.05, attack: 0.25 });
		hiss(out, {
			at,
			dur: 0.7,
			gain: 0.03,
			attack: 0.3,
			filter: 'bandpass',
			freq: 2200,
			to: 4200,
			q: 2
		});
	}
};

/** Programme le son `name` à l'instant `at` (horloge du contexte audio). */
export function scheduleSound(
	ctx: BaseAudioContext,
	output: AudioNode,
	name: SoundName,
	at: number,
	{ pan = 0, gain = 1 }: SoundOptions = {}
) {
	let node = output;
	if (gain !== 1) {
		const level = ctx.createGain();
		level.gain.value = gain;
		level.connect(node);
		node = level;
	}
	if (pan && 'createStereoPanner' in ctx) {
		const panner = ctx.createStereoPanner();
		panner.pan.value = Math.max(-1, Math.min(1, pan));
		panner.connect(node);
		node = panner;
	}
	SOUNDS[name]({ ctx, node }, at);
}

/** Sortie commune : volume général puis limiteur, pour que plusieurs sons superposés ne saturent pas. */
export function createOutput(ctx: BaseAudioContext) {
	const master = ctx.createGain();
	const limiter = ctx.createDynamicsCompressor();
	master.gain.value = VOLUME;
	limiter.threshold.value = -12;
	limiter.knee.value = 10;
	limiter.ratio.value = 8;
	limiter.attack.value = 0.003;
	limiter.release.value = 0.25;
	master.connect(limiter).connect(ctx.destination);
	return master;
}

// ---------- Le haut-parleur de la télé ----------

/**
 * - `unsupported` : pas de son possible sur ce navigateur
 * - `blocked` : le navigateur attend un geste (clic, touche) avant d'autoriser le son
 * - `on` / `muted` : son actif / coupé par l'utilisateur
 */
export type SoundStatus = 'unsupported' | 'blocked' | 'on' | 'muted';
export const soundStatus = writable<SoundStatus>('unsupported');

const MUTE_KEY = 'yam-tv-muted';
/** Délai minimal entre deux sons identiques : un bouquet final tire beaucoup de fusées */
const MIN_GAP: Partial<Record<SoundName, number>> = { boom: 80, launch: 220 };

let live: AudioContext | undefined;
let master: GainNode | undefined;
let muted = false;
let unlockedAt = -Infinity;
let lastPlayed: Partial<Record<SoundName, number>> = {};

function refresh() {
	soundStatus.set(
		!live ? 'unsupported' : muted ? 'muted' : live.state === 'running' ? 'on' : 'blocked'
	);
}

/** À appeler quand la page télé s'affiche. Renvoie la fonction qui coupe tout. */
export function startSound() {
	const AudioCtor =
		window.AudioContext ??
		(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtor || live) return () => undefined;

	const context = new AudioCtor();
	live = context;
	master = createOutput(context);
	muted = localStorage.getItem(MUTE_KEY) === '1';
	if (muted) master.gain.value = 0;
	lastPlayed = {};
	context.onstatechange = refresh;

	// La plupart des navigateurs n'autorisent le son qu'après un geste : le premier clic,
	// ou la première touche de la télécommande, le débloque.
	const unlock = () => {
		if (context.state === 'running') return;
		unlockedAt = performance.now();
		context.resume().catch(() => undefined);
	};
	const onKey = (event: KeyboardEvent) => {
		unlock();
		if (event.key === 'm' || event.key === 'M') toggleMute();
	};
	window.addEventListener('pointerdown', unlock);
	window.addEventListener('touchend', unlock);
	window.addEventListener('keydown', onKey);
	// Certains écrans (Chromecast) laissent le son démarrer tout seul : on tente
	context.resume().catch(() => undefined);
	refresh();

	return () => {
		window.removeEventListener('pointerdown', unlock);
		window.removeEventListener('touchend', unlock);
		window.removeEventListener('keydown', onKey);
		context.onstatechange = null;
		context.close().catch(() => undefined);
		live = undefined;
		master = undefined;
		refresh();
	};
}

export function playSound(name: SoundName, options: SoundOptions = {}) {
	if (!live || !master || muted || live.state !== 'running') return;
	const now = performance.now();
	if (now - (lastPlayed[name] ?? -Infinity) < (MIN_GAP[name] ?? 0)) return;
	lastPlayed[name] = now;
	scheduleSound(live, master, name, live.currentTime + 0.03, options);
}

export function toggleMute() {
	if (!live || !master) return;
	// Le geste qui vient de débloquer le son ne doit pas le recouper aussitôt
	if (!muted && (live.state !== 'running' || performance.now() - unlockedAt < 800)) {
		live.resume().catch(() => undefined);
		return;
	}
	muted = !muted;
	localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
	master.gain.setTargetAtTime(muted ? 0 : VOLUME, live.currentTime, 0.02);
	if (!muted) live.resume().catch(() => undefined);
	refresh();
}
