import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PAGE_BACKGROUNDS } from '../../../config/page-backgrounds.config';
import { HeaderComponent } from '../../global/header/header.component';
import { FooterComponent } from '../../global/footer/footer.component';
import { InteractiveBgComponent } from '../../global/interactive-bg/interactive-bg.component';

@Component({
  selector: 'app-bio',
  imports: [HeaderComponent, FooterComponent, InteractiveBgComponent],
  templateUrl: './bio.component.html',
  styleUrl: './bio.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BioComponent {
  readonly bg = PAGE_BACKGROUNDS.bio;
  readonly webglReady = signal<boolean>(false);
}
