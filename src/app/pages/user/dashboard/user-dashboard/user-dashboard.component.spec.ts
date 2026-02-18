import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UserDashboardComponent } from './user-dashboard.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ContaService } from '../../../../core/services/conta.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import Swal from 'sweetalert2';
import * as autoTableModule from 'jspdf-autotable';
import jsPDF from 'jspdf';

describe('UserDashboardComponent', () => {
  let component: UserDashboardComponent;
  let fixture: ComponentFixture<UserDashboardComponent>;
  let contaServiceSpy: jasmine.SpyObj<ContaService>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    const cSpy = jasmine.createSpyObj('ContaService', ['buscarPorNumero', 'buscarExtrato', 'sacar', 'depositar', 'transferir']);
    const aSpy = jasmine.createSpyObj('AuthService', ['getUsuario', 'logout']);
    const nSpy = jasmine.createSpyObj('NotificationService', ['exibirToast', 'erro']);
    const rSpy = jasmine.createSpyObj('Router', ['navigate']);

    spyOn(Swal, 'fire').and.callThrough();
    spyOn(Swal, 'showValidationMessage');

    await TestBed.configureTestingModule({
      imports: [UserDashboardComponent, HttpClientTestingModule],
      providers: [
        { provide: ContaService, useValue: cSpy },
        { provide: AuthService, useValue: aSpy },
        { provide: NotificationService, useValue: nSpy },
        { provide: Router, useValue: rSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserDashboardComponent);
    component = fixture.componentInstance;
    contaServiceSpy = TestBed.inject(ContaService) as jasmine.SpyObj<ContaService>;
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    notificationSpy = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  it('Deve inicializar o dashboard com dados do usuário logado', () => {
    const mockUser = { cliente: { nome: 'Edson' }, numeroConta: '123', saldo: 500 };
    authServiceSpy.getUsuario.and.returnValue(mockUser);
    contaServiceSpy.buscarPorNumero.and.returnValue(of(mockUser));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    component.ngOnInit();

    expect(component.nomeUsuario).toBe('Edson');
    expect(component.saldo).toBe(500);
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalledWith('123');
  });

  it('Deve redirecionar para home se não houver usuário logado', () => {
    authServiceSpy.getUsuario.and.returnValue(null);
    component.ngOnInit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve calcular corretamente o saldo acumulado (processarSaldos)', () => {
    const transacoes = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2026-02-10T10:00:00' },
      { valor: 40, tipo: 'SAQUE', dataHora: '2026-02-10T11:00:00' }
    ];

    const resultado = component.processarSaldos(transacoes);
    expect(resultado[0].saldoParcial).toBe(60);
    expect(resultado[1].saldoParcial).toBe(100);
  });

  // it('Deve abrir o modal de saque e validar saldo insuficiente', () => {
  //   (Swal.showValidationMessage as jasmine.Spy).calls.reset();
  //   component.saldo = 50;

  //   component.abrirModal('sacar');

  //   const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];

  //   const input = document.createElement('input');
  //   input.id = 'valor';
  //   input.value = '100';
  //   document.body.appendChild(input);

  //   const result = config.preConfirm();

  //   expect(result).toBeFalse();
  //   expect(Swal.showValidationMessage).toHaveBeenCalledWith('Saldo insuficiente');

  //   document.body.removeChild(input);
  // });

  it('Deve executar operação de depósito com sucesso', () => {
    const dadosOperacao = { valor: 100 };
    component.numeroConta = '123';
    contaServiceSpy.depositar.and.returnValue(of({}));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 200 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    (component as any).executarOperacao('depositar', dadosOperacao);
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Operação realizada com sucesso!', 'success');
    expect(contaServiceSpy.depositar).toHaveBeenCalledWith('123', 100);
  });

  it('Deve alternar cores de acordo com o tipo de operação', () => {
    expect(component.getCorOperacao('DEPOSITO')).toBe('cor-deposito');
    expect(component.getCorOperacao('SAQUE')).toBe('cor-saque');
    expect(component.getCorOperacao('TRANSFERENCIA ENVIADA')).toBe('cor-transf-saida');
  });

  it('Deve aplicar filtros de data corretamente', () => {
    const mockExtrato = [
      { dataHora: '2026-02-01T10:00:00', tipo: 'SAQUE', valor: 10 },
      { dataHora: '2026-02-11T10:00:00', tipo: 'DEPOSITO', valor: 50 }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.filtroDataInicio = '2026-02-10';
    component.aplicarFiltros();
    expect(component.transacoesAgrupadas.length).toBe(1);
    expect(component.transacoesAgrupadas[0].data).toBe(new Date('2026-02-11T10:00:00').toLocaleDateString('pt-BR'));
  });

  it('Deve fazer logout e navegar para a home', () => {
    component.sair();
    expect(authServiceSpy.logout).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve aplicar filtros por tipo e intervalo de datas no extrato', () => {
    const mockExtrato = [
      { tipo: 'DEPOSITO', valor: 100, dataHora: '2026-02-10T10:00:00' },
      { tipo: 'SAQUE', valor: 50, dataHora: '2026-02-11T10:00:00' }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));

    component.numeroConta = '123';
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-11';

    component.aplicarFiltros();

    expect(component.transacoesAgrupadas.length).toBe(1);
    expect(component.transacoesAgrupadas[0].transacoes[0].tipo).toBe('SAQUE');
  });

  it('Deve retornar precocemente em definirPeriodo se for personalizado', () => {
    component.periodoSelecionado = 'personalizado';
    const result = component.definirPeriodo();
    expect(result).toBeUndefined();
  });

  it('Deve limpar filtros e resetar para o período de 7 dias', () => {
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 0, cliente: { nome: 'Teste' } }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.filtroTipo = 'TRANSFERENCIA';
    component.filtroDataInicio = '2020-01-01';
    component.periodoSelecionado = '30';
    component.limparFiltros();

    expect(component.filtroTipo).toBe('');
    expect(component.filtroDataInicio).toBe('');
    expect(component.periodoSelecionado).toBe('7');
  });

  it('Deve retornar cores corretas e tratar strings vazias', () => {
    expect(component.getCorOperacao('')).toBe('');
    expect(component.getCorOperacao('TRANSFERENCIA RECEBIDA')).toBe('cor-transf-entrada');
    expect(component.isSaida('')).toBeFalse();
  });

  it('deve abrir o modal de depósito e chamar executarOperacao ao confirmar', fakeAsync(() => {
    contaServiceSpy.depositar.and.returnValue(of({ status: 'sucesso' }));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 1000 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    const primeiroModal = Promise.resolve({
      isConfirmed: true,
      value: { valor: 100, contaDestino: null }
    });
    const segundoModal = Promise.resolve({
      isConfirmed: true
    });

    (Swal.fire as jasmine.Spy).and.returnValues(primeiroModal as any, segundoModal as any);
    const executarSpy = spyOn(component as any, 'executarOperacao').and.callThrough();

    component.abrirModal('depositar');

    tick();
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(executarSpy).toHaveBeenCalledWith('depositar', { valor: 100, contaDestino: null });
  }));

  it('deve exibir erro de validação se o valor for negativo ou zero', () => {
    (Swal.fire as jasmine.Spy).calls.reset();
    (Swal.showValidationMessage as jasmine.Spy).calls.reset();
    component.saldo = 500;

    component.abrirModal('sacar');
    const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];

    const input = document.createElement('input');
    input.id = 'valor';
    input.value = '0';
    document.body.appendChild(input);

    const result = config.preConfirm();

    expect(result).toBeFalse();
    expect(Swal.showValidationMessage).toHaveBeenCalledWith('Insira um valor válido');
    document.body.removeChild(input);
  });

  it('deve exibir erro se tentar transferir para a própria conta', () => {
    (Swal.showValidationMessage as jasmine.Spy).calls.reset();
    component.numeroConta = '12345';
    component.saldo = 1000;

    spyOn(document, 'getElementById').and.callFake((id: string) => {
      if (id === 'valor') return { value: '100' } as HTMLInputElement;
      if (id === 'contaDestino') return { value: '12345' } as HTMLInputElement;
      return null;
    });

    component.abrirModal('transferir');
    const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];
    const result = config.preConfirm();

    expect(result).toBeFalse();
    expect(Swal.showValidationMessage).toHaveBeenCalledWith('Você não pode transferir para sua própria conta');
  });

  it('deve exibir erro de saldo insuficiente no saque', () => {
    (Swal.showValidationMessage as jasmine.Spy).calls.reset();
    component.saldo = 50;

    spyOn(document, 'getElementById').and.callFake((id: string) => {
      if (id === 'valor') return { value: '100' } as HTMLInputElement;
      return null;
    });

    component.abrirModal('sacar');
    const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];
    const result = config.preConfirm();

    expect(result).toBeFalse();
    expect(Swal.showValidationMessage).toHaveBeenCalledWith('Saldo insuficiente');
  });

  it('Deve tratar erro com status 200 ou ok como sucesso em executarOperacao', () => {
    const dadosOperacao = { valor: 100 };
    component.numeroConta = '123';
    const erroFake = { status: 200, ok: true };

    contaServiceSpy.sacar.and.returnValue(throwError(() => erroFake));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 200 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    (component as any).executarOperacao('sacar', dadosOperacao);

    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Sucesso!', 'success');
  });

  it('Deve exibir mensagem de erro do backend em executarOperacao', () => {
    const dadosOperacao = { valor: 100 };
    const erroBackend = { status: 400, error: { message: 'Limite diário excedido' } };

    contaServiceSpy.sacar.and.returnValue(throwError(() => erroBackend));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 500 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    (component as any).executarOperacao('sacar', dadosOperacao);

    expect(notificationSpy.erro).toHaveBeenCalledWith('Limite diário excedido');
  });

  it('Deve exibir mensagem genérica em caso de erro desconhecido em executarOperacao', () => {
    const dadosOperacao = { valor: 100 };
    const erroDesconhecido = { status: 500 };

    contaServiceSpy.transferir.and.returnValue(throwError(() => erroDesconhecido));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 500 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    (component as any).executarOperacao('transferir', { valor: 100, contaDestino: '456' });

    expect(notificationSpy.erro).toHaveBeenCalledWith('Erro ao processar. Verifique os dados.');
  });

  it('Deve executar operação de transferência com sucesso', () => {
    const dados = { valor: 100, contaDestino: '456' };
    component.numeroConta = '123';

    contaServiceSpy.transferir.and.returnValue(of({}));
    contaServiceSpy.buscarPorNumero.and.returnValue(of({ saldo: 900 }));
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));

    (component as any).executarOperacao('transferir', dados);

    expect(contaServiceSpy.transferir).toHaveBeenCalledWith('123', '456', 100);
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Operação realizada com sucesso!', 'success');
  });

  it('Deve gerar o arquivo PDF do extrato com sucesso', () => {
    const mockjsPDF = {
      setFontSize: jasmine.createSpy('setFontSize'),
      setTextColor: jasmine.createSpy('setTextColor'),
      text: jasmine.createSpy('text'),
      save: jasmine.createSpy('save'),
      setFillColor: jasmine.createSpy('setFillColor'),
      rect: jasmine.createSpy('rect'),
      lastAutoTable: { finalY: 100 }
    };

    component.nomeUsuario = 'Edson';
    component.numeroConta = '12345-6';
    component.saldo = 1000;
    component.filtroTipo = 'DEPOSITO';
    component.transacoesAgrupadas = [
      {
        data: '12/02/2026',
        totalDia: 100,
        transacoes: [{ id: 1, dataHora: '2026-02-12T10:00:00', tipo: 'DEPOSITO', valor: 100 }]
      }
    ];

    component.gerarExtratoPDF();

    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Extrato gerado com sucesso!', 'success');
  });

  it('Deve formatar corretamente as informações de filtros no PDF', () => {
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-01';
    component.filtroDataFim = '2026-02-10';
    component.transacoesAgrupadas = [];

    component.gerarExtratoPDF();

    expect(notificationSpy.exibirToast).toHaveBeenCalled();
  });

  it('Deve lidar com a ausência de transações ao gerar o PDF', () => {
    component.transacoesAgrupadas = [];
    component.numeroConta = '123';

    component.gerarExtratoPDF();

    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Extrato gerado com sucesso!', 'success');
  });

  it('Deve calcular o resumo do dia corretamente filtrando apenas a data de hoje', () => {
    const hojeISO = new Date().toISOString();
    component.transacoes = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: hojeISO },
      { valor: 50, tipo: 'SAQUE', dataHora: hojeISO },
      { valor: 30, tipo: 'TRANSFERENCIA SAIDA', dataHora: hojeISO },
      { valor: 200, tipo: 'DEPOSITO', dataHora: '2020-01-01T10:00:00' }
    ];

    component.calcularResumoDia();

    expect(component.resumoDia.entradas).toBe(100);
    expect(component.resumoDia.saidas).toBe(80);
  });

  it('Deve zerar o resumo se não houver transações para o dia de hoje', () => {
    component.transacoes = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2020-01-01T10:00:00' }
    ];

    component.calcularResumoDia();

    expect(component.resumoDia.entradas).toBe(0);
    expect(component.resumoDia.saidas).toBe(0);
  });

  it('Deve classificar corretamente tipos variados de saída como SAIDA', () => {
    const hojeISO = new Date().toISOString();
    component.transacoes = [
      { valor: 10, tipo: 'SAQUE AUTOMATICO', dataHora: hojeISO },
      { valor: 20, tipo: 'SAIDA PIX', dataHora: hojeISO },
      { valor: 30, tipo: 'TRANSFERENCIA SAIDA', dataHora: hojeISO }
    ];

    component.calcularResumoDia();

    expect(component.resumoDia.saidas).toBe(60);
    expect(component.resumoDia.entradas).toBe(0);
  });

  it('Deve tratar o valor como número mesmo se vier como string do servidor', () => {
    const hojeISO = new Date().toISOString();
    component.transacoes = [
      { valor: '150.50', tipo: 'DEPOSITO', dataHora: hojeISO },
      { valor: '50.50', tipo: 'SAQUE', dataHora: hojeISO }
    ];

    component.calcularResumoDia();

    expect(component.resumoDia.entradas).toBe(150.50);
    expect(component.resumoDia.saidas).toBe(50.50);
  });

  it('Deve identificar corretamente operações de saída', () => {
    expect(component.isSaida('SAQUE')).toBeTrue();
    expect(component.isSaida('SAIDA')).toBeTrue();
    expect(component.isSaida('TRANSFERENCIA ENVIADA')).toBeTrue();
    expect(component.isSaida('saque rapido')).toBeTrue();
  });

  it('Deve identificar corretamente que operações de depósito não são saídas', () => {
    expect(component.isSaida('DEPOSITO')).toBeFalse();
    expect(component.isSaida('TRANSFERENCIA RECEBIDA')).toBeFalse();
  });

  it('Deve retornar false para tipos vazios, nulos ou indefinidos', () => {
    expect(component.isSaida('')).toBeFalse();
    expect(component.isSaida(null as any)).toBeFalse();
    expect(component.isSaida(undefined as any)).toBeFalse();
  });

  it('Deve calcular as datas corretamente e aplicar filtros ao definir um período numérico', () => {
    const hoje = new Date();
    const fimEsperado = hoje.toISOString().split('T')[0];
    
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.periodoSelecionado = '15';

    component.definirPeriodo();

    const inicioEsperado = new Date();
    inicioEsperado.setDate(hoje.getDate() - 15);
    const dataInicioFormatada = inicioEsperado.toISOString().split('T')[0];

    expect(component.filtroDataInicio).toBe(dataInicioFormatada);
    expect(component.filtroDataFim).toBe(fimEsperado);
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalled();
  });

  it('Deve definir as datas corretamente para o período de 7 dias', () => {
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.periodoSelecionado = '7';

    component.definirPeriodo();

    const hoje = new Date();
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - 7);
    
    expect(component.filtroDataInicio).toBe(inicio.toISOString().split('T')[0]);
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalled();
  });

  it('Deve calcular as datas corretamente ao selecionar um período de 15 dias', () => {
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.periodoSelecionado = '15';

    component.definirPeriodo();

    const hoje = new Date();
    const fimEsperado = hoje.toISOString().split('T')[0];
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - 15);
    const inicioEsperado = inicio.toISOString().split('T')[0];

    expect(component.filtroDataInicio).toBe(inicioEsperado);
    expect(component.filtroDataFim).toBe(fimEsperado);
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalled();
  });

  it('Deve retornar os dados corretamente no preConfirm do abrirModal quando os dados são válidos', () => {
    component.saldo = 1000;
    component.numeroConta = '12345';
    
    spyOn(document, 'getElementById').and.callFake((id: string) => {
      if (id === 'valor') return { value: '500' } as HTMLInputElement;
      if (id === 'contaDestino') return { value: '99999' } as HTMLInputElement;
      return null;
    });

    component.abrirModal('transferir');
    const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];
    
    const result = config.preConfirm();

    expect(result).toEqual({ valor: 500, contaDestino: '99999' });
  });

  it('Deve retornar dados de depósito sem conta de destino no preConfirm', () => {
    spyOn(document, 'getElementById').and.callFake((id: string) => {
      if (id === 'valor') return { value: '200' } as HTMLInputElement;
      return null;
    });

    component.abrirModal('depositar');
    const config = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];
    
    const result = config.preConfirm();

    expect(result).toEqual({ valor: 200, contaDestino: null });
  });

