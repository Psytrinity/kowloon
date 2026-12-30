import { useEffect, useMemo, useRef, useState } from 'react';
import { Disc } from './components/Disc';
import {
  applyMove,
  chooseAIMove,
  countDiscs,
  createInitialBoard,
  formatCoord,
  getValidMoves,
  opponentOf,
  type Board,
  type Difficulty,
  type Mode,
  type Move,
  type Player,
  type Snapshot,
} from './game/othello';

function playTone(freq: number) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  } catch {
    // Audio blocked or unsupported
  }
}

export function App() {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Player>('green');
  const [mode, setMode] = useState<Mode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('tactical');
  const [humanSide, setHumanSide] = useState<Player>('green');
  const [soundOn, setSoundOn] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [lastMove, setLastMove] = useState<{ row: number; col: number } | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [log, setLog] = useState<string[]>(['Game started. Green moves first.']);
  const [gameOver, setGameOver] = useState(false);
  const aiTimer = useRef<number | null>(null);

  const validMoves = useMemo(() => (gameOver ? [] : getValidMoves(board, turn)), [board, turn, gameOver]);
  const moveMap = useMemo(() => {
    const map = new Map<string, Move>();
    for (const m of validMoves) map.set(`${m.row},${m.col}`, m);
    return map;
  }, [validMoves]);

  const counts = useMemo(() => countDiscs(board), [board]);

  const commitMove = (move: Move, actor: Player) => {
    const snapshot: Snapshot = {
      board: board.map((r) => [...r]),
      turn,
      lastMove,
      log: [...log],
    };
    setHistory((h) => [...h, snapshot]);
    setShowHint(false);

    const nextBoard = applyMove(board, move, actor);
    const nextTurn = opponentOf(actor);
    const nextMoves = getValidMoves(nextBoard, nextTurn);
    const coord = formatCoord(move.row, move.col);
    const nextLog = [`${actor === 'green' ? 'Green' : 'Blue'} → ${coord}`, ...log];

    setBoard(nextBoard);
    setLastMove({ row: move.row, col: move.col });

    if (soundOn) playTone(actor === 'green' ? 520 : 410);
    if ('vibrate' in navigator) navigator.vibrate?.(12);

    if (nextMoves.length > 0) {
      setTurn(nextTurn);
      setLog(nextLog);
      return;
    }

    const actorMoves = getValidMoves(nextBoard, actor);
    if (actorMoves.length > 0) {
      setTurn(actor);
      setLog([`${nextTurn === 'green' ? 'Blue' : 'Green'} passed.`, ...nextLog]);
      return;
    }

    const finalCounts = countDiscs(nextBoard);
    const outcome =
      finalCounts.green === finalCounts.blue
        ? 'Draw!'
        : finalCounts.green > finalCounts.blue
          ? 'Green wins!'
          : 'Blue wins!';
    setGameOver(true);
    setLog([`Game over: ${outcome} (${finalCounts.green}–${finalCounts.blue})`, ...nextLog]);
  };

  useEffect(() => {
    if (gameOver || mode !== 'ai' || turn === humanSide) return;
    aiTimer.current = window.setTimeout(() => {
      const aiMove = chooseAIMove(board, turn, difficulty);
      if (aiMove) commitMove(aiMove, turn);
    }, 360);
    return () => {
      if (aiTimer.current !== null) window.clearTimeout(aiTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, turn, mode, difficulty, humanSide, gameOver]);

  const handleCellClick = (row: number, col: number) => {
    if (gameOver) return;
    if (mode === 'ai' && turn !== humanSide) return;
    const move = moveMap.get(`${row},${col}`);
    if (!move) return;
    commitMove(move, turn);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const steps = mode === 'ai' && history.length >= 2 ? 2 : 1;
    const target = history[history.length - steps];
    setBoard(target.board);
    setTurn(target.turn);
    setLastMove(target.lastMove);
    setLog(target.log);
    setHistory((h) => h.slice(0, h.length - steps));
    setGameOver(false);
    setShowHint(false);
  };

  const handleRestart = (nextMode: Mode = mode, nextSide: Player = humanSide) => {
    if (aiTimer.current !== null) window.clearTimeout(aiTimer.current);
    setBoard(createInitialBoard());
    setTurn('green');
    setMode(nextMode);
    setHumanSide(nextSide);
    setLastMove(null);
    setHistory([]);
    setGameOver(false);
    setShowHint(false);
    setLog(['Game restarted. Green moves first.']);
  };

  const statusText = gameOver
    ? 'Match finished'
    : mode === 'ai' && turn !== humanSide
      ? 'AI thinking…'
      : `${turn === 'green' ? 'Green' : 'Blue'}’s turn (${validMoves.length} moves)`;

  return (
    <main className="app">
      <header className="topbar">
        <h1>Bird Othello</h1>
        <div className="seg">
          <button className={mode === 'ai' ? 'active' : ''} onClick={() => handleRestart('ai', humanSide)}>
            vs AI
          </button>
          <button className={mode === 'local' ? 'active' : ''} onClick={() => handleRestart('local', humanSide)}>
            2P Local
          </button>
        </div>
        {mode === 'ai' && (
          <select
            className="select"
            aria-label="AI difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
          >
            <option value="casual">Casual</option>
            <option value="tactical">Tactical</option>
            <option value="master">Master</option>
          </select>
        )}
      </header>

      <section className="scoreboard">
        <div className={`score-card ${turn === 'green' && !gameOver ? 'active' : ''}`}>
          <Disc owner="green" size="sm" />
          <span className="score-num">{counts.green}</span>
        </div>
        <div className="status">{statusText}</div>
        <div className={`score-card right ${turn === 'blue' && !gameOver ? 'active' : ''}`}>
          <span className="score-num">{counts.blue}</span>
          <Disc owner="blue" size="sm" />
        </div>
      </section>

      <section className="board-wrap" role="grid" aria-label="Othello board">
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isValid = moveMap.has(`${r},${c}`) && !(mode === 'ai' && turn !== humanSide);
            const isLast = lastMove?.row === r && lastMove?.col === c;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className={`cell ${isLast ? 'last-move' : ''}`}
                onClick={() => handleCellClick(r, c)}
                aria-label={`Row ${r + 1} Column ${'ABCDEFGH'[c]}`}
              >
                {cell ? <Disc owner={cell} /> : isValid ? <span className={`hint-dot ${showHint ? 'highlighted' : ''}`} /> : null}
              </button>
            );
          })
        )}
      </section>

      <section className="controls">
        <button type="button" onClick={handleUndo} disabled={history.length === 0}>
          Undo
        </button>
        <button type="button" onClick={() => setShowHint((v) => !v)} disabled={gameOver}>
          Hint
        </button>
        <button type="button" onClick={() => setSoundOn((v) => !v)}>
          {soundOn ? 'Sound On' : 'Muted'}
        </button>
        <button type="button" onClick={() => handleRestart()}>
          Restart
        </button>
      </section>

      <section className="log" aria-live="polite">
        {log.map((entry, i) => (
          <div key={`${entry}-${i}`}>{entry}</div>
        ))}
      </section>
    </main>
  );
}
