import { describe, expect, it } from 'vitest';
import type { TvCell, TvPlayer } from './tv-cast';
import {
	diffStates,
	normalizeState,
	rankPlayers,
	rateScore,
	type ScoreEvent,
	type TvGame
} from './tv-events';

// Grille de test : Trois (3–15), Six (6–30), Bonus (calculé) | Moins (5–30), Full (30), Yam (50)
const groups: TvGame['groups'] = [
	{
		name: 'Les nombres',
		rows: [{ name: 'Trois', min: 3, max: 15 }, { name: 'Six', min: 6, max: 30 }, { name: 'Bonus' }]
	},
	{
		name: 'Combinaisons',
		rows: [
			{ name: 'Moins', min: 5, max: 30 },
			{ name: 'Full', min: 30, max: 30 },
			{ name: 'Yam', min: 50, max: 50 }
		]
	}
];

type Sheet = (number | null)[]; // Trois, Six, Moins, Full, Yam — null = pas encore jouée

function player(id: number, name: string, sheet: Sheet): TvPlayer {
	const cell = (value: number | null | undefined): TvCell => ({
		score: value ?? 0,
		done: value !== null && value !== undefined,
		editable: true
	});
	const [trois, six, moins, full, yam] = sheet;
	const bonus = (trois ?? 0) + (six ?? 0) >= 30 ? 35 : 0;
	const numbers = [cell(trois), cell(six), { score: bonus, done: true, editable: false }];
	const combos = [cell(moins), cell(full), cell(yam)];
	const sum = (cells: TvCell[]) => cells.reduce((total, c) => total + c.score, 0);
	return {
		id,
		name,
		score: sum(numbers) + sum(combos),
		progress: sheet.filter((v) => v !== null).length / sheet.length,
		groups: [
			{ subtotal: sum(numbers), cells: numbers },
			{ subtotal: sum(combos), cells: combos }
		]
	};
}

const game = (...players: TvPlayer[]): TvGame => ({ gameId: 1, title: 'Test', groups, players });
const scoreEvents = (events: ReturnType<typeof diffStates>) =>
	events.filter((e): e is ScoreEvent => e.kind === 'score');

describe('rateScore', () => {
	it('note un coup selon sa valeur', () => {
		expect(rateScore(0, { name: 'Full', min: 30, max: 30 })).toBe('sad');
		expect(rateScore(50, { name: 'Yam', min: 50, max: 50 })).toBe('jackpot');
		expect(rateScore(30, { name: 'Full', min: 30, max: 30 })).toBe('great');
		expect(rateScore(24, { name: 'Six', min: 6, max: 30 })).toBe('great');
		expect(rateScore(18, { name: 'Six', min: 6, max: 30 })).toBe('good');
		expect(rateScore(6, { name: 'Six', min: 6, max: 30 })).toBe('meh');
		expect(rateScore(7, { name: 'Moins', min: 5, max: 30 })).toBe('good');
		expect(rateScore(12, { name: 'Ancien format' })).toBe('good');
	});
});

