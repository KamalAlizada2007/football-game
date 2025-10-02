import { Component, signal } from '@angular/core';
import { GameCanvasComponent } from "./game-canvas/game-canvas.component";

@Component({
  selector: 'app-root',
  imports: [GameCanvasComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class App {
  protected readonly title = signal('football-game');
}
