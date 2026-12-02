import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { FooterComponent } from '../../global/footer/footer.component';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

@Component({
  selector: 'app-games',
  imports: [FooterComponent, InteractiveBgComponent],
  templateUrl: './games.component.html',
  styleUrl: './games.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GamesComponent {
  readonly bg = PAGE_BACKGROUNDS.games;
  readonly webglReady = signal<boolean>(false);
}
