import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';

interface Vec { x: number; y: number; }
interface Player {
  id: number;
  team: 'A' | 'B';
  pos: Vec;
  vel: Vec;
  radius: number;
  color: string;
  controlled?: boolean;
}
interface Ball {
  pos: Vec;
  vel: Vec;
  radius: number;
}

@Component({
  selector: 'app-game-canvas',
  templateUrl: './game-canvas.component.html',
  styleUrls: ['./game-canvas.component.css']
})
export class GameCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gameCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private rafId: number | null = null;
  paused = false;

  players: Player[] = [];
  ball!: Ball;

  private controlledPlayerId = 0;
  private keys: Record<string, boolean> = {};

  private width = 900;
  private height = 600;

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not available');
    this.ctx = ctx;

    this.initGame();
    this.loop();
  }

  ngOnDestroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  initGame() {
    this.players = [];
    const teamASpawnX = 200;
    const teamBSpawnX = this.width - 200;
    const rows = 3; 
    const perRowA = Math.ceil(11 / rows);
    const perRowB = perRowA;

   
    let id = 0;
    for (let i = 0; i < 11; i++) {
      const row = Math.floor(i / perRowA);
      const idxInRow = i % perRowA;
      const spacingX = 40;
      const spacingY = 70;
      const x = teamASpawnX - row * 60 + idxInRow * spacingX;
      const y = 150 + (idxInRow * spacingY / perRowA) + (row * 80);
      this.players.push({
        id: id++,
        team: 'A',
        pos: { x, y },
        vel: { x: 0, y: 0 },
        radius: 12,
        color: '#1976d2', 
        controlled: i === 0
      });
    }

    for (let i = 0; i < 11; i++) {
      const row = Math.floor(i / perRowB);
      const idxInRow = i % perRowB;
      const spacingX = 40;
      const spacingY = 70;
      const x = teamBSpawnX + row * 60 - idxInRow * spacingX;
      const y = 150 + (idxInRow * spacingY / perRowB) + (row * 80);
      this.players.push({
        id: id++,
        team: 'B',
        pos: { x, y },
        vel: { x: 0, y: 0 },
        radius: 12,
        color: '#e53935', 
      });
    }

    this.ball = {
      pos: { x: this.width / 2, y: this.height / 2 },
      vel: { x: 0, y: 0 },
      radius: 8
    };
  }

  resetGame() {
    this.initGame();
  }

  togglePause() {
    this.paused = !this.paused;
    if (!this.paused) this.loop();
  }

  private loop = () => {
    if (this.paused) return;
    this.update(1 / 60);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    const cp = this.players.find(p => p.controlled);
    if (cp) {
      const speed = 160; 
      let vx = 0, vy = 0;
      if (this.keys['ArrowUp']) vy = -1;
      if (this.keys['ArrowDown']) vy = 1;
      if (this.keys['ArrowLeft']) vx = -1;
      if (this.keys['ArrowRight']) vx = 1;
      
      const len = Math.hypot(vx, vy) || 1;
      cp.vel.x = (vx / len) * speed;
      cp.vel.y = (vy / len) * speed;
    }

    for (const p of this.players) {
      if (!p.controlled) {
        p.vel.x += (Math.random() - 0.5) * 20;
        p.vel.y += (Math.random() - 0.5) * 20;
        const max = 60;
        const sp = Math.hypot(p.vel.x, p.vel.y);
        if (sp > max) {
          p.vel.x = (p.vel.x / sp) * max;
          p.vel.y = (p.vel.y / sp) * max;
        }
      }

      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;

      p.vel.x *= 0.9;
      p.vel.y *= 0.9;

      const margin = 16;
      p.pos.x = Math.max(margin, Math.min(this.width - margin, p.pos.x));
      p.pos.y = Math.max(margin, Math.min(this.height - margin, p.pos.y));
    }

    this.ball.pos.x += this.ball.vel.x * dt;
    this.ball.pos.y += this.ball.vel.y * dt;

    this.ball.vel.x *= 0.995;
    this.ball.vel.y *= 0.995;
    if (Math.hypot(this.ball.vel.x, this.ball.vel.y) < 5) {
      this.ball.vel.x *= 0.9;
      this.ball.vel.y *= 0.9;
    }

    for (const p of this.players) {
      const dx = this.ball.pos.x - p.pos.x;
      const dy = this.ball.pos.y - p.pos.y;
      const dist = Math.hypot(dx, dy);
      const minDist = p.radius + this.ball.radius;
      if (dist < minDist) {
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        const overlap = minDist - dist + 0.5;
        this.ball.pos.x += nx * overlap;
        this.ball.pos.y += ny * overlap;

        const relVelX = this.ball.vel.x - p.vel.x;
        const relVelY = this.ball.vel.y - p.vel.y;
        const impact = relVelX * nx + relVelY * ny;

        if (impact < 1.5) {
          const kick = 220;
          const kicker = p.controlled ? 1.6 : 1.0;
          this.ball.vel.x = p.vel.x + nx * kick * kicker;
          this.ball.vel.y = p.vel.y + ny * kick * kicker;
        }
      }
    }

    if (this.ball.pos.x - this.ball.radius < 0) {
      this.ball.pos.x = this.ball.radius;
      this.ball.vel.x *= -0.6;
    } else if (this.ball.pos.x + this.ball.radius > this.width) {
      this.ball.pos.x = this.width - this.ball.radius;
      this.ball.vel.x *= -0.6;
    }
    if (this.ball.pos.y - this.ball.radius < 0) {
      this.ball.pos.y = this.ball.radius;
      this.ball.vel.y *= -0.6;
    } else if (this.ball.pos.y + this.ball.radius > this.height) {
      this.ball.pos.y = this.height - this.ball.radius;
      this.ball.vel.y *= -0.6;
    }

    const goalWidth = 120;
    const goalHeight = 80;
    if (this.ball.pos.x - this.ball.radius < 4 && Math.abs(this.ball.pos.y - this.height / 2) < goalHeight / 2) {
      console.log('Goal for Team B!');
      this.resetBallAfterGoal();
    }
    if (this.ball.pos.x + this.ball.radius > this.width - 4 && Math.abs(this.ball.pos.y - this.height / 2) < goalHeight / 2) {
      console.log('Goal for Team A!');
      this.resetBallAfterGoal();
    }
  }

  private resetBallAfterGoal() {
    this.ball.pos = { x: this.width / 2, y: this.height / 2 };
    this.ball.vel = { x: 0, y: 0 };
    for (const p of this.players) {
      p.pos.y = this.height / 2 + (Math.random() - 0.5) * 120;
    }
  }

  private render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(this.width / 2, 0);
    ctx.lineTo(this.width / 2, this.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(this.width / 2, this.height / 2, 60, 0, Math.PI * 2);
    ctx.stroke();

    const goalW = 8;
    const goalH = 120;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, (this.height - goalH) / 2, goalW, goalH);
    ctx.fillRect(this.width - goalW, (this.height - goalH) / 2, goalW, goalH);

    
    for (const p of this.players) {
      
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.ellipse(p.pos.x + 2, p.pos.y + p.radius + 3, p.radius * 0.9, p.radius * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = p.color;
      ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = '10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText((p.team + (p.id % 11 + 1)), p.pos.x, p.pos.y + 4);
    }

    ctx.beginPath();
    ctx.fillStyle = '#ffffff';
    ctx.arc(this.ball.pos.x, this.ball.pos.y, this.ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent) {
    this.keys[e.key] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(e: KeyboardEvent) {
    this.keys[e.key] = false;
  }
}
