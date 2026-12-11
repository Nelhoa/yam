import type { TvPlayer, TvRow, TvState } from './tv-cast';

/**
 * Logique de la vue TV : la télé reçoit l'état complet de la partie à chaque modification
 * et en déduit elle-même ce qui vient de se passer (coup joué, bonus, changement de leader,
 * fin de partie) en comparant avec l'état précédent.
 */

export type TvGame = NonNullable<TvState>;

/** Du meilleur au pire : Yam, très bon coup, coup correct, petit coup, case barrée. */
export type Mood = 'jackpot' | 'great' | 'good' | 'meh' | 'sad';

export type ScoreEvent = {
	kind: 'score';
	playerId: number;
	player: string;
	row: string;
	score: number;
	mood: Mood;
	/** Position de la case dans la grille (absente pour un bonus obtenu seul) */
	cell?: { g: number; r: number };
	/** Cases calculées gagnées grâce à ce coup (Bonus, Boost…) */
	bonuses: { name: string; score: number }[];
};
export type LeadEvent = { kind: 'lead'; playerId: number; player: string; score: number };
export type FinalEvent = {
	kind: 'final';
	winners: { id: number; name: string }[];
	score: number;
	lastId?: number;
};
export type TvEvent = ScoreEvent | LeadEvent | FinalEvent;

export const PLAYER_COLORS = [
	'#e5484d',
	'#3b82f6',
	'#f59e0b',
	'#a855f7',
	'#14b8a6',
	'#ec4899',
	'#f97316',
	'#84cc16'
];

/** Accepte aussi l'ancien format (lignes = simples chaînes) d'un téléphone pas encore rechargé. */
export function normalizeState(raw: unknown): TvState {
	const state = raw as TvGame | null;
	if (!state || !Array.isArray(state.players) || !Array.isArray(state.groups)) return null;
	const selected = state.selected;
	const valid =
		!!selected &&
		[selected.playerId, selected.group, selected.cell].every((n) => typeof n === 'number');
	return {
		...state,
		selected: valid ? selected : undefined,
		groups: state.groups.map((group) => ({
			...group,
			rows: (group.rows as (TvRow | string)[]).map((row) =>
				typeof row === 'string' ? { name: row } : row
			)
		}))
	};
}

export type Ranked = TvPlayer & { rank: number };

/** Classement par score décroissant, avec ex aequo (1, 2, 2, 4…). */
export function rankPlayers(players: TvPlayer[]): Ranked[] {
	const sorted = [...players].sort((a, b) => b.score - a.score);
	return sorted.map((p) => ({ ...p, rank: sorted.findIndex((o) => o.score === p.score) + 1 }));
}

export function isFinished(game: TvGame | null) {
	return !!game && game.players.length > 0 && game.players.every((p) => p.progress >= 1);
}

export function sameGame(a: TvGame | null, b: TvGame | null) {
	if (!a || !b) return false;
	if (a.gameId !== undefined && b.gameId !== undefined && a.gameId !== b.gameId) return false;
	return (
		a.title === b.title &&
		a.groups.length === b.groups.length &&
		a.groups.every((group, i) => group.rows.length === b.groups[i]?.rows.length)
	);
}

export function rateScore(score: number, row: TvRow): Mood {
	if (score <= 0) return 'sad';
	const name = row.name.trim().toLowerCase();
	if (name === 'yam' || name === 'yams') return 'jackpot';
	// Combinaison à valeur fixe (suite, full, carré…) : la réussir est déjà un beau coup
	if (row.max !== undefined && row.min === row.max) return 'great';
	// Le « Moins » se joue bas : ni bon ni mauvais vu de la télé
	if (name === 'moins' || !row.max) return 'good';
	const ratio = score / row.max;
	if (ratio >= 0.8) return 'great';
	if (ratio >= 0.5) return 'good';
	return 'meh';
}

/** Au-delà, on considère que la télé rattrape un retard : pas d'animation coup par coup. */
const MAX_SCORE_EVENTS = 2;

