import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

@Component({
  selector: 'app-home',
  imports: [InteractiveBgComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  readonly bg = PAGE_BACKGROUNDS.home;
  readonly webglReady = signal<boolean>(false);
}
