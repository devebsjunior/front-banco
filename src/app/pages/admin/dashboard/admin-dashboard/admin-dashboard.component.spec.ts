import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ContaService } from '../../../../core/services/conta.service';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';

describe('AdminDashboardComponent', () => {
  let component: AdminDashboardComponent;
  let fixture: ComponentFixture<AdminDashboardComponent>;
  let contaServiceSpy: jasmine.SpyObj<ContaService>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let notificationSpy: jasmine.SpyObj<NotificationService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    contaServiceSpy = jasmine.createSpyObj('ContaService', ['listarUsuariosComuns', 'salvarNovaConta', 'buscarExtrato']);
    authServiceSpy = jasmine.createSpyObj('AuthService', ['getUsuario', 'logout']);
    notificationSpy = jasmine.createSpyObj('NotificationService', ['sucesso', 'erro', 'exibirToast']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent, ReactiveFormsModule],
      providers: [
        { provide: ContaService, useValue: contaServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminDashboardComponent);
    component = fixture.componentInstance;
  });

  it('Deve criar o componente', () => {
    expect(component).toBeTruthy();
  });

  it('Deve inicializar o formulário com valores padrão', () => {
    expect(component.formularioUsuario).toBeDefined();
    expect(component.formularioUsuario.get('perfil')?.value).toBe('usuario');
  });

  it('Deve carregar dados do usuário logado no ngOnInit', () => {
    const mockUser = { cliente: { nome: 'Edson' }, perfil: 'ADMIN', numeroConta: '123', saldo: 1000 };
    authServiceSpy.getUsuario.and.returnValue(mockUser);
    contaServiceSpy.listarUsuariosComuns.and.returnValue(of([]));
    component.ngOnInit();
    expect(component.nomeLogado).toBe('Edson');
    expect(component.meuSaldo).toBe(1000);
  });

  it('Deve identificar corretamente se uma operação é de SAÍDA', () => {
    expect(component.isSaida('SAQUE')).toBeTrue();
    expect(component.isSaida('TRANSFERENCIA ENVIADA')).toBeTrue();
    expect(component.isSaida('DEPOSITO')).toBeFalse();
  });

  it('Deve processar saldos parciais corretamente no extrato', () => {
    const transacoesMock = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2026-02-01' },
      { valor: 30, tipo: 'SAQUE', dataHora: '2026-02-02' }
    ];
    const resultado = component.processarSaldos(transacoesMock);
    expect(resultado[0].saldoParcial).toBe(70);
    expect(resultado[1].saldoParcial).toBe(100);
  });


  it('Deve cadastrar nova conta com sucesso e resetar formulário', () => {
    contaServiceSpy.salvarNovaConta.and.returnValue(of({}));
    contaServiceSpy.listarUsuariosComuns.and.returnValue(of([]));
    component.formularioUsuario.patchValue({
      nome: 'Edson Medeiros',
      cpf: '12345678901',
      email: 'Edson@teste.com',
      numeroConta: '9999',
      saldo: 100,
      perfil: 'usuario',
      senha: 'password123'
    });
    Object.keys(component.formularioUsuario.controls).forEach(key => {
      component.formularioUsuario.get(key)?.setErrors(null);
    });
    component.formularioUsuario.updateValueAndValidity();
    component.cadastrar();
    expect(contaServiceSpy.salvarNovaConta).toHaveBeenCalled();
    expect(notificationSpy.sucesso).toHaveBeenCalledWith('Conta criada!');
    expect(component.formularioUsuario.get('nome')?.value).toBeNull();
    expect(component.formularioUsuario.get('saldo')?.value).toBe(0);
  });

  it('Deve navegar para login ao sair', () => {
    component.sair();
    expect(authServiceSpy.logout).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve redirecionar para a home se não houver usuário logado no ngOnInit', () => {
    authServiceSpy.getUsuario.and.returnValue(null);
    component.ngOnInit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve aplicar a máscara de CPF corretamente ao digitar', () => {
    const eventoMock = { target: { value: '12345678901' } };
    component.aplicarMascaraCpf(eventoMock);
    expect(component.formularioUsuario.get('cpf')?.value).toBe('123.456.789-01');
  });

  it('Edson e exibir toast ao chamar limparFormulario', () => {
    component.formularioUsuario.patchValue({ nome: 'Teste Limpeza' });
    component.limparFormulario();
    expect(component.formularioUsuario.get('nome')?.value).toBeNull();
    expect(component.formularioUsuario.get('saldo')?.value).toBe(0);
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('Campos limpos!', 'info');
  });

  it('Deve navegar para a home se o usuário for nulo no ngOnInit', () => {
    authServiceSpy.getUsuario.and.returnValue(null);
    component.ngOnInit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve aplicar máscara de CPF no formulário', () => {
    const evento = { target: { value: '12345678901' } };
    component.aplicarMascaraCpf(evento);
    expect(component.formularioUsuario.get('cpf')?.value).toBe('123.456.789-01');
  });

  it('Deve retornar as cores corretas para cada tipo de operação', () => {
    expect(component.getCorOperacao('')).toBe('');
    expect(component.getCorOperacao('DEPOSITO')).toBe('cor-deposito');
    expect(component.getCorOperacao('SAQUE')).toBe('cor-saque');
    expect(component.getCorOperacao('TRANSFERENCIA ENVIADA')).toBe('cor-transf-saida');
    expect(component.getCorOperacao('TRANSFERENCIA RECEBIDA')).toBe('cor-transf-entrada');
  });

  it('Deve validar corretamente se é uma operação de saída', () => {
    expect(component.isSaida('')).toBeFalse();
    expect(component.isSaida('SAQUE')).toBeTrue();
    expect(component.isSaida('SAIDA')).toBeTrue();
    expect(component.isSaida('ENVIADA')).toBeTrue();
    expect(component.isSaida('DEPOSITO')).toBeFalse();
  });

  it('Deve exibir erro se falhar ao carregar usuários', () => {
    contaServiceSpy.listarUsuariosComuns.and.returnValue(throwError(() => new Error()));
    component.carregarUsuarios();
    expect(notificationSpy.erro).toHaveBeenCalledWith('Falha ao carregar lista de usuários.');
  });

  it('Deve exibir mensagem de erro do backend no cadastro', () => {
    const erroMock = { error: { message: 'CPF já cadastrado' } };
    contaServiceSpy.salvarNovaConta.and.returnValue(throwError(() => erroMock));
    component.formularioUsuario.patchValue({ nome: 'Teste', cpf: '123', email: 'a@a.com', numeroConta: '1', saldo: 0, perfil: 'usuario', senha: '123' });
    Object.keys(component.formularioUsuario.controls).forEach(k => component.formularioUsuario.get(k)?.setErrors(null));
    component.cadastrar();
    expect(notificationSpy.erro).toHaveBeenCalledWith('CPF já cadastrado');
  });

  it('Edson', () => {
    authServiceSpy.getUsuario.and.returnValue(null);
    component.ngOnInit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });

  it('Deve formatar o CPF e atualizar o formulário em aplicarMascaraCpf', () => {
    const evento = { target: { value: '12345678901' } };
    component.aplicarMascaraCpf(evento);
    expect(component.formularioUsuario.get('cpf')?.value).toBe('123.456.789-01');
  });

  it('Deve retornar as cores corretas para getCorOperacao', () => {
    expect(component.getCorOperacao('')).toBe('');
    expect(component.getCorOperacao('DEPOSITO')).toBe('cor-deposito');
    expect(component.getCorOperacao('SAQUE')).toBe('cor-saque');
    expect(component.getCorOperacao('TRANSFERENCIA ENVIADA')).toBe('cor-transf-saida');
    expect(component.getCorOperacao('TRANSFERENCIA RECEBIDA')).toBe('cor-transf-entrada');
  });

  it('Deve identificar corretamente operações de saída em isSaida', () => {
    expect(component.isSaida('')).toBeFalse();
    expect(component.isSaida('SAQUE')).toBeTrue();
    expect(component.isSaida('SAIDA')).toBeTrue();
    expect(component.isSaida('ENVIADA')).toBeTrue();
    expect(component.isSaida('DEPOSITO')).toBeFalse();
  });

  it('Deve exibir erro ao falhar carregamento de usuários', () => {
    contaServiceSpy.listarUsuariosComuns.and.returnValue(throwError(() => new Error('Erro')));
    component.carregarUsuarios();
    expect(notificationSpy.erro).toHaveBeenCalledWith('Falha ao carregar lista de usuários.');
  });

  it('Deve configurar filtros ao ver extrato de usuário', () => {
    const mockUsuario = { numeroConta: '123' };
    spyOn(component, 'definirPeriodo');
    component.verExtratoUsuario(mockUsuario);
    expect(component.usuarioSelecionado).toEqual(mockUsuario);
    expect(component.definirPeriodo).toHaveBeenCalled();
  });

  it('Deve retornar precocemente em definirPeriodo se for personalizado (Imagem 11)', () => {
    component.periodoSelecionado = 'personalizado';
    const result = component.definirPeriodo();
    expect(result).toBeUndefined();
  });

  it('Deve configurar filtros e carregar extrato ao chamar verMeuExtrato', () => {
    const mockExtrato = [{ id: 1, tipo: 'DEPOSITO', valor: 100, dataHora: new Date() }];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.minhaConta = '1001';
    component.verMeuExtrato();

    expect(component.abaAtiva).toBe('meu-extrato');
    expect(component.usuarioSelecionado).toBeNull();
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalledWith('1001');
  });

  it('Deve configurar filtros ao ver extrato de um usuário comum', () => {
    const mockUser = { numeroConta: '456' };
    spyOn(component, 'definirPeriodo');
    component.verExtratoUsuario(mockUser);
    expect(component.usuarioSelecionado).toEqual(mockUser);
    expect(component.definirPeriodo).toHaveBeenCalled();
  });

  it('Deve configurar a aba "meu-extrato" corretamente ao chamar verMeuExtrato', () => {
    spyOn(component, 'definirPeriodo');
    component.verMeuExtrato();
    expect(component.abaAtiva).toBe('meu-extrato');
    expect(component.usuarioSelecionado).toBeNull();
    expect(component.definirPeriodo).toHaveBeenCalled();
  });

  it('Deve filtrar transações por tipo e data no aplicarFiltros', () => {
    const mockExtrato = [
      { tipo: 'DEPOSITO', valor: 100, dataHora: '2026-02-10T10:00:00' },
      { tipo: 'SAQUE', valor: 50, dataHora: '2026-02-11T10:00:00' }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.minhaConta = '123';
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-11';
    component.filtroDataFim = '2026-02-12';
    component.aplicarFiltros(true);
    expect(component.meuExtrato.length).toBe(1);
    expect(component.meuExtrato[0].tipo).toBe('SAQUE');
  });

  it('Deve chamar organizarExtratoUsuario quando não for admin próprio no aplicarFiltros', () => {
    const mockExtrato = [{ tipo: 'DEPOSITO', valor: 10, dataHora: new Date() }];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.usuarioSelecionado = { numeroConta: '456' };
    spyOn(component, 'organizarExtratoUsuario');
    component.aplicarFiltros(false);
    expect(component.organizarExtratoUsuario).toHaveBeenCalledWith(mockExtrato);
  });

  it('Deve filtrar transações por tipo, data início e data fim no aplicarFiltros', () => {
    const mockExtrato = [
      { tipo: 'DEPOSITO', valor: 100, dataHora: '2026-01-01T10:00:00' },
      { tipo: 'SAQUE', valor: 50, dataHora: '2026-02-11T10:00:00' }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));

    component.minhaConta = '123';
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-01';
    component.filtroDataFim = '2026-02-28';
    component.aplicarFiltros(true);
    expect(component.meuExtrato.length).toBe(1);
    expect(component.meuExtrato[0].tipo).toBe('SAQUE');
    component.usuarioSelecionado = { numeroConta: '456' };
    spyOn(component, 'organizarExtratoUsuario');
    component.aplicarFiltros(false);
    expect(component.organizarExtratoUsuario).toHaveBeenCalled();
  });

  it('Deve retornar a cor correta para cada tipo em getCorOperacao', () => {
    expect(component.getCorOperacao('')).toBe('');
    expect(component.getCorOperacao('DEPOSITO')).toBe('cor-deposito');
    expect(component.getCorOperacao('SAQUE')).toBe('cor-saque');
    expect(component.getCorOperacao('TRANSFERENCIA ENVIADA')).toBe('cor-transf-saida');
    expect(component.getCorOperacao('TRANSFERENCIA RECEBIDA')).toBe('cor-transf-entrada');
  });

  it('Deve validar corretamente operações de saída em isSaida', () => {
    expect(component.isSaida('')).toBeFalse();
    expect(component.isSaida('SAQUE')).toBeTrue();
    expect(component.isSaida('SAIDA')).toBeTrue();
    expect(component.isSaida('ENVIADA')).toBeTrue();
  });

  it('Deve agrupar transações por data corretamente em organizarExtratoUsuario', () => {
    const dadosMock = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2026-02-10T10:00:00' },
      { valor: 50, tipo: 'SAQUE', dataHora: '2026-02-11T10:00:00' }
    ];

    component.organizarExtratoUsuario(dadosMock);
    expect(component.transacoesAgrupadasUsuario.length).toBe(2);
    expect(component.transacoesAgrupadasUsuario[0].totalDia).toBe(-50);
    expect(component.transacoesAgrupadasUsuario[1].totalDia).toBe(100);
  });

  it('Deve retornar undefined se o período for personalizado em definirPeriodo', () => {
    component.periodoSelecionado = 'personalizado';
    const resultado = component.definirPeriodo();
    expect(resultado).toBeUndefined();
  });

  it('Deve exibir notificação de erro ao falhar carregarUsuarios', () => {
    contaServiceSpy.listarUsuariosComuns.and.returnValue(throwError(() => new Error('erro')));
    component.carregarUsuarios();
    expect(notificationSpy.erro).toHaveBeenCalledWith('Falha ao carregar lista de usuários.');
  });

  it('Deve filtrar transações por tipo, data início e fim no aplicarFiltros', () => {
    const mockExtrato = [
      { tipo: 'DEPOSITO', valor: 100, dataHora: '2026-02-01T10:00:00' },
      { tipo: 'SAQUE', valor: 50, dataHora: '2026-02-11T10:00:00' }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.minhaConta = '123';
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-10';
    component.filtroDataFim = '2026-02-12';
    component.aplicarFiltros(true);
    expect(component.meuExtrato.length).toBe(1);
    expect(component.meuExtrato[0].tipo).toBe('SAQUE');
    component.usuarioSelecionado = { numeroConta: '456' };
    component.aplicarFiltros(false);
    expect(component.transacoesAgrupadasUsuario.length).toBeGreaterThan(0);
  });

  it('Deve agrupar transações por data corretamente em organizarExtratoUsuario', () => {
    const dadosMock = [
      { valor: 100, tipo: 'DEPOSITO', dataHora: '2026-02-10T10:00:00' },
      { valor: 50, tipo: 'SAQUE', dataHora: '2026-02-11T10:00:00' }
    ];

    component.organizarExtratoUsuario(dadosMock);
    expect(component.transacoesAgrupadasUsuario.length).toBe(2);
    expect(component.transacoesAgrupadasUsuario[0].totalDia).toBe(-50);
  });

  it('Deve resetar todos os filtros ao chamar limparFiltros', () => {
    component.filtroTipo = 'SAQUE';
    component.filtroDataInicio = '2026-02-01';
    spyOn(component, 'definirPeriodo');

    component.limparFiltros();

    expect(component.filtroTipo).toBe('');
    expect(component.filtroDataInicio).toBe('');
    expect(component.periodoSelecionado).toBe('7');
    expect(component.definirPeriodo).toHaveBeenCalled();
  });

  it('Deve retornar strings vazias ou falso se o tipo for nulo nos métodos de estilo', () => {
    expect(component.getCorOperacao('')).toBe('');
    expect(component.isSaida('')).toBeFalse();
  });

  it('Deve configurar corretamente as variáveis ao chamar verMeuExtrato', () => {
    spyOn(component, 'definirPeriodo');
    component.verMeuExtrato();

    expect(component.abaAtiva).toBe('meu-extrato');
    expect(component.usuarioSelecionado).toBeNull();
    expect(component.periodoSelecionado).toBe('7');
    expect(component.definirPeriodo).toHaveBeenCalled();
  });

  it('Deve retornar precocemente em definirPeriodo se o período for personalizado', () => {
    component.periodoSelecionado = 'personalizado';
    const resultado = component.definirPeriodo();
    expect(resultado).toBeUndefined();
  });

  it('Deve gerar PDF do extrato com sucesso cobrindo todas as lógicas de formatação', () => {
    const mockExtrato = [
      { id: 1, valor: 100, tipo: 'DEPOSITO', dataHora: '2026-02-11T10:00:00' },
      { id: 2, valor: 50, tipo: 'SAQUE', dataHora: '2026-02-11T11:00:00' }
    ];
    contaServiceSpy.buscarExtrato.and.returnValue(of(mockExtrato));
    component.filtroTipo = 'Todos';
    component.filtroDataInicio = '2026-02-01';
    component.filtroDataFim = '2026-02-28';
    component.nomeLogado = 'Edson';
    component.minhaConta = '1234';
    component.meuSaldo = 50;
    component.gerarExtratoPDF();
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalledWith('1234');
    expect(notificationSpy.exibirToast).toHaveBeenCalledWith('PDF gerado com sucesso!', 'success');
  });

  it('Deve gerar PDF para um usuário específico passado como parâmetro', () => {
    const mockUsuario = {
      cliente: { nome: 'Edson' },
      numeroConta: '9999',
      saldo: 1000
    };
    contaServiceSpy.buscarExtrato.and.returnValue(of([]));
    component.gerarExtratoPDF(mockUsuario);
    expect(contaServiceSpy.buscarExtrato).toHaveBeenCalledWith('9999');
  });

});