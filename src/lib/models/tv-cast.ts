import { browser } from '$app/environment';
import { get, writable } from 'svelte/store';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Game, Grid } from './yam';
import { CellEditable } from './Cells';
import { TV_REALTIME_KEY, TV_REALTIME_URL } from './tv-config';
import { cellClicked } from './store-cell-clicked';

/**
 * Affichage TV. Trois transports, tous envoient le même état :
 * - code : la TV ouvre /tv et affiche un code, le téléphone le saisit. Les messages passent
 *   par un canal Supabase Realtime (broadcast) éphémère. Marche partout (Android, iPhone…).
 * - cast : Presentation API de Chrome sur ordinateur (Chromecast). Inutilisable sur Android
 *   pour une page web sans appli Cast enregistrée.
 * - local : BroadcastChannel, pour tester /tv dans un autre onglet du même navigateur.
 */

export type TvCell = { score: number; done: boolean; editable: boolean };
export type TvPlayer = {
	id: number;
	name: string;
	score: number;
	progress: number;
	groups: { subtotal: number; cells: TvCell[] }[];
};
/** min/max = valeurs possibles d'une case à remplir (absents pour une case calculée : bonus…) */
export type TvRow = { name: string; min?: number; max?: number };
/** Case que le marqueur vient d'ouvrir sur son téléphone, avant d'avoir choisi le score */
export type TvSelected = { playerId: number; group: number; cell: number };
export type TvState = {
	gameId?: number;
	title: string;
	groups: { name: string; rows: TvRow[] }[];
	players: TvPlayer[];
	selected?: TvSelected;
} | null;
export type TvMessage = { type: 'state'; state: TvState } | { type: 'hello' };

export type TvStatus = 'idle' | 'connecting' | 'connected' | 'error';
export const tvStatus = writable<TvStatus>('idle');
export const tvCode = writable<string | undefined>();

export const TV_PATH = '/tv';
const LOCAL_CHANNEL = 'yam-tv';

// ---------- Realtime (code) ----------

export const realtimeEnabled = Boolean(TV_REALTIME_URL && TV_REALTIME_KEY);
let client: SupabaseClient | undefined;

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O, 1/I/L
export function randomCode() {
	return Array.from(
		{ length: 4 },
		() => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
	).join('');
}
export function normalizeCode(code: string) {
	return code
		.toUpperCase()
		.replace(/[^A-Z0-9]/g, '')
		.slice(0, 4);
}

/** Ouvre le canal éphémère d'un code. Utilisé par le téléphone et par la TV. */
export function openTvChannel(
	code: string,
	onMessage: (msg: TvMessage) => void,
	onStatus: (status: TvStatus) => void
) {
	client ??= createClient(TV_REALTIME_URL, TV_REALTIME_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
	const channel: RealtimeChannel = client.channel(`yam-tv-${code}`, {
		config: { broadcast: { self: false } }
	});
	channel.on('broadcast', { event: 'msg' }, ({ payload }) => onMessage(payload as TvMessage));
	onStatus('connecting');
	channel.subscribe((status) => {
		if (status === 'SUBSCRIBED') onStatus('connected');
		else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') onStatus('error');
	});
	return {
		send: (msg: TvMessage) => channel.send({ type: 'broadcast', event: 'msg', payload: msg }),
		close: () => client?.removeChannel(channel)
	};
}

let remote: ReturnType<typeof openTvChannel> | undefined;
const CODE_KEY = 'yam-tv-code';

export function connectCode(rawCode: string) {
	const code = normalizeCode(rawCode);
	if (code.length !== 4 || !realtimeEnabled) return;
	disconnectTv();
	tvCode.set(code);
	sessionStorage.setItem(CODE_KEY, code);
	remote = openTvChannel(
		code,
		(msg) => {
			if (msg.type === 'hello') send({ type: 'state', state: lastState });
		},
		(status) => {
			tvStatus.set(status);
			if (status === 'connected') send({ type: 'state', state: lastState });
		}
	);
}

// ---------- Presentation API (cast depuis Chrome ordinateur) ----------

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
let request: PresentationRequestLike | undefined;

function getRequest() {
	if (!browser) return undefined;
	const Ctor = (window as unknown as { PresentationRequest?: PresentationRequestCtor })
		.PresentationRequest;
	if (!Ctor) return undefined;
	request ??= new Ctor([new URL(TV_PATH, location.origin).href]);
	return request;
}

/** Cast direct seulement sur Chrome ordinateur (Android ne sait pas caster une page web). */
export const canCast =
	browser && !!getRequest() && !/Android|iPhone|iPad/i.test(navigator.userAgent);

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

export async function startCast() {
	const req = getRequest();
	if (!req) return;
	disconnectTv();
	tvStatus.set('connecting');
	try {
		attach(await req.start());
	} catch (err) {
		console.warn('[tv-cast]', err);
		tvStatus.set(connection ? 'connected' : 'error');
	}
}

export function disconnectTv() {
	connection?.terminate();
	connection = undefined;
	remote?.close();
	remote = undefined;
	tvCode.set(undefined);
	if (browser) sessionStorage.removeItem(CODE_KEY);
	tvStatus.set('idle');
}

// ---------- Envoi de l'état ----------

let lastState: TvState = null;
// Ouvert seulement côté téléphone (premier watchGame), sinon la page /tv se répondrait à elle-même
let local: BroadcastChannel | undefined;
function openLocalChannel() {
	if (local || !browser || !('BroadcastChannel' in window)) return;
	local = new BroadcastChannel(LOCAL_CHANNEL);
	local.addEventListener('message', (e: MessageEvent<TvMessage>) => {
		if (e.data?.type === 'hello') send({ type: 'state', state: lastState });
	});
}

function send(message: TvMessage) {
	if (connection?.state === 'connected') connection.send(JSON.stringify(message));
	if (remote && get(tvStatus) === 'connected') remote.send(message);
	local?.postMessage(message);
}

function findSelected(grids: Grid[]): TvSelected | undefined {
	const cell = get(cellClicked);
	const grid = cell && grids.find((g) => g === cell.grid);
	if (!cell || !grid) return undefined;
	const group = grid.cellsGroups.findIndex((g) => g.cells.some((c) => c === cell));
	const index = grid.cellsGroups[group]?.cells.findIndex((c) => c === cell) ?? -1;
	return index < 0 ? undefined : { playerId: grid.id, group, cell: index };
}

function buildState(game: Game): TvState {
	const grids = get(game.grids);
	return {
		gameId: game.id,
		title: game.builderTitle,
		selected: findSelected(grids),
		groups: (grids[0]?.cellsGroups ?? []).map((group) => ({
			name: group.name,
			rows: group.cells.map((cell) =>
				cell instanceof CellEditable
					? {
							name: cell.name.trim(),
							min: Math.min(...cell.autorisedValues),
							max: Math.max(...cell.autorisedValues)
					  }
					: { name: cell.name.trim() }
			)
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
	openLocalChannel();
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
	// La case ouverte sur le téléphone s'allume sur la télé avant même que le score soit choisi
	const unsubSelected = cellClicked.subscribe(push);

	return () => {
		unsubGrids();
		unsubSelected();
		gridUnsubs.forEach((u) => u());
	};
}

// Reprend la diffusion après un rechargement de la page. À garder tout en bas du fichier :
// connectCode se sert de variables déclarées plus haut, qui doivent déjà exister.
if (browser && realtimeEnabled) {
	try {
		const saved = sessionStorage.getItem(CODE_KEY);
		if (saved) connectCode(saved);
	} catch (err) {
		console.warn('[tv-cast]', err);
	}
}
