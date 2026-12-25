import { COLS, PIECE_COLORS, ROWS } from '../engine/constants';
import { getGhostPiece } from '../engine/engine';
import { getCells } from '../engine/pieces';
import type { Board, GameState, Piece, PieceType } from '../engine/types';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws one neon block (or its ghost outline) in CSS pixel coordinates. */
function drawBlock(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  color: string,
  ghost: boolean,
  ghostAlpha: number,
): void {
  const pad = Math.max(1, size * 0.055);
  const x = px + pad;
  const y = py + pad;
  const s = size - pad * 2;
  const radius = Math.max(2, size * 0.16);

  ctx.save();

  if (ghost) {
    ctx.globalAlpha = 0.14 * ghostAlpha;
    ctx.fillStyle = color;
    roundRectPath(ctx, x, y, s, s, radius);
    ctx.fill();

    ctx.globalAlpha = 0.92 * ghostAlpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, size * 0.085);
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 0.35;
    roundRectPath(ctx, x + 1, y + 1, s - 2, s - 2, radius);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.5 * ghostAlpha;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, size * 0.03);
    roundRectPath(ctx, x + s * 0.24, y + s * 0.24, s * 0.52, s * 0.52, radius * 0.5);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Outer neon glow fill.
  ctx.shadowColor = color;
  ctx.shadowBlur = size * 0.48;
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, s, s, radius);
  ctx.fill();

  // Crisp neon body.
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, s, s, radius);
  ctx.fill();

  // Top sheen for a glossy inner highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  roundRectPath(ctx, x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.3, radius * 0.55);
  ctx.fill();

  // Bottom shade for depth.
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  roundRectPath(ctx, x + s * 0.1, y + s * 0.64, s * 0.8, s * 0.26, radius * 0.55);
  ctx.fill();

  // Inner bright stroke.
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = Math.max(1, size * 0.05);
  roundRectPath(ctx, x + 0.8, y + 0.8, s - 1.6, s - 1.6, radius * 0.92);
  ctx.stroke();

  // Dark outer rim separates neighbouring neon blocks.
  ctx.strokeStyle = 'rgba(5,9,20,0.78)';
  ctx.lineWidth = Math.max(1, size * 0.045);
  roundRectPath(ctx, px + 0.8, py + 0.8, size - 1.6, size - 1.6, radius + 1);
  ctx.stroke();

  ctx.restore();
}

export class BoardRenderer {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly nextCtx: CanvasRenderingContext2D | null;
  private width = 0;
  private height = 0;
  private cell = 0;
  private dpr = 1;
  private lastNextKey = '';

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly nextCanvas: HTMLCanvasElement | null = null,
  ) {
    this.ctx = canvas.getContext('2d');
    this.nextCtx = nextCanvas ? nextCanvas.getContext('2d') : null;
  }

  /** Sizes the canvas backing store for crisp rendering at the given DPR. */
  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    const safeDpr = Math.max(1, Number.isFinite(dpr) ? dpr : 1);
    this.width = cssWidth;
    this.height = cssHeight;
    this.dpr = safeDpr;
    this.cell = cssWidth / COLS;
    this.canvas.width = Math.max(1, Math.round(cssWidth * safeDpr));
    this.canvas.height = Math.max(1, Math.round(cssHeight * safeDpr));
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    if (this.ctx) this.ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
    this.lastNextKey = '';
  }

  /** Renders the whole board, ghost piece, active piece and next preview. */
  render(state: GameState, timeMs: number): void {
    const ctx = this.ctx;
    if (!ctx || this.width <= 0 || this.height <= 0) return;

    this.drawBackground(ctx);
    this.drawGrid(ctx);
    this.drawBoard(ctx, state.board);

    const ghost = getGhostPiece(state);
    if (ghost) {
      const pulse = 0.82 + 0.16 * Math.sin(timeMs / 240);
      this.drawPiece(ctx, ghost, true, pulse);
    }
    if (state.current) {
      this.drawPiece(ctx, state.current, false, 1);
    }

    this.renderNext(state.next);
  }

  private drawBackground(ctx: CanvasRenderingContext2D): void {
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, '#0a0e1a');
    gradient.addColorStop(0.55, '#0b0f1a');
    gradient.addColorStop(1, '#111827');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    const glow = ctx.createRadialGradient(
      this.width / 2,
      this.height * 0.12,
      0,
      this.width / 2,
      this.height * 0.12,
      this.height * 0.7,
    );
    glow.addColorStop(0, 'rgba(34, 229, 255, 0.1)');
    glow.addColorStop(1, 'rgba(34, 229, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawGrid(ctx: CanvasRenderingContext2D): void {
    const c = this.cell;
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 140, 255, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < COLS; x++) {
      const px = Math.round(x * c) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.height);
    }
    for (let y = 1; y < ROWS; y++) {
      const py = Math.round(y * c) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(this.width, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawBoard(ctx: CanvasRenderingContext2D, board: Board): void {
    const c = this.cell;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const type = board[y][x];
        if (!type) continue;
        drawBlock(ctx, x * c, y * c, c, PIECE_COLORS[type], false, 1);
      }
    }
  }

  private drawPiece(ctx: CanvasRenderingContext2D, piece: Piece, ghost: boolean, alpha: number): void {
    const c = this.cell;
    const color = PIECE_COLORS[piece.type];
    for (const cell of getCells(piece)) {
      if (cell.y < 0 || cell.y >= ROWS || cell.x < 0 || cell.x >= COLS) continue;
      drawBlock(ctx, cell.x * c, cell.y * c, c, color, ghost, alpha);
    }
  }

  private renderNext(type: PieceType): void {
    const canvas = this.nextCanvas;
    const ctx = this.nextCtx;
    if (!canvas || !ctx) return;

    const logical = 40;
    const dpr = Math.max(2, Math.min(4, Math.round(this.dpr)));
    const key = `${type}:${dpr}`;
    if (this.lastNextKey === key) return;
    this.lastNextKey = key;

    const backing = logical * dpr;
    if (canvas.width !== backing || canvas.height !== backing) {
      canvas.width = backing;
      canvas.height = backing;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, logical, logical);

    const cells = getCells({ type, rotation: 0, x: 0, y: 0 });
    const xs = cells.map((cell) => cell.x);
    const ys = cells.map((cell) => cell.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX + 1;
    const spanY = maxY - minY + 1;
    const cellSize = Math.min(logical / 4.6, (logical * 0.82) / Math.max(spanX, spanY));
    const offsetX = (logical - spanX * cellSize) / 2 - minX * cellSize;
    const offsetY = (logical - spanY * cellSize) / 2 - minY * cellSize;

    const color = PIECE_COLORS[type];
    for (const cell of cells) {
      drawBlock(ctx, offsetX + cell.x * cellSize, offsetY + cell.y * cellSize, cellSize, color, false, 1);
    }
  }
}
