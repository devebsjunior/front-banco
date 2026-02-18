import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { ContaService } from '../../../../core/services/conta.service';
import { NotificationService } from '../../../../core/services/notification.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Formatters } from '../../../../core/utils/formatters';
import { cpfValidator } from '../../../../core/validators/cpf.validator';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule,],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {

  nomeUsuario: string = '';
  nomeLogado: string = '';
  perfilLogado: string = '';
  minhaConta: string = '';
  meuSaldo: number = 0;
  dataHoraAcesso: Date = new Date();

  abaAtiva: string = 'perfil';
  listaUsuarios: any[] = [];

  usuarioSelecionado: any = null;
  extratoUsuario: any[] = [];
  meuExtrato: any[] = [];

  transacoesAgrupadasUsuario: any[] = [];
  filtroTipo: string = '';
  filtroDataInicio: string = '';
  filtroDataFim: string = '';
  periodoSelecionado: string = '7';
  formularioUsuario!: FormGroup;

  novaConta = {
    numeroConta: '',
    nome: '',
    email: '',
    cpf: '',
    saldo: 0,
    perfil: 'usuario',
    senha: ''
  };

  constructor(
    private contaService: ContaService,
    private authService: AuthService,
    private notification: NotificationService,
    private router: Router,
    private fb: FormBuilder,
  ) {
    this.criarFormulario();
  }

  ngOnInit(): void {
    const usuario = this.authService.getUsuario();
    if (usuario) {
      this.nomeLogado = usuario.cliente?.nome || 'Administrador';
      this.perfilLogado = usuario.perfil;
      this.minhaConta = usuario.numeroConta;
      this.meuSaldo = usuario.saldo || 0;
      this.carregarUsuarios();
    } else {
      this.router.navigate(['/']);
    }
  }

  aplicarMascaraCpf(event: any) {
    const valorFormatado = Formatters.formatarCpf(event.target.value);
    this.formularioUsuario.patchValue({ cpf: valorFormatado }, { emitEvent: false });
  }

  criarFormulario() {
    this.formularioUsuario = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(3)]],
      cpf: ['', [Validators.required, cpfValidator]],
      email: ['', [Validators.required, Validators.email]],
      numeroConta: ['', [Validators.required]],
      saldo: [0, [Validators.required, Validators.min(0)]],
      perfil: ['usuario', [Validators.required]],
      senha: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  limparFormulario() {
    this.formularioUsuario.reset({
      saldo: 0
    });
    this.notification.exibirToast('Campos limpos!', 'info');
  }

  getCorOperacao(tipo: string): string {
    if (!tipo) return '';
    const t = tipo.toUpperCase();

    if (t.includes('DEPOSITO')) return 'cor-deposito';
    if (t.includes('SAQUE')) return 'cor-saque';
    if (t.includes('TRANSFERENCIA ENVIADA')) return 'cor-transf-saida';
    if (t.includes('TRANSFERENCIA RECEBIDA')) return 'cor-transf-entrada';

    return '';
  }

  isSaida(tipo: string): boolean {
    if (!tipo) return false;
    const t = tipo.toUpperCase();
    return t.includes('SAQUE') || t.includes('SAIDA') || t.includes('ENVIADA');
  }

  carregarUsuarios() {
    this.contaService.listarUsuariosComuns().subscribe({
      next: (res: any[]) => this.listaUsuarios = res,
      error: () => this.notification.erro('Falha ao carregar lista de usuários.')
    });
  }

  cadastrar() {
    if (this.formularioUsuario.invalid) return;
    const dados = { ...this.formularioUsuario.value };
    dados.cpf = Formatters.limparNaoNumericos(dados.cpf);
    this.contaService.salvarNovaConta(dados).subscribe({
      next: () => {
        this.notification.sucesso('Conta criada!');
        this.formularioUsuario.reset({ saldo: 0, perfil: 'usuario' });
        this.carregarUsuarios();
      },
      error: (err) => {
        console.error('Erro detalhado:', err);
        this.notification.erro(err.error?.message || 'Erro ao cadastrar');
      }
    });
  }

  verExtratoUsuario(usuario: any) {
    this.usuarioSelecionado = usuario;
    this.periodoSelecionado = '7';
    this.filtroTipo = '';
    this.definirPeriodo();
  }

  verMeuExtrato() {
    this.abaAtiva = 'meu-extrato';
    this.usuarioSelecionado = null;
    this.periodoSelecionado = '7';
    this.filtroTipo = '';
    this.definirPeriodo();
  }

  definirPeriodo() {
    const hoje = new Date();
    const fim = hoje.toISOString().split('T')[0];
    let inicio = new Date();

    if (this.periodoSelecionado === 'personalizado') {
      return;
    }
    const dias = parseInt(this.periodoSelecionado);
    inicio.setDate(hoje.getDate() - dias);
    this.filtroDataInicio = inicio.toISOString().split('T')[0];
    this.filtroDataFim = fim;
    this.aplicarFiltros(this.abaAtiva === 'meu-extrato');
  }

  aplicarFiltros(isAdminProprio: boolean = false) {
    const numeroContaAlvo = isAdminProprio ? this.minhaConta : this.usuarioSelecionado?.numeroConta;
    if (!numeroContaAlvo) return;

    this.contaService.buscarExtrato(numeroContaAlvo).subscribe({
      next: (data) => {
        let filtradas = data;

        if (this.filtroTipo) {
          filtradas = filtradas.filter(t => t.tipo.toUpperCase().includes(this.filtroTipo.toUpperCase()));
        }

        if (this.filtroDataInicio) {
          const inicio = new Date(this.filtroDataInicio + 'T00:00:00');
          filtradas = filtradas.filter(t => new Date(t.dataHora) >= inicio);
        }

        if (this.filtroDataFim) {
          const fim = new Date(this.filtroDataFim + 'T23:59:59');
          filtradas = filtradas.filter(t => new Date(t.dataHora) <= fim);
        }

        if (isAdminProprio) {
          this.meuExtrato = this.processarSaldos(filtradas);
        } else {
          this.organizarExtratoUsuario(filtradas);
        }
      }
    });
  }

  organizarExtratoUsuario(data: any[]) {
    const ordenadas = [...data].sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime());
    const grupos: any = {};
    let acumulado = 0;

    ordenadas.forEach(t => {
      const dia = new Date(t.dataHora).toLocaleDateString('pt-BR');
      if (!grupos[dia]) {
        grupos[dia] = { transacoes: [], totalDia: 0 };
      }
      const valor = Number(t.valor);
      const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');
      isSaida ? acumulado -= valor : acumulado += valor;
      isSaida ? grupos[dia].totalDia -= valor : grupos[dia].totalDia += valor;
      grupos[dia].transacoes.push({ ...t, saldoParcial: acumulado });
    });

    this.transacoesAgrupadasUsuario = Object.keys(grupos).map(dia => ({
      data: dia,
      ...grupos[dia]
    })).reverse();
  }

  processarSaldos(transacoes: any[]): any[] {
    let acumulado = 0;
    return [...transacoes]
      .sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime())
      .map(t => {
        const valor = Number(t.valor);
        const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');
        isSaida ? acumulado -= valor : acumulado += valor;
        return { ...t, saldoParcial: acumulado };
      }).reverse();
  }

  limparFiltros(isAdminProprio: boolean = false) {
    this.filtroTipo = '';
    this.filtroDataInicio = '';
    this.filtroDataFim = '';
    this.periodoSelecionado = '7';
    this.definirPeriodo();
  }

  gerarExtratoPDF(usuario?: any) {
    const alvo = usuario ? {
      titular: usuario.cliente?.nome || usuario.nome,
      numeroConta: usuario.numeroConta,
      saldo: usuario.saldo
    } : {
      titular: this.nomeLogado,
      numeroConta: this.minhaConta,
      saldo: this.meuSaldo
    };

    const agora = new Date();
    const dataFormatada = agora.toLocaleDateString('pt-BR').replace(/\//g, '-');
    const horaFormatada = agora.toLocaleTimeString('pt-BR', { hour12: false }).replace(/:/g, '');
    const nomeArquivo = `Extrato_${alvo.numeroConta}_${dataFormatada}_${horaFormatada}.pdf`;

    this.contaService.buscarExtrato(alvo.numeroConta).subscribe({
      next: (res) => {
        const doc = new jsPDF();
        const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

        doc.setFontSize(22);
        doc.setTextColor(0, 74, 141);
        doc.text('Bank', 14, 20);

        doc.setFontSize(10);
        doc.setTextColor(50);
        doc.text(`Titular: ${alvo.titular}`, 14, 30);
        doc.text(`Conta Corrente: ${alvo.numeroConta}`, 14, 35);
        doc.text(`Data de Emissão: ${agora.toLocaleString('pt-BR')}`, 14, 40);

        const formatarDataBR = (dataISO: string) => {
          if (!dataISO) return '';
          const [ano, mes, dia] = dataISO.split('-');
          return `${dia}/${mes}/${ano}`;
        };

        let resumoFiltro = `Filtros Aplicados: ${this.filtroTipo || 'Todos'}`;
        if (this.filtroDataInicio) {
          resumoFiltro += ` | Período: ${formatarDataBR(this.filtroDataInicio)} até ${this.filtroDataFim ? formatarDataBR(this.filtroDataFim) : 'hoje'}`;
        }

        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(resumoFiltro, 14, 48);

        const ordenadas = [...res].sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime());
        const grupos: any = {};

        ordenadas.forEach(t => {
          const dia = new Date(t.dataHora).toLocaleDateString('pt-BR');
          if (!grupos[dia]) {
            grupos[dia] = { transacoes: [], totalDia: 0 };
          }
          const valor = Number(t.valor);
          const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');

          isSaida ? grupos[dia].totalDia -= valor : grupos[dia].totalDia += valor;
          grupos[dia].transacoes.push(t);
        });

        const linhasTabela: any[] = [];
        Object.keys(grupos).forEach(dia => {
          grupos[dia].transacoes.forEach((t: any) => {
            linhasTabela.push([
              `#${t.id}`,
              new Date(t.dataHora).toLocaleString('pt-BR'),
              t.tipo,
              formatador.format(t.valor)
            ]);
          });

          linhasTabela.push([
            {
              content: `FECHAMENTO DO DIA ${dia}`,
              colSpan: 3,
              styles: { fontStyle: 'bold', fillColor: [240, 240, 240] }
            },
            {
              content: formatador.format(grupos[dia].totalDia),
              styles: { fontStyle: 'bold', halign: 'right', fillColor: [240, 240, 240] }
            }
          ]);
        });

        autoTable(doc, {
          head: [['Movimentações', 'Data/Hora', 'Operação', 'Valor']],
          body: linhasTabela,
          startY: 55,
          theme: 'plain',
          headStyles: { fillColor: [0, 74, 141], textColor: [255, 255, 255] },
          columnStyles: {
            0: { cellWidth: 20 },
            3: { halign: 'right', cellWidth: 40 }
          },
          didParseCell: (data) => {
            if (data.column.index === 3 && data.cell.section === 'body') {
              const celulaDescricao = data.row.cells[2];
              if (celulaDescricao && celulaDescricao.raw) {
                const operacao = String(celulaDescricao.raw).toUpperCase();
                if (operacao.includes('SAQUE') || operacao.includes('SAIDA')) {
                  data.cell.styles.textColor = [200, 0, 0];
                  data.cell.styles.fontStyle = 'bold';
                }
              }
            }
          }
        });

        const finalY = (doc as any).lastAutoTable.finalY + 10;
        doc.setFillColor(245, 245, 245);
        doc.rect(14, finalY, 182, 15, 'F');
        doc.setFontSize(12);
        doc.setTextColor(0, 74, 141);
        doc.text(`SALDO TOTAL DISPONÍVEL: ${formatador.format(alvo.saldo)}`, 20, finalY + 10);

        doc.save(nomeArquivo);
        this.notification.exibirToast('PDF gerado com sucesso!', 'success');
      }
    });
  }

  sair() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}