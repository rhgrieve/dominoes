<script lang="ts">
	import { gameStore, type AIPlayEvent } from '$lib/stores/game-store';
	import {
		roomInfo,
		roomPlayers,
		gameState as mpGameState,
		turnDeadline,
		isHost,
		currentRoomCode,
		subscribeToRoom,
		createRoom,
		joinRoom,
		leaveRoom,
		addAI,
		removePlayer,
		startGame as mpStartGame,
		makeMove as mpMakeMove,
		requestDraw as mpRequestDraw,
		cleanup as mpCleanup,
		lastEvent,
	} from '$lib/stores/multiplayer-store';
	import { connect, disconnect, connectionState, playerIdentity } from '$lib/multiplayer/connection';
	import { getValidMoves } from '@domino/engine';
	import { getHint, type HintResult } from '$lib/ai/hard';
	import { initSounds, startMusic, stopMusic } from '$lib/sounds';
	import type { Domino, BoardEnd, GameConfig, GameState, PlayMove } from '@domino/engine';

	import MainMenu from '$lib/components/MainMenu.svelte';
	import Menu from '$lib/components/Menu.svelte';
	import CreateGame from '$lib/components/CreateGame.svelte';
	import JoinGame from '$lib/components/JoinGame.svelte';
	import Lobby from '$lib/components/Lobby.svelte';
	import SettingsModal from '$lib/components/SettingsModal.svelte';
	import Board from '$lib/components/Board.svelte';
	import Hand from '$lib/components/Hand.svelte';
	import OpponentHand from '$lib/components/OpponentHand.svelte';
	import TurnIndicator from '$lib/components/TurnIndicator.svelte';
	import ScoreBar from '$lib/components/ScoreBar.svelte';
	import PassPlayScreen from '$lib/components/PassPlayScreen.svelte';
	import RoundEnd from '$lib/components/RoundEnd.svelte';
	import GameOver from '$lib/components/GameOver.svelte';
	import Tile from '$lib/components/Tile.svelte';
	import TimerBar from '$lib/components/TimerBar.svelte';
	import ConnectionStatus from '$lib/components/ConnectionStatus.svelte';

	// --- Mode state machine ---
	type Mode = 'main-menu' | 'local' | 'multiplayer-menu' | 'create' | 'join' | 'lobby' | 'multiplayer-playing';
	let mode = $state<Mode>('main-menu');

	// --- Shared game interaction state ---
	let selectedTile = $state<Domino | null>(null);
	let draggingTile = $state<Domino | null>(null);
	let hint = $state<HintResult | null>(null);
	let lastPlayedId = $state<string | null>(null);
	let showSettings = $state(false);

	// --- Local-only state ---
	let showPassPlay = $state(false);
	let lastConfig = $state<GameConfig | null>(null);
	let readyForTurn = $state(true);
	let prevHumanIndex = $state(-1);

	let localState = $derived($gameStore);

	// Track pending AI move from the store
	let aiEvent = $state<AIPlayEvent | null>(null);
	gameStore.pendingAIMove.subscribe((val) => {
		aiEvent = val;
	});

	// --- Multiplayer store subscriptions ---
	let mpRoom = $state<typeof $roomInfo>(null);
	let mpPlayers = $state<typeof $roomPlayers>([]);
	let mpState = $state<GameState | null>(null);
	let mpDeadline = $state(0);
	let mpIsHost = $state(false);
	let mpIdentity = $state<string | null>(null);
	let mpRoomCode = $state<string | null>(null);

	roomInfo.subscribe((v) => { mpRoom = v; });
	roomPlayers.subscribe((v) => { mpPlayers = v; });
	mpGameState.subscribe((v) => { mpState = v; });
	turnDeadline.subscribe((v) => { mpDeadline = v; });
	isHost.subscribe((v) => { mpIsHost = v; });
	playerIdentity.subscribe((v) => { mpIdentity = v; });
	currentRoomCode.subscribe((v) => { mpRoomCode = v; });

	// Watch for room status change to transition lobby -> playing
	$effect(() => {
		if (mode === 'lobby' && mpRoom && mpRoom.status === 'playing') {
			startMusic();
			mode = 'multiplayer-playing';
		}
	});

	// Watch for room status back to lobby (round end -> back to lobby)
	$effect(() => {
		if (mode === 'multiplayer-playing' && mpRoom && mpRoom.status === 'lobby') {
			mode = 'lobby';
		}
	});

	// --- Unified game state (works for both local and multiplayer) ---
	let isMultiplayer = $derived(mode === 'multiplayer-playing');

	let currentGameState = $derived<GameState | null>(isMultiplayer ? mpState : localState);

	let mySeat = $derived<number>(() => {
		if (!isMultiplayer || !mpIdentity) return -1;
		const me = mpPlayers.find((p) => p.identity === mpIdentity);
		return me ? me.seat : -1;
	});

	// In multiplayer, "my player index" = my seat. In local, it's currentPlayerIndex when human.
	let myPlayerIndex = $derived<number>(isMultiplayer ? mySeat() : (currentGameState?.currentPlayerIndex ?? -1));

	let currentPlayer = $derived(currentGameState ? currentGameState.players[currentGameState.currentPlayerIndex] : null);

	let isCurrentHuman = $derived(
		isMultiplayer
			? currentGameState !== null && currentGameState.currentPlayerIndex === mySeat()
			: currentPlayer?.type === 'human'
	);

	let isMyTurn = $derived(
		isMultiplayer
			? currentGameState !== null && currentGameState.currentPlayerIndex === mySeat()
			: isCurrentHuman && readyForTurn
	);

	let validMoves = $derived(
		currentGameState && isMyTurn
			? getValidMoves(currentGameState, currentGameState.currentPlayerIndex)
			: []
	);

	let canPlay = $derived(validMoves.some((m) => m.type === 'play'));
	let canDraw = $derived(validMoves.some((m) => m.type === 'draw'));
	let playableTileCount = $derived(new Set(validMoves.filter((m) => m.type === 'play').map((m) => (m as PlayMove).domino.id)).size);
	let showHintButton = $derived(canPlay && playableTileCount > 1);
	let hintTile = $derived(hint ? hint.move.domino : null);
	let hintEnd = $derived(hint ? hint.move.end : null);

	let validEnds = $derived<BoardEnd[]>((() => {
		if (!selectedTile || !currentGameState) return [];
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === selectedTile.id) {
				ends.push(m.end);
			}
		}
		return ends;
	})());

	let dragValidEnds = $derived<BoardEnd[]>((() => {
		if (!draggingTile || !currentGameState) return [];
		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === draggingTile.id) {
				ends.push(m.end);
			}
		}
		return ends;
	})());

	// Opponents: in multiplayer, everyone except me; in local, everyone except current player
	let opponents = $derived(
		currentGameState
			? currentGameState.players.filter((_, i) =>
				isMultiplayer ? i !== mySeat() : i !== currentGameState!.currentPlayerIndex
			)
			: []
	);

	// My hand in multiplayer
	let myHand = $derived<Domino[]>(
		isMultiplayer && currentGameState && mySeat() >= 0
			? currentGameState.players[mySeat()]?.hand ?? []
			: currentPlayer?.hand ?? []
	);

	// Clear lastPlayedId after animation
	$effect(() => {
		if (lastPlayedId) {
			const timer = setTimeout(() => { lastPlayedId = null; }, 500);
			return () => clearTimeout(timer);
		}
	});

	// Multiplayer events → drive animations
	$effect(() => {
		const evt = $lastEvent;
		if (!evt || !isMultiplayer) return;

		if (evt.type === 'play' && evt.data?.domino?.id) {
			lastPlayedId = evt.data.domino.id;
		}
	});

	// Pass-and-play detection (local only)
	$effect(() => {
		if (!isMultiplayer && localState && isCurrentHuman && localState.phase === 'playing') {
			const humanPlayers = localState.players.filter((p) => p.type === 'human');
			if (
				humanPlayers.length > 1 &&
				localState.currentPlayerIndex !== prevHumanIndex &&
				prevHumanIndex !== -1
			) {
				showPassPlay = true;
				readyForTurn = false;
			}
			prevHumanIndex = localState.currentPlayerIndex;
		}
	});

	// --- Local game handlers ---
	async function handleLocalStart(config: GameConfig) {
		await initSounds();
		startMusic();
		lastConfig = config;
		prevHumanIndex = -1;
		readyForTurn = true;
		showPassPlay = false;
		gameStore.startGame(config);
	}

	function handleSelectTile(domino: Domino) {
		if (selectedTile?.id === domino.id) {
			selectedTile = null;
			return;
		}
		selectedTile = domino;

		const ends: BoardEnd[] = [];
		for (const m of validMoves) {
			if (m.type === 'play' && m.domino.id === domino.id) {
				ends.push(m.end);
			}
		}
		if (ends.length === 1) {
			handlePlaceAt(ends[0]);
		}
	}

	function handlePlaceAt(end: BoardEnd) {
		if (!selectedTile) return;
		const domino = selectedTile;
		lastPlayedId = domino.id;
		selectedTile = null;
		hint = null;

		if (isMultiplayer && mpRoomCode) {
			mpMakeMove(mpRoomCode, { type: 'play', domino, end });
		} else {
			gameStore.makeMove({ type: 'play', domino, end });
		}
	}

	function handleDragStart(domino: Domino) {
		draggingTile = domino;
		selectedTile = null;
	}

	function handleDragEnd() {
		draggingTile = null;
	}

	function handleDropAt(end: BoardEnd) {
		if (!draggingTile) return;
		const domino = draggingTile;
		lastPlayedId = domino.id;
		draggingTile = null;
		hint = null;

		if (isMultiplayer && mpRoomCode) {
			mpMakeMove(mpRoomCode, { type: 'play', domino, end });
		} else {
			gameStore.makeMove({ type: 'play', domino, end });
		}
	}

	function handleHint() {
		if (!currentGameState || !isMyTurn) return;
		if (hint) {
			hint = null;
			return;
		}
		hint = getHint(currentGameState, currentGameState.currentPlayerIndex);
	}

	function handleDraw() {
		selectedTile = null;
		if (isMultiplayer && mpRoomCode) {
			mpRequestDraw(mpRoomCode);
		} else {
			gameStore.makeMove({ type: 'draw' });
		}
	}

	function handlePass() {
		selectedTile = null;
		if (isMultiplayer && mpRoomCode) {
			mpMakeMove(mpRoomCode, { type: 'pass' });
		} else {
			gameStore.makeMove({ type: 'pass' });
		}
	}

	function handleReady() {
		showPassPlay = false;
		readyForTurn = true;
	}

	function handleNextRound() {
		selectedTile = null;
		hint = null;
		if (isMultiplayer) {
			// In multiplayer, server handles next round - go back to lobby
			mode = 'lobby';
		} else {
			prevHumanIndex = -1;
			readyForTurn = true;
			showPassPlay = false;
			gameStore.nextRound();
		}
	}

	function handleBackToMenu() {
		selectedTile = null;
		hint = null;
		if (isMultiplayer && mpRoomCode) {
			leaveRoom(mpRoomCode);
			disconnect();
			mpCleanup();
		}
		stopMusic();
		gameStore.resetToMenu();
		mode = 'main-menu';
	}

	function handleLocalMenu() {
		selectedTile = null;
		hint = null;
		stopMusic();
		gameStore.resetToMenu();
		mode = 'main-menu';
	}

	function handleRematch() {
		if (isMultiplayer) {
			// Go back to lobby for another game
			mode = 'lobby';
		} else if (lastConfig) {
			handleLocalStart(lastConfig);
		}
	}

	// --- Mode transition handlers ---
	function goToLocal() {
		mode = 'local';
	}

	function goToMultiplayerMenu() {
		mode = 'multiplayer-menu';
		// Connect on entering multiplayer menu
		connect().catch((err) => {
			console.error('Connection failed:', err);
		});
	}

	function goToCreate() {
		mode = 'create';
	}

	function goToJoin() {
		mode = 'join';
	}

	function goBackToMainMenu() {
		stopMusic();
		if (mode === 'multiplayer-menu' || mode === 'create' || mode === 'join' || mode === 'multiplayer-playing' || mode === 'lobby') {
			disconnect();
			mpCleanup();
		}
		mode = 'main-menu';
	}

	function goBackToMultiplayerMenu() {
		mode = 'multiplayer-menu';
	}

	async function handleCreateRoom(config: {
		variant: string; mode: string; targetScore: number;
		turnTimer: number; maxPlayers: number; hostName: string;
	}) {
		try {
			// Ensure connected and sounds loaded
			await initSounds();
			const conn = await connect();

			// Set up listener for the room insert BEFORE calling the reducer
			conn.db.room.onInsert((_ctx: any, row: any) => {
				const code = row.code;
				currentRoomCode.set(code);
				subscribeToRoom(conn, code);
				mode = 'lobby';
			});

			// Subscribe to all tables so we receive inserts
			conn.subscriptionBuilder()
				.onApplied(() => {
					// Tables synced — now call the reducer
					createRoom(config.variant, config.mode, config.targetScore, config.turnTimer, config.maxPlayers, config.hostName);
				})
				.subscribe([
					'SELECT * FROM room',
					'SELECT * FROM room_player',
					'SELECT * FROM game_state',
					'SELECT * FROM game_event',
				]);
		} catch (err) {
			console.error('Failed to create room:', err);
		}
	}

	async function handleJoinRoom(code: string, name: string) {
		try {
			await initSounds();
			const conn = await connect();

			// Subscribe and set up room state tracking first
			subscribeToRoom(conn, code);
			currentRoomCode.set(code);

			// Then call the join reducer
			joinRoom(code, name);
			mode = 'lobby';
		} catch (err) {
			console.error('Failed to join room:', err);
		}
	}

	function handleLobbyLeave() {
		if (mpRoomCode) {
			leaveRoom(mpRoomCode);
		}
		mpCleanup();
		mode = 'multiplayer-menu';
	}

	function handleLobbyAddAI(name: string, difficulty: string) {
		if (mpRoomCode) addAI(mpRoomCode, name, difficulty);
	}

	function handleLobbyRemovePlayer(seat: number) {
		if (mpRoomCode) removePlayer(mpRoomCode, seat);
	}

	function handleLobbyStartGame() {
		if (mpRoomCode) mpStartGame(mpRoomCode);
	}
