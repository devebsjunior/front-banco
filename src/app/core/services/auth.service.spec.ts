import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AuthService]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    localStorage.clear();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Deve ser criado', () => {
    expect(service).toBeTruthy();
  });

  it('Deve realizar login via POST (login)', () => {
    const mockCredenciais = { login: '123', senha: 'abc' };
    const mockResposta = { id: 1, nome: 'Edson' };
    service.login(mockCredenciais).subscribe(response => {
      expect(response).toEqual(mockResposta);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush(mockResposta);
  });

  it('Deve salvar usuario no signal e no localStorage (setUsuario)', () => {
    const dados = { nome: 'Edson', conta: '99' };
    service.setUsuario(dados);
    expect(localStorage.getItem('usuario_banco')).toContain('Edson');
    expect(service.getUsuario()).toEqual(dados);
  });

  it('Deve recuperar do localStorage se o signal estiver vazio (getUsuario)', () => {
    const dados = { nome: 'Edson', conta: '100' };
    localStorage.setItem('usuario_banco', JSON.stringify(dados));
    const recuperado = service.getUsuario();
    expect(recuperado).toEqual(dados);
  });

  it('Deve limpar tudo ao sair (logout)', () => {
    service.setUsuario({ nome: 'Teste' });
    service.logout();
    expect(service.getUsuario()).toBeNull();
    expect(localStorage.getItem('usuario_banco')).toBeNull();
  });
});