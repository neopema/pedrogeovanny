import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/pages/home/home.component').then(
        (m) => m.HomeComponent
      ),
    title: 'pedro geovanny | digital artist',
  },
  {
    path: 'alt',
    loadComponent: () =>
      import('./components/pages/welcome/welcome.component').then(
        (m) => m.WelcomeComponent
      ),
    title: 'pedro geovanny | digital artist',
  },
  {
    path: 'music',
    loadComponent: () =>
      import('./components/pages/music/music.component').then(
        (m) => m.MusicComponent
      ),
    title: 'pedro geovanny | music',
  },
  {
    path: 'bio',
    loadComponent: () =>
      import('./components/pages/bio/bio.component').then(
        (m) => m.BioComponent
      ),
    title: 'pedro geovanny | bio',
  },
  {
    path: 'games',
    loadComponent: () =>
      import('./components/pages/games/games.component').then(
        (m) => m.GamesComponent
      ),
    title: 'pedro geovanny | games',
  },
  {
    path: 'archive',
    loadComponent: () =>
      import('./components/pages/gallery/gallery.component').then(
        (m) => m.GalleryComponent
      ),
    title: 'pedro geovanny | archive',
  },
  {
    path: 'blog',
    loadChildren: () =>
      import('./modules/blog/blog.module').then((m) => m.BlogModule),
  },
  {
    path: 'linktree',
    loadComponent: () =>
      import('./components/linktree/linktree.component').then(
        (m) => m.LinktreeComponent
      ),
    title: 'pedro geovanny | linktree',
  },
];