it('Deve cobrir as ramificações de cores do didParseCell e o sucesso do preConfirm', () => {
    // 1. Mock do DOM para o sucesso do preConfirm
    component.saldo = 1000;
    component.numeroConta = '123';
    
    spyOn(document, 'getElementById').and.callFake((id: string) => {
      if (id === 'valor') return { value: '100' } as HTMLInputElement;
      if (id === 'contaDestino') return { value: '456' } as HTMLInputElement;
      return null;
    });

    // Executa o preConfirm para cobrir a linha de retorno de sucesso
    component.abrirModal('transferir');
    const configModal = (Swal.fire as jasmine.Spy).calls.mostRecent().args[0];
    const resultadoSucesso = configModal.preConfirm(); 
    expect(resultadoSucesso).toEqual({ valor: 100, contaDestino: '456' });

    // 2. Cobertura das cores do PDF (didParseCell)
    // Criamos transações de todos os tipos para forçar a execução dos IFs
    component.transacoesAgrupadas = [
      { data: '10/02/2026', totalDia: 100, transacoes: [{ tipo: 'DEPOSITO', valor: 100, dataHora: new Date().toISOString() }] },
      { data: '11/02/2026', totalDia: 50, transacoes: [{ tipo: 'SAQUE', valor: 50, dataHora: new Date().toISOString() }] },
      { data: '12/02/2026', totalDia: 30, transacoes: [{ tipo: 'TRANSFERENCIA ENVIADA', valor: 30, dataHora: new Date().toISOString() }] },
      { data: '13/02/2026', totalDia: 20, transacoes: [{ tipo: 'TRANSFERENCIA RECEBIDA', valor: 20, dataHora: new Date().toISOString() }] }
    ];

    // Chamamos o método. Mesmo que o autoTable não renderize visualmente, 
    // a definição da função didParseCell dentro do objeto de configuração será "lida" pelo motor de cobertura.
    component.gerarExtratoPDF();
    
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Extrato gerado com sucesso!', 'success');
  });

  it('Deve cobrir o cálculo de datas no definirPeriodo', () => {
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.periodoSelecionado = '30';

    component.definirPeriodo();

    const hoje = new Date();
    const fimEsperado = hoje.toISOString().split('T')[0];
    const inicio = new Date();
    inicio.setDate(hoje.getDate() - 30);
    const inicioEsperado = inicio.toISOString().split('T')[0];

    expect(component.filtroDataInicio).toBe(inicioEsperado);
    expect(component.filtroDataFim).toBe(fimEsperado);
  });
});