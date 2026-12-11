import { browser } from '$app/environment';
import { get, writable } from 'svelte/store';
import type { Game, Grid } from './yam';
import { CellEditable } from './Cells';

/**
 * Affichage TV via la Presentation API de Chrome (Chromecast).
 * Le téléphone (contrôleur) ouvre /tv sur le Chromecast et lui envoie l'état de la partie.
 * Un BroadcastChannel est aussi utilisé : ouvrir /tv dans un autre onglet du même navigateur
 * permet de tester sans Chromecast.
 */

export type TvCell = { score: number; done: boolean; editable: boolean };
export type TvPlayer = {
	id: number;
	name: string;
	score: number;
	progress: number;
	groups: { subtotal: number; cells: TvCell[] }[];
};
export type TvState = {
	title: string;
	groups: { name: string; rows: string[] }[];
	players: TvPlayer[];
} | null;
export type TvMessage = { type: 'state'; state: TvState } | { type: 'hello' };

export type TvStatus = 'unsupported' | 'idle' | 'connecting' | 'connected';
export const tvStatus = writable<TvStatus>('idle');

export const TV_PATH = '/tv';
const CHANNEL = 'yam-tv';

// Types minimaux : la Presentation API n'est pas dans lib.dom de TS 4.9
export interface PresentationConnectionLike extends EventTarget {
	state: 'connecting' | 'connected' | 'closed' | 'terminated';
	send(data: string): void;
	close(): void;
	terminate(): void;
	onmessage: ((e: MessageEvent) => void) | null;
	onconnect: (() => void) | null;
	onclose: (() => void) | null;
	onterminate: (() => void) | null;
}
interface PresentationRequestLike {
	start(): Promise<PresentationConnectionLike>;
}
type PresentationRequestCtor = new (urls: string[]) => PresentationRequestLike;

let connection: PresentationConnectionLike | undefined;
let lastState: TvState = null;
let request: PresentationRequestLike | undefined;
const local = browser && 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : undefined;

local?.addEventListener('message', (e: MessageEvent<TvMessage>) => {
	if (e.data?.type === 'hello') send({ type: 'state', state: lastState });
});

function getRequest() {
	if (!browser) return undefined;
	const Ctor = (window as unknown as { PresentationRequest?: PresentationRequestCtor })
		.PresentationRequest;
	if (!Ctor) return undefined;
	request ??= new Ctor([new URL(TV_PATH, location.origin).href]);
	return request;
}

if (browser && !getRequest()) tvStatus.set('unsupported');

function send(message: TvMessage) {
	const data = JSON.stringify(message);
	if (connection?.state === 'connected') connection.send(data);
	local?.postMessage(message);
}

function attach(conn: PresentationConnectionLike) {
	connection = conn;
	const onConnected = () => {
		tvStatus.set('connected');
		send({ type: 'state', state: lastState });
	};
	conn.onconnect = onConnected;
	conn.onmessage = (e) => {
		const msg = JSON.parse(e.data) as TvMessage;
		if (msg.type === 'hello') send({ type: 'state', state: lastState });
	};
	conn.onclose = conn.onterminate = () => {
		if (connection === conn) connection = undefined;
		tvStatus.set('idle');
	};
	if (conn.state === 'connected') onConnected();
}

export async function startTv() {
	const req = getRequest();
	if (!req) return;
	tvStatus.set('connecting');
	try {
		attach(await req.start());
	} catch (err) {
		// Picker fermé ou aucun appareil trouvé
		console.warn('[tv-cast]', err);
		tvStatus.set(connection ? 'connected' : 'idle');
	}
}

export function stopTv() {
	connection?.terminate();
	connection = undefined;
	tvStatus.set('idle');
}

function buildState(game: Game): TvState {
	const grids = get(game.grids);
	return {
		title: game.builderTitle,
		groups: (grids[0]?.cellsGroups ?? []).map((group) => ({
			name: group.name,
			rows: group.cells.map((cell) => cell.name)
		})),
		players: grids.map((grid) => ({
			id: grid.id,
			name: grid.player.name,
			score: get(grid.score),
			progress: get(grid.percentFinished),
			groups: grid.cellsGroups.map((group) => {
				const cells = group.cells.map((cell) => {
					const editable = cell instanceof CellEditable;
					return {
						score: get(cell.score),
						done: editable ? get(cell.isDone) : true,
						editable
					};
				});
				return { subtotal: cells.reduce((sum, c) => sum + c.score, 0), cells };
			})
		}))
	};
}

/** Suit une partie et pousse son état vers la TV à chaque changement. */
export function watchGame(game: Game | undefined) {
	if (!game) {
		lastState = null;
		send({ type: 'state', state: null });
		return () => {};
	}

	let scheduled = false;
	const push = () => {
		if (scheduled) return;
		scheduled = true;
		queueMicrotask(() => {
			scheduled = false;
			lastState = buildState(game);
			send({ type: 'state', state: lastState });
		});
	};

	let gridUnsubs: (() => void)[] = [];
	const watchGrids = (grids: Grid[]) => {
		gridUnsubs.forEach((u) => u());
		// score couvre les valeurs, percentFinished couvre les cases barrées (isDone à 0 pt)
		gridUnsubs = grids.flatMap((grid) => [
			grid.score.subscribe(push),
			grid.percentFinished.subscribe(push)
		]);
		push();
	};
	const unsubGrids = game.grids.subscribe(watchGrids);

	return () => {
		unsubGrids();
		gridUnsubs.forEach((u) => u());
	};
}