describe('diffStates', () => {
	it("n'annonce rien au premier état reçu ni pour une autre partie", () => {
		const state = game(player(1, 'A', [9, null, null, null, null]));
		expect(diffStates(null, state)).toEqual([]);
		expect(diffStates(state, { ...state, gameId: 2 })).toEqual([]);
	});

	it('détecte une case remplie, sa note et sa position', () => {
		const before = game(player(1, 'A', [null, null, null, null, null]));
		const after = game(player(1, 'A', [null, null, null, 30, null]));
		expect(diffStates(before, after)).toEqual([
			{
				kind: 'score',
				playerId: 1,
				player: 'A',
				row: 'Full',
				score: 30,
				mood: 'great',
				cell: { g: 1, r: 1 },
				bonuses: []
			}
		]);
	});

	it('une case barrée est un coup triste', () => {
		const before = game(player(1, 'A', [null, null, null, null, null]));
		const after = game(player(1, 'A', [null, null, null, null, 0]));
		expect(scoreEvents(diffStates(before, after))[0]?.mood).toBe('sad');
	});

	it('rattache un bonus gagné au coup qui le déclenche', () => {
		const before = game(player(1, 'A', [9, null, null, null, null]));
		const after = game(player(1, 'A', [9, 24, null, null, null]));
		const [event] = scoreEvents(diffStates(before, after));
		expect(event?.row).toBe('Six');
		expect(event?.mood).toBe('great');
		expect(event?.bonuses).toEqual([{ name: 'Bonus', score: 35 }]);
	});

	it("n'annonce rien quand le marqueur ouvre seulement une case", () => {
		const before = game(player(1, 'A', [9, null, null, null, null]));
		const picking = { ...before, selected: { playerId: 1, group: 0, cell: 1 } };
		expect(diffStates(before, picking)).toEqual([]);
		expect(diffStates(picking, before)).toEqual([]);
	});

	it("ignore l'annulation d'une case", () => {
		const before = game(player(1, 'A', [9, 24, null, null, null]));
		const after = game(player(1, 'A', [9, null, null, null, null]));
		expect(diffStates(before, after)).toEqual([]);
	});

	it('ne rejoue pas un gros rattrapage coup par coup', () => {
		const before = game(player(1, 'A', [null, null, null, null, null]));
		const after = game(player(1, 'A', [9, 18, 7, null, null]));
		expect(scoreEvents(diffStates(before, after))).toEqual([]);
	});

	it('annonce un changement de leader, mais pas le tout premier score', () => {
		const start = game(
			player(1, 'A', [null, null, null, null, null]),
			player(2, 'B', [null, null, null, null, null])
		);
		const first = game(
			player(1, 'A', [9, null, null, null, null]),
			player(2, 'B', [null, null, null, null, null])
		);
		expect(diffStates(start, first).some((e) => e.kind === 'lead')).toBe(false);

		const overtake = game(
			player(1, 'A', [9, null, null, null, null]),
			player(2, 'B', [null, null, null, 30, null])
		);
		expect(diffStates(first, overtake).filter((e) => e.kind === 'lead')).toEqual([
			{ kind: 'lead', playerId: 2, player: 'B', score: 30 }
		]);

		const still = game(
			player(1, 'A', [9, null, null, null, null]),
			player(2, 'B', [null, 18, null, 30, null])
		);
		expect(diffStates(overtake, still).some((e) => e.kind === 'lead')).toBe(false);
	});

	it('annonce la fin de partie avec le vainqueur et le dernier', () => {
		const before = game(player(1, 'A', [9, 18, 7, 30, 0]), player(2, 'B', [3, 6, 9, 0, null]));
		const after = game(player(1, 'A', [9, 18, 7, 30, 0]), player(2, 'B', [3, 6, 9, 0, 0]));
		const events = diffStates(before, after);
		expect(events[events.length - 1]).toEqual({
			kind: 'final',
			winners: [{ id: 1, name: 'A' }],
			score: 64,
			lastId: 2
		});
		expect(events.some((e) => e.kind === 'lead')).toBe(false);
	});
});

describe('rankPlayers / normalizeState', () => {
	it('classe avec ex aequo', () => {
		const ranking = rankPlayers([
			player(1, 'A', [3, null, null, null, null]),
			player(2, 'B', [9, null, null, null, null]),
			player(3, 'C', [9, null, null, null, null])
		]);
		expect(ranking.map((p) => [p.name, p.rank])).toEqual([
			['B', 1],
			['C', 1],
			['A', 3]
		]);
	});

	it("accepte l'ancien format de lignes", () => {
		const legacy = { title: 'T', groups: [{ name: 'G', rows: ['Uns', 'Deux'] }], players: [] };
		expect(normalizeState(legacy)?.groups[0]?.rows).toEqual([{ name: 'Uns' }, { name: 'Deux' }]);
		expect(normalizeState(null)).toBeNull();
	});

	it('garde la case ouverte par le marqueur, sauf si elle est mal formée', () => {
		const state = { title: 'T', groups: [], players: [] };
		const selected = { playerId: 2, group: 1, cell: 0 };
		expect(normalizeState({ ...state, selected })?.selected).toEqual(selected);
		expect(normalizeState({ ...state, selected: { playerId: 2 } })?.selected).toBeUndefined();
		expect(normalizeState(state)?.selected).toBeUndefined();
	});
});
