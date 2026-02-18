import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginComponent } from './login.component';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';

// Mocks dos seus serviços
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  
  // Criamos "espiões" para interceptar as chamadas
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    // Definimos quais métodos dos serviços queremos monitorar
    const authSpy = jasmine.createSpyObj('AuthService', ['login', 'setUsuario']);
    const notifSpy = jasmine.createSpyObj('NotificationService', ['exibirToast', 'erro']);
    const rotSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent, FormsModule], // LoginComponent é standalone
      providers: [
        { provide: AuthService, useValue: authSpy },
        { provide: NotificationService, useValue: notifSpy },
        { provide: Router, useValue: rotSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    
    // Atribuímos os mocks para uso nos testes
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    notificationSpy = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  it('Deve criar o componente de login', () => {
    expect(component).toBeTruthy();
  });

  it('Deve redirecionar para /admin-dashboard quando o perfil for ADMIN', () => {
    // 1. Preparamos o dado falso que o "servidor" retornaria
    const mockContaAdmin = { 
      cliente: { nome: 'Edson' }, 
      perfil: 'ADMIN', 
      numeroConta: '123' 
    };
    
    // 2. Simulamos o retorno do serviço de login
    authServiceSpy.login.and.returnValue(of(mockContaAdmin));

    // 3. Executamos a função de login
    component.realizarLogin();

    // 4. Verificações (Expects)
    expect(authServiceSpy.setUsuario).toHaveBeenCalledWith(mockContaAdmin);
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Bem-vindo, Edson!', 'success', 5000);
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin-dashboard']);
  });

  it('Deve redirecionar para /user-dashboard quando o perfil for USUARIO', () => {
    const mockContaUser = { 
      cliente: { nome: 'João' }, 
      perfil: 'usuario', 
      numeroConta: '456' 
    };
    
    authServiceSpy.login.and.returnValue(of(mockContaUser));

    component.realizarLogin();

    expect(routerSpy.navigate).toHaveBeenCalledWith(['/user-dashboard']);
  });

  it('Deve exibir mensagem de erro quando a autenticação falhar', () => {
    // Simulamos um erro vindo do backend
    authServiceSpy.login.and.returnValue(throwError(() => new Error('401 Unauthorized')));

    component.realizarLogin();

    expect(notificationSpy.erro).toHaveBeenCalledWith('Falha na autenticação! Verifique número da conta e senha.');
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('Deve usar "Usuário" como nome padrão se o cliente não tiver nome', () => {
    const mockContaSemNome = { 
      perfil: 'usuario', 
      numeroConta: '789' 
    };
    
    authServiceSpy.login.and.returnValue(of(mockContaSemNome));

    component.realizarLogin();

    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Bem-vindo, Usuário!', 'success', 5000);
  });
});