</script>

{#if mode === 'main-menu'}
	<MainMenu onLocal={goToLocal} onMultiplayer={goToMultiplayerMenu} />

{:else if mode === 'local'}
	{#if !localState}
		<Menu onStart={handleLocalStart} onBack={handleLocalMenu} />
	{:else if localState.phase === 'game-over' && localState.winnerId !== null}
		<GameOver
			players={localState.players}
			winnerId={localState.winnerId}
			onRematch={handleRematch}
			onMenu={handleLocalMenu}
		/>
	{:else if localState.phase === 'round-end' && localState.roundResult}
		<RoundEnd
			result={localState.roundResult}
			players={localState.players}
			isMultiRound={localState.mode === 'multi'}
			onNextRound={handleNextRound}
			onNewGame={handleRematch}
			onMenu={handleLocalMenu}
		/>
	{:else}
		{#if showPassPlay && currentPlayer}
			<PassPlayScreen playerName={currentPlayer.name} onReady={handleReady} />
		{/if}

		{@render gameUI(localState)}

		<!-- AI move animation overlay -->
		{#if aiEvent}
			{@const aiPlayer = localState.players[aiEvent.playerIndex]}
			<div class="ai-move-overlay">
				<div class="ai-move-label">
					{aiPlayer.name}{aiEvent.drewCount > 0 ? ` drew ${aiEvent.drewCount} and` : ''} plays
				</div>
				<div class="ai-move-tile">
					<Tile domino={aiEvent.move.domino} size="hand" />
				</div>
			</div>
		{/if}
	{/if}

{:else if mode === 'multiplayer-menu'}
	<div class="mp-menu">
		<button class="back-btn" onclick={goBackToMainMenu}>&larr; Back</button>
		<h2>Multiplayer</h2>
		{#if $connectionState === 'connecting'}
			<p class="connecting-msg">Connecting to server...</p>
		{:else if $connectionState === 'error'}
			<p class="error-msg">Failed to connect. Please try again.</p>
			<button class="menu-btn" onclick={goBackToMainMenu}>Back</button>
		{:else}
			<div class="menu-buttons">
				<button class="menu-btn create" onclick={goToCreate}>Create Game</button>
				<button class="menu-btn join" onclick={goToJoin}>Join Game</button>
			</div>
		{/if}
	</div>

{:else if mode === 'create'}
	<CreateGame onCreate={handleCreateRoom} onBack={goBackToMultiplayerMenu} />

{:else if mode === 'join'}
	<JoinGame onJoin={handleJoinRoom} onBack={goBackToMultiplayerMenu} />

{:else if mode === 'lobby' && mpRoom}
	<Lobby
		roomCode={mpRoom.code}
		variant={mpRoom.variant}
		mode={mpRoom.mode}
		turnTimer={mpRoom.turnTimer}
		maxPlayers={mpRoom.maxPlayers}
		players={mpPlayers}
		isHost={mpIsHost}
		myIdentity={mpIdentity}
		onAddAI={handleLobbyAddAI}
		onRemovePlayer={handleLobbyRemovePlayer}
		onStartGame={handleLobbyStartGame}
		onLeave={handleLobbyLeave}
	/>

{:else if mode === 'multiplayer-playing' && mpState}
	{#if mpState.phase === 'game-over' && mpState.winnerId !== null}
		<GameOver
			players={mpState.players}
			winnerId={mpState.winnerId}
			onRematch={handleRematch}
			onMenu={handleBackToMenu}
		/>
	{:else if mpState.phase === 'round-end' && mpState.roundResult}
		<RoundEnd
			result={mpState.roundResult}
			players={mpState.players}
			isMultiRound={mpState.mode === 'multi'}
			onNextRound={handleNextRound}
			onNewGame={handleRematch}
			onMenu={handleBackToMenu}
			backLabel="Back to Lobby"
		/>
	{:else}
		{@render gameUI(mpState)}
	{/if}

{:else}
	<!-- Fallback / loading state -->
	<div class="loading">
		<p>Loading...</p>
	</div>
{/if}

{#if showSettings}
	<SettingsModal onClose={() => showSettings = false} />
{/if}

{#snippet gameUI(state: GameState)}
	<div class="game-screen">
		{#if isMultiplayer}
			<ConnectionStatus />
		{/if}

		<button class="settings-btn" onclick={() => showSettings = true} aria-label="Settings">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
				<circle cx="12" cy="12" r="3"/>
				<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
			</svg>
		</button>

		{#if isMultiplayer && mpRoom && mpRoom.turnTimer > 0}
			<TimerBar deadline={mpDeadline} turnTimer={mpRoom.turnTimer} />
		{/if}

		<div class="opponents">
			{#each opponents as opp (opp.id)}
				<OpponentHand
					name={opp.name}
					tileCount={opp.hand.length}
					isCurrentPlayer={state.currentPlayerIndex === opp.id}
				/>
			{/each}
		</div>

		<Board
			board={state.board}
			{selectedTile}
			{draggingTile}
			{validEnds}
			{dragValidEnds}
			hintEnd={hintEnd}
			{lastPlayedId}
			onPlaceAt={handlePlaceAt}
			onDropAt={handleDropAt}
		/>

		{#if currentPlayer}
			<TurnIndicator
				playerName={isMultiplayer && isMyTurn ? 'Your' : currentPlayer.name}
				isHuman={isMyTurn}
				{canPlay}
				{canDraw}
				{showHintButton}
				hintActive={hint !== null}
				onPass={handlePass}
				onDraw={handleDraw}
				onHint={handleHint}
			/>
		{/if}

		{#if hint}
			<div class="hint-panel">
				{#each hint.reasons as reason}
					<p class="hint-reason">{reason}</p>
				{/each}
			</div>
		{/if}

		{#if isMyTurn}
			<Hand
				tiles={myHand}
				{validMoves}
				{selectedTile}
				{hintTile}
				onSelect={handleSelectTile}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
			/>
		{/if}

		<ScoreBar
			players={state.players}
			roundNumber={state.roundNumber}
			variant={state.variant}
			mode={state.mode}
			targetScore={state.targetScore}
			boneyardCount={state.boneyard.length}
		/>
	</div>
{/snippet}

<style>
	.game-screen {
		display: flex;
		flex-direction: column;
		height: 100vh;
		position: relative;
	}

	.settings-btn {
		position: absolute;
		top: 12px;
		right: 12px;
		z-index: 10;
		background: rgba(0, 0, 0, 0.3);
		border: 1px solid rgba(255, 255, 255, 0.15);
		border-radius: 8px;
		padding: 8px;
		color: #e8dcc8;
		cursor: pointer;
		opacity: 0.6;
		transition: opacity 0.15s ease;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.settings-btn:hover {
		opacity: 1;
	}

	.opponents {
		display: flex;
		justify-content: center;
		gap: 40px;
		padding: 12px 20px;
	}

	.hint-panel {
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid rgba(212, 168, 67, 0.3);
		border-radius: 8px;
		margin: 0 20px;
		padding: 10px 16px;
		max-width: 500px;
		align-self: center;
	}

	.hint-reason {
		color: #e8dcc8;
		font-size: 13px;
		margin: 0;
		padding: 4px 0;
		line-height: 1.4;
	}

	.hint-reason:last-child {
		color: #d4a843;
		font-weight: bold;
		padding-top: 8px;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
		margin-top: 4px;
	}

	.ai-move-overlay {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		z-index: 50;
		animation: ai-move-in 0.5s ease-out;
		pointer-events: none;
	}

	.ai-move-label {
		color: #e8dcc8;
		font-size: 14px;
		background: rgba(0, 0, 0, 0.6);
		padding: 4px 14px;
		border-radius: 12px;
	}

	.ai-move-tile {
		animation: ai-tile-fly 0.5s ease-out;
	}

	@keyframes ai-move-in {
		0% { opacity: 0; }
		30% { opacity: 1; }
		80% { opacity: 1; }
		100% { opacity: 0; }
	}

	@keyframes ai-tile-fly {
		0% {
			transform: scale(0.3) translateY(-60px);
			opacity: 0;
		}
		40% {
			transform: scale(1.2) translateY(0);
			opacity: 1;
		}
		70% {
			transform: scale(1) translateY(0);
			opacity: 1;
		}
		100% {
			transform: scale(0.6) translateY(40px);
			opacity: 0;
		}
	}

	.mp-menu {
		max-width: 480px;
		margin: 0 auto;
		padding: 40px 20px;
		color: #e8dcc8;
		text-align: center;
	}

	.mp-menu h2 {
		font-size: 28px;
		color: #d4a843;
		margin-bottom: 32px;
	}

	.mp-menu .back-btn {
		display: block;
		background: none;
		border: none;
		color: #d4a843;
		font-family: Georgia, serif;
		font-size: 14px;
		cursor: pointer;
		padding: 0;
		margin-bottom: 16px;
		text-align: left;
	}

	.menu-buttons {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.menu-btn {
		padding: 18px;
		border-radius: 10px;
		font-size: 18px;
		font-family: Georgia, serif;
		font-weight: bold;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.menu-btn.create {
		background: #d4a843;
		color: #1a3a1a;
		border: none;
	}

	.menu-btn.create:hover {
		background: #e5bc5a;
	}

	.menu-btn.join {
		background: rgba(255, 255, 255, 0.05);
		border: 2px solid #d4a843;
		color: #d4a843;
	}

	.menu-btn.join:hover {
		background: rgba(212, 168, 67, 0.15);
	}

	.connecting-msg {
		font-size: 16px;
		opacity: 0.6;
		font-style: italic;
	}

	.error-msg {
		font-size: 16px;
		color: #e57373;
		margin-bottom: 16px;
	}

	.loading {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100vh;
		color: #e8dcc8;
		font-size: 18px;
		opacity: 0.6;
	}

	@media (max-width: 480px) {
		.opponents {
			flex-direction: column;
			gap: 8px;
			align-items: center;
		}
	}
</style>
