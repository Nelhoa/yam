import type { TvCell, TvPlayer, TvSelected } from './tv-cast';
import { diffStates, eventDuration, type TvGame } from './tv-events';

/**
 * Partie fictive jouée toute seule (le-yams.com/tv?demo) pour voir toutes les animations
 * de la télé sans téléphone : bons coups, cases barrées, Yam, changements de leader, victoire.
 */

type Slot = number | null; // null = case pas encore jouée

const NUMBERS = ['Uns', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six'];
const groups: TvGame['groups'] = [
	{
		name: 'Les nombres',
		rows: [...NUMBERS.map((name, i) => ({ name, min: i + 1, max: (i + 1) * 5 })), { name: 'Bonus' }]
	},
	{
		name: 'Plus & Moins',
		rows: [
			{ name: 'Plus', min: 5, max: 30 },
			{ name: 'Moins', min: 5, max: 30 }
		]
	},
	{
		name: 'Combinaisons',
		rows: [
			{ name: 'Brelan', min: 5, max: 30 },
			{ name: 'Suite', min: 20, max: 20 },
			{ name: 'Full', min: 30, max: 30 },
			{ name: 'Carré', min: 40, max: 40 },
			{ name: 'Yam', min: 50, max: 50 },
			{ name: 'Chance', min: 5, max: 30 }
		]
	}
];

// Ordre des cases : Uns, Deux, Trois, Quatre, Cinq, Six | Plus, Moins | Brelan, Suite, Full, Carré, Yam, Chance
const TROIS = 2;
const SIX = 5;
const BRELAN = 8;
const FULL = 10;
const CARRE = 11;
const YAM = 12;
const CHANCE = 13;
const DEUX = 1;

const NAMES = ['Neil', 'Marie', 'Paul', 'Léa'];
const START: Slot[][] = [
	[3, 6, 9, 12, 15, 18, 24, 11, 17, 20, null, 0, 0, null],
	[2, 6, 9, 12, 10, null, 22, 9, null, 20, 30, 0, null, 23],
	[1, 4, null, 8, 15, 12, 19, 12, 14, 0, 30, null, 0, null],
	[2, null, 6, 12, 15, 12, 21, 8, 22, 20, 30, 0, null, 18]
];

/** [joueur, case, score] — joués dans l'ordre */
const MOVES: [number, number, number][] = [
	[2, TROIS, 9], // coup correct
	[1, BRELAN, 0], // case barrée
	[3, DEUX, 2], // petit coup
	[0, FULL, 30], // beau coup
	[1, SIX, 24], // beau coup + bonus + prise de tête
	[2, CARRE, 0], // case barrée
	[3, YAM, 50], // Yam + prise de tête
	[1, YAM, 0], // case barrée
	[2, CHANCE, 14], // petit coup
	[0, CHANCE, 26] // beau coup + fin de partie
];

function buildPlayer(id: number, name: string, sheet: Slot[]): TvPlayer {
	const cell = (value: Slot | undefined): TvCell => ({
		score: value ?? 0,
		done: value !== null && value !== undefined,
		editable: true
	});
	const sum = (cells: TvCell[]) => cells.reduce((total, c) => total + c.score, 0);
	const numbers = sheet.slice(0, 6).map(cell);
	const bonus: TvCell = { score: sum(numbers) >= 63 ? 35 : 0, done: true, editable: false };
	const sections = [[...numbers, bonus], sheet.slice(6, 8).map(cell), sheet.slice(8).map(cell)];
	return {
		id,
		name,
		score: sections.reduce((total, cells) => total + sum(cells), 0),
		progress: sheet.filter((value) => value !== null).length / sheet.length,
		groups: sections.map((cells) => ({ subtotal: sum(cells), cells }))
	};
}

function buildGame(sheets: Slot[][]): TvGame {
	return {
		gameId: -1,
		title: 'Démonstration',
		groups,
		players: sheets.map((sheet, i) => buildPlayer(i + 1, NAMES[i] ?? `Joueur ${i + 1}`, sheet))
	};
}

/** Position d'une case de la feuille dans la grille : 6 nombres, puis Plus/Moins, puis le reste */
function locate(player: number, slot: number): TvSelected {
	const playerId = player + 1;
	if (slot < 6) return { playerId, group: 0, cell: slot };
	if (slot < 8) return { playerId, group: 1, cell: slot - 6 };
	return { playerId, group: 2, cell: slot - 8 };
}

/** Temps pendant lequel la case reste ouverte avant que le score tombe */
const PICK_MS = 1800;

/** Lance la démo en boucle. Retourne la fonction d'arrêt. */
export function createDemo(onState: (game: TvGame | null) => void) {
	let timer: ReturnType<typeof setTimeout>;

	function run() {
		const sheets = START.map((sheet) => [...sheet]);
		let game = buildGame(sheets);
		// Un état vide d'abord : la télé repart d'une partie neuve à chaque boucle
		onState(null);
		onState(game);

		let step = 0;
		const next = () => {
			const move = MOVES[step++];
			if (!move) return run();
			const [player, slot, score] = move;
			// Comme sur le téléphone : le marqueur ouvre d'abord la case, puis choisit le score
			onState({ ...game, selected: locate(player, slot) });
			timer = setTimeout(() => {
				const sheet = sheets[player];
				if (sheet) sheet[slot] = score;
				const updated = buildGame(sheets);
				// On attend la fin des animations de ce coup avant de jouer le suivant
				const wait = diffStates(game, updated).reduce((ms, e) => ms + eventDuration(e) + 450, 1800);
				game = updated;
				onState(game);
				timer = setTimeout(next, step >= MOVES.length ? wait + 6000 : wait);
			}, PICK_MS);
		};
		timer = setTimeout(next, 3500);
	}

	run();
	return () => clearTimeout(timer);
}
