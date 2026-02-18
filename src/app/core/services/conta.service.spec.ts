import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ContaService } from './conta.service';
import { environment } from '../../../environments/environment';
import { of, throwError } from 'rxjs';

describe('ContaService', () => {
  let service: ContaService;
  let httpMock: HttpTestingController;
  const API = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ContaService]
    });
    service = TestBed.inject(ContaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Deve ser criado', () => {
    expect(service).toBeTruthy();
  });

  it('Deve buscar conta por número (GET)', () => {
    const mockConta = { numeroConta: '123', saldo: 100 };
    service.buscarPorNumero('123').subscribe(res => expect(res).toEqual(mockConta));
    const req = httpMock.expectOne(`${API}/usuarios/contas/123`);
    expect(req.request.method).toBe('GET');
    req.flush(mockConta);
  });

  it('Deve buscar extrato (GET)', () => {
    const mockExtrato = [{ id: 1, valor: 50 }];
    service.buscarExtrato('123').subscribe(res => expect(res.length).toBe(1));
    const req = httpMock.expectOne(`${API}/usuarios/contas/123/extrato`);
    req.flush(mockExtrato);
  });

  it('Deve salvar nova conta e tratar erro (POST com pipe)', () => {
    const dados = { nome: 'Teste' };
    service.salvarNovaConta(dados).subscribe(res => expect(res).toBeTruthy());
    const req = httpMock.expectOne(`${API}/admin/contas`);
    req.flush({ status: 'sucesso' });
    service.salvarNovaConta(dados).subscribe({
      error: (err) => expect(err.status).toBe(500)
    });
    const reqErr = httpMock.expectOne(`${API}/admin/contas`);
    reqErr.flush('Erro no servidor', { status: 500, statusText: 'Server Error' });
  });

  it('Deve listar usuários comuns (GET)', () => {
    service.listarUsuariosComuns().subscribe();
    const req = httpMock.expectOne(`${API}/usuarios/contas/admin/usuarios`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('Deve realizar saque (POST)', () => {
    service.sacar('123', 50).subscribe();
    const req = httpMock.expectOne(`${API}/usuarios/contas/123/saque`);
    expect(req.request.body).toEqual({ valor: 50 });
    req.flush({});
  });

it('Deve realizar depósito (POST)', () => {
  service.depositar('123', 100).subscribe(res => {
    expect(res).toBeDefined(); // Adicione esta linha
  });
  const req = httpMock.expectOne(`${API}/usuarios/contas/123/deposito`);
  req.flush({ status: 'ok' });
});

  it('Deve realizar transferência (POST)', () => {
    service.transferir('1', '2', 30).subscribe();
    const req = httpMock.expectOne(`${API}/usuarios/contas/transferir`);
    expect(req.request.body).toEqual({ origem: '1', destino: '2', valor: 30 });
    req.flush({});
  });

  it('Deve calcular saldos parciais corretamente (Lógica de Extrato)', () => {
    const transacoes = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2026-01-01T10:00:00' },
      { valor: 30, tipo: 'SAQUE', dataHora: '2026-01-01T11:00:00' },
      { valor: 20, tipo: 'TRANSFERENCIA SAIDA', dataHora: '2026-01-01T12:00:00' }
    ];
    const resultado = service.processarExtratoComSaldos(transacoes);
    expect(resultado[0].saldoParcial).toBe(50);
    expect(resultado[1].saldoParcial).toBe(70);
    expect(resultado[2].saldoParcial).toBe(100);
  });
});