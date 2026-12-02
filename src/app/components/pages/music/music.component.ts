import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { FooterComponent } from '../../global/footer/footer.component';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

@Component({
  selector: 'app-music',
  imports: [FooterComponent, InteractiveBgComponent],
  templateUrl: './music.component.html',
  styleUrl: './music.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MusicComponent {
  readonly bg = PAGE_BACKGROUNDS.music;
  readonly webglReady = signal<boolean>(false);
}