function soleLeader(players: TvPlayer[]) {
	const max = Math.max(0, ...players.map((p) => p.score));
	if (max <= 0) return undefined;
	const top = players.filter((p) => p.score === max);
	return top.length === 1 ? top[0] : undefined;
}

export function diffStates(prev: TvGame | null, next: TvGame | null): TvEvent[] {
	if (!prev || !next || !sameGame(prev, next)) return [];

	const scoreEvents: ScoreEvent[] = [];
	for (const player of next.players) {
		const before = prev.players.find((p) => p.id === player.id);
		if (!before) continue;

		const played: ScoreEvent[] = [];
		const bonuses: ScoreEvent['bonuses'] = [];
		player.groups.forEach((group, g) =>
			group.cells.forEach((cell, r) => {
				const old = before.groups[g]?.cells[r];
				const row = next.groups[g]?.rows[r];
				if (!old || !row) return;
				if (cell.editable) {
					if (cell.done && (!old.done || old.score !== cell.score)) {
						played.push({
							kind: 'score',
							playerId: player.id,
							player: player.name,
							row: row.name,
							score: cell.score,
							mood: rateScore(cell.score, row),
							cell: { g, r },
							bonuses: []
						});
					}
				} else if (cell.score > old.score) {
					bonuses.push({ name: row.name, score: cell.score - old.score });
				}
			})
		);

		const last = played[played.length - 1];
		if (last && bonuses.length) {
			last.bonuses = bonuses;
			if (last.mood !== 'jackpot') last.mood = 'great';
		} else if (bonuses.length) {
			played.push({
				kind: 'score',
				playerId: player.id,
				player: player.name,
				row: bonuses.map((b) => b.name).join(' + '),
				score: bonuses.reduce((sum, b) => sum + b.score, 0),
				mood: 'great',
				bonuses: []
			});
		}
		scoreEvents.push(...played);
	}

	const events: TvEvent[] = scoreEvents.length <= MAX_SCORE_EVENTS ? [...scoreEvents] : [];

	if (isFinished(next) && !isFinished(prev)) {
		const ranking = rankPlayers(next.players);
		const winners = ranking.filter((p) => p.rank === 1);
		const last = ranking[ranking.length - 1];
		events.push({
			kind: 'final',
			winners: winners.map((p) => ({ id: p.id, name: p.name })),
			score: winners[0]?.score ?? 0,
			lastId: last && last.rank > 1 ? last.id : undefined
		});
		return events;
	}

	const sameSeats =
		prev.players.length === next.players.length &&
		next.players.every((p) => prev.players.some((o) => o.id === p.id));
	const hadScores = prev.players.some((p) => p.score > 0);
	if (sameSeats && hadScores && next.players.length >= 2) {
		const leader = soleLeader(next.players);
		if (leader && leader.id !== soleLeader(prev.players)?.id) {
			events.push({ kind: 'lead', playerId: leader.id, player: leader.name, score: leader.score });
		}
	}
	return events;
}

const DURATIONS = {
	jackpot: 6500,
	great: 4200,
	good: 3200,
	meh: 2800,
	sad: 4200,
	lead: 3600,
	final: 14000
} as const;

/** Durée d'affichage du bandeau, en ms. */
export function eventDuration(event: TvEvent) {
	return event.kind === 'score' ? DURATIONS[event.mood] : DURATIONS[event.kind];
}

const HEADLINES: Record<Mood, string[]> = {
	jackpot: ['YAM !!!'],
	great: ['Superbe !', 'Magnifique !', 'Quel coup !', 'En feu !'],
	good: ['Bien joué !', 'Pas mal !', 'Joli coup !'],
	meh: ['Bof…', 'Petit coup…', 'Peut mieux faire…'],
	sad: ['Aïe…', 'Oh non…', 'Dur dur…', 'Ça pique…']
};

export function headline(mood: Mood, seed: number) {
	const list = HEADLINES[mood];
	return list[Math.abs(seed) % list.length] ?? '';
}
