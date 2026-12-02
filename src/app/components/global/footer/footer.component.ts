import { Component, Input, OnChanges, OnInit } from '@angular/core';

@Component({
  selector: 'app-footer',
  imports: [],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent implements OnInit, OnChanges {
  @Input() current: string = '';
  @Input() lightText: boolean = false;

  routes: string[][] = [
    ['bio', '/bio'],
    ['music (demus)', '/music'],
    ['games (arinu)', '/games'],
    ['archive', '/archive'],
    ['blog', '/blog'],
  ];
  links: string[][][] = [
    [[], []],
    [[], []],
  ];
  dark: boolean = false;
  icon_color: string = '#ffffff';

  background: boolean = false;
  private isArticleMode = false;

  ngOnInit(): void {
    if (this.current === 'article') {
      this.isArticleMode = true;
      this.current = 'blog';
    }
    this.syncTheme();
    this.routes = this.routes.filter((route) => route[0] !== this.current);

    this.links[0][0] = this.routes[0];
    this.links[0][1] = this.routes[1];
    this.links[1][0] = this.routes[2];
    this.links[1][1] = this.routes[3];

    if (this.current === 'games (arinu)') {
      this.background = true;
    }
  }

  ngOnChanges(): void {
    this.syncTheme();
  }

  private syncTheme(): void {
    if (this.isArticleMode) {
      this.dark = !this.lightText;
      this.icon_color = this.lightText ? '#ffffff' : '#000000';
    }
  }
}
