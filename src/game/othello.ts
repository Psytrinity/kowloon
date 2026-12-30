export type Player = 'green' | 'blue';
export type Cell = Player | null;
export type Board = Cell[][];
export type Difficulty = 'casual' | 'tactical' | 'master';
export type Mode = 'ai' | 'local';

export interface Move {
  row: number;
  col: number;
  flips: [number, number][];
}

export interface Snapshot {
  board: Board;
  turn: Player;
  lastMove: { row: number; col: number } | null;
  log: string[];
}

export const BOARD_SIZE = 8;

const DIRS: [number, number][] = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const POS_WEIGHTS: number[][] = [
  [120, -25, 20,  5,  5, 20, -25, 120],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [  5,  -5,  3,  3,  3,  3,  -5,   5],
  [  5,  -5,  3,  3,  3,  3,  -5,   5],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [-25, -45, -5, -5, -5, -5, -45, -25],
  [120, -25, 20,  5,  5, 20, -25, 120],
];

export const opponentOf = (p: Player): Player => (p === 'green' ? 'blue' : 'green');

export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array<Cell>(BOARD_SIZE).fill(null)
  );
  board[3][3] = 'blue';
  board[3][4] = 'green';
  board[4][3] = 'green';
  board[4][4] = 'blue';
  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function getFlips(board: Board, row: number, col: number, player: Player): [number, number][] {
  if (board[row][col] !== null) return [];
  const opp = opponentOf(player);
  const flips: [number, number][] = [];

  for (const [dr, dc] of DIRS) {
    let r = row + dr;
    let c = col + dc;
    const line: [number, number][] = [];
    while (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === opp) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE && board[r][c] === player) {
      flips.push(...line);
    }
  }
  return flips;
}

export function getValidMoves(board: Board, player: Player): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const flips = getFlips(board, r, c, player);
      if (flips.length > 0) moves.push({ row: r, col: c, flips });
    }
  }
  return moves;
}

export function applyMove(board: Board, move: Move, player: Player): Board {
  const next = cloneBoard(board);
  next[move.row][move.col] = player;
  for (const [r, c] of move.flips) next[r][c] = player;
  return next;
}

export function countDiscs(board: Board): { green: number; blue: number; empty: number } {
  let green = 0;
  let blue = 0;
  let empty = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 'green') green++;
      else if (cell === 'blue') blue++;
      else empty++;
    }
  }
  return { green, blue, empty };
}

export function formatCoord(row: number, col: number): string {
  return `${'ABCDEFGH'[col]}${row + 1}`;
}

function evaluateBoard(board: Board, ai: Player): number {
  const opp = opponentOf(ai);
  let positional = 0;
  let discs = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c] === ai) {
        positional += POS_WEIGHTS[r][c];
        discs++;
      } else if (board[r][c] === opp) {
        positional -= POS_WEIGHTS[r][c];
        discs--;
      }
    }
  }
  const mobility = getValidMoves(board, ai).length - getValidMoves(board, opp).length;
  return positional * 4 + mobility * 12 + discs;
}

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ai: Player
): number {
  const current = maximizing ? ai : opponentOf(ai);
  const moves = getValidMoves(board, current);

  if (depth === 0) return evaluateBoard(board, ai);

  if (moves.length === 0) {
    const oppMoves = getValidMoves(board, opponentOf(current));
    if (oppMoves.length === 0) {
      const { green, blue } = countDiscs(board);
      const diff = ai === 'green' ? green - blue : blue - green;
      return diff * 10000;
    }
    return minimax(board, depth - 1, alpha, beta, !maximizing, ai);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const score = minimax(applyMove(board, m, current), depth - 1, alpha, beta, false, ai);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const score = minimax(applyMove(board, m, current), depth - 1, alpha, beta, true, ai);
      if (score < best) best = score;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseAIMove(board: Board, ai: Player, difficulty: Difficulty): Move | null {
  const moves = getValidMoves(board, ai);
  if (moves.length === 0) return null;

  if (difficulty === 'casual') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (difficulty === 'tactical') {
    let best = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      const score = POS_WEIGHTS[m.row][m.col] * 3 + m.flips.length * 4 + Math.random() * 2;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  let best = moves[0];
  let bestScore = -Infinity;
  const depth = countDiscs(board).empty <= 10 ? 5 : 3;
  for (const m of moves) {
    const score = minimax(applyMove(board, m, ai), depth - 1, -Infinity, Infinity, false, ai);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
