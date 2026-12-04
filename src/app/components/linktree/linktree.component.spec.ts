import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LinktreeComponent } from './linktree.component';

describe('LinktreeComponent', () => {
  let component: LinktreeComponent;
  let fixture: ComponentFixture<LinktreeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LinktreeComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(LinktreeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
