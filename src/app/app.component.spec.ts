import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { RouterModule } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // Adicionamos o RouterTestingModule porque seu HTML usa <router-outlet>
      imports: [AppComponent, RouterTestingModule],
    }).compileComponents();
  });

  it('Deve criar o app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('Deve conter um elemento com a classe main-wrapper', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    // Verifica se a div que você criou no HTML está lá
    expect(compiled.querySelector('.main-wrapper')).toBeTruthy();
  });

  it('Deve renderizar o router-outlet', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    // Verifica se o componente de rotas do Angular está presente
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
  });
});