import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { ContaService } from '../../../../core/services/conta.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NotificationService } from '../../../../core/services/notification.service';
import Swal from 'sweetalert2';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule,],
  templateUrl: './user-dashboard.component.html',
  styleUrls: ['./user-dashboard.component.css']
})
export class UserDashboardComponent implements OnInit {

  nomeUsuario: string = '';
  saldo: number = 0;
  numeroConta: string = '';
  transacoes: any[] = [];
  dataHoraAcesso: Date = new Date();
  resumoDia = { entradas: 0, saidas: 0 };
  transacoesAgrupadas: any[] = [];
  filtroTipo: string = '';
  filtroDataInicio: string = '';
  filtroDataFim: string = '';
  periodoSelecionado: string = '7';

  constructor(
    private contaService: ContaService,
    private authService: AuthService,
    private router: Router,
    private notification: NotificationService
  ) { }

ngOnInit(): void {
    const usuario = this.authService.getUsuario(); 

    if (usuario && usuario.numeroConta && usuario.numeroConta !== 'undefined') {
        this.nomeUsuario = usuario.nome;
        this.numeroConta = usuario.numeroConta;
        this.atualizarDashboard();
    } else {
    }
}

  processarSaldos(dados: any[]): any[] {
    let acumulado = 0;
    return [...dados]
      .sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime())
      .map(t => {
        const valor = Number(t.valor);
        const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');
        isSaida ? acumulado -= valor : acumulado += valor;
        return { ...t, saldoParcial: acumulado };
      }).reverse();
  }

  atualizarDashboard() {
    this.contaService.buscarPorNumero(this.numeroConta).subscribe({
      next: (conta) => {
        this.nomeUsuario = conta.cliente?.nome || 'Usuário';
        this.saldo = conta.saldo;
      }
    });

    this.contaService.buscarExtrato(this.numeroConta).subscribe({
      next: (data) => {
        this.organizarPlanilha(data);
      }
    });
  }

  abrirModal(tipo: string) {
    const acoes: { [key: string]: { titulo: string, btn: string, cor: string, icone: any } } = {
      sacar: { titulo: 'Sacar Valor', btn: 'Confirmar Saque', cor: '#dc3545', icone: 'warning' },
      depositar: { titulo: 'Depositar Valor', btn: 'Efetuar Depósito', cor: '#28a745', icone: 'question' },
      transferir: { titulo: 'Transferir Valor', btn: 'Realizar Transferência', cor: '#004a8d', icone: 'info' }
    };

    const config = acoes[tipo];

    Swal.fire({
      title: config.titulo,
      html: tipo === 'transferir'
        ? `<input id="contaDestino" class="swal2-input" placeholder="Conta Destino">
         <input id="valor" type="number" class="swal2-input" placeholder="R$ 0,00">`
        : `<input id="valor" type="number" class="swal2-input" placeholder="R$ 0,00">`,

      showCancelButton: true,
      confirmButtonText: 'Próximo',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: config.cor,
      cancelButtonColor: '#aaa',

      preConfirm: () => {
        const valor = (document.getElementById('valor') as HTMLInputElement).value;
        const valorNum = Number(valor);
        const destino = tipo === 'transferir' ? (document.getElementById('contaDestino') as HTMLInputElement).value : null;

        if (!valor || valorNum <= 0) {
          Swal.showValidationMessage('Insira um valor válido');
          return false;
        }
        if (tipo === 'transferir' && destino === this.numeroConta) {
          Swal.showValidationMessage('Você não pode transferir para sua própria conta');
          return false;
        }
        if ((tipo === 'sacar' || tipo === 'transferir') && valorNum > this.saldo) {
          Swal.showValidationMessage('Saldo insuficiente');
          return false;
        }
        return { valor: valorNum, contaDestino: destino };
      }
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          title: 'Confirma a operação?',
          text: `Valor: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(result.value.valor)}`,
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'Sim, confirmar',
          cancelButtonText: 'Revisar'
        }).then((confirmado) => {
          if (confirmado.isConfirmed) {
            this.executarOperacao(tipo, result.value);
          }
        });
      }
    });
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

  private executarOperacao(tipo: string, dados: any) {
    const valorNum = Number(dados.valor);
    const contaDestino = dados.contaDestino ? String(dados.contaDestino).trim() : '';
    const observaveis: { [key: string]: any } = {
      sacar: this.contaService.sacar(this.numeroConta, valorNum),
      depositar: this.contaService.depositar(this.numeroConta, valorNum),
      transferir: this.contaService.transferir(this.numeroConta, contaDestino, valorNum)
    };
    observaveis[tipo].subscribe({
      next: () => {
        this.notification.exibirToast('Operação realizada com sucesso!', 'success');
        this.atualizarDashboard();
      },
      error: (err: any) => {
        if (err.status === 200 || err.ok) {
          this.notification.exibirToast('Sucesso!', 'success');
          this.atualizarDashboard();
        } else {
          const msg = err.error?.message || err.error || 'Erro ao processar. Verifique os dados.';
          this.notification.erro(msg);
          this.atualizarDashboard();
        }
      }
    });
  }

  gerarExtratoPDF() {
    const agora = new Date();
    const dataFormatada = agora.toLocaleDateString('pt-BR').replace(/\//g, '-');
    const horaFormatada = agora.toLocaleTimeString('pt-BR', { hour12: false }).replace(/:/g, '');
    const nomeArquivo = `Extrato_${this.numeroConta}_${dataFormatada}_${horaFormatada}.pdf`;
    const doc = new jsPDF();
    const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

    doc.setFontSize(22);
    doc.setTextColor(0, 74, 141);
    doc.text('Bank', 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(50);
    doc.text(`Titular: ${this.nomeUsuario}`, 14, 30);
    doc.text(`Conta Corrente: ${this.numeroConta}`, 14, 35);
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

    const linhasTabela: any[] = [];
    [...this.transacoesAgrupadas].reverse().forEach(grupo => {
      grupo.transacoes.forEach((t: any) => {
        linhasTabela.push([
          t.id,
          new Date(t.dataHora).toLocaleString('pt-BR'),
          t.tipo,
          formatador.format(t.valor)
        ]);
      });

      linhasTabela.push([
        {
          content: `FECHAMENTO DO DIA ${grupo.data}`,
          colSpan: 3,
          styles: { fontStyle: 'bold', fillColor: [240, 240, 240] }
        },
        {
          content: formatador.format(grupo.totalDia),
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
        0: { cellWidth: 15 },
        3: { halign: 'right' }
      },
      didParseCell: (data) => {
        if (data.column.index === 3 && data.cell.section === 'body') {
          const operacaoCell = data.row.cells[2];
          if (operacaoCell && operacaoCell.raw) {
            const op = String(operacaoCell.raw).toUpperCase();
            if (op.includes('DEPOSITO')) {
              data.cell.styles.textColor = [4, 91, 184];
            } else if (op.includes('SAQUE')) {
              data.cell.styles.textColor = [220, 53, 69];
            } else if (op.includes('TRANSFERENCIA ENVIADA')) {
              data.cell.styles.textColor = [253, 126, 20];
            } else if (op.includes('TRANSFERENCIA RECEBIDA')) {
              data.cell.styles.textColor = [40, 167, 69];
            }
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFillColor(245, 245, 245);
    doc.rect(14, finalY, 182, 15, 'F');
    doc.setFontSize(12);
    doc.setTextColor(0, 74, 141);
    doc.text(`SALDO TOTAL DISPONÍVEL: ${formatador.format(this.saldo)}`, 20, finalY + 10);

    doc.save(nomeArquivo);
    this.notification.exibirToast('Extrato gerado com sucesso!', 'success');
  }

  calcularResumoDia() {
    const hoje = new Date().toLocaleDateString('pt-BR');
    let ent = 0;
    let sai = 0;

    this.transacoes.forEach(t => {
      const dataT = new Date(t.dataHora).toLocaleDateString('pt-BR');
      if (dataT === hoje) {
        const valor = Number(t.valor);
        const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');
        isSaida ? sai += valor : ent += valor;
      }
    });
    this.resumoDia = { entradas: ent, saidas: sai };
  }

  isSaida(tipo: string): boolean {
    if (!tipo) return false;
    const t = tipo.toUpperCase();
    return t.includes('SAQUE') || t.includes('SAIDA') || t.includes('ENVIADA');
  }

  organizarPlanilha(data: any[]) {
    const ordenadas = [...data].sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime());
    const grupos: any = {};

    ordenadas.forEach(t => {
      const dia = new Date(t.dataHora).toLocaleDateString('pt-BR');
      if (!grupos[dia]) {
        grupos[dia] = { transacoes: [], totalDia: 0 };
      }
      const valor = Number(t.valor);
      const isSaida = t.tipo.toUpperCase().includes('SAQUE') ||
        t.tipo.toUpperCase().includes('SAIDA') ||
        t.tipo.toUpperCase().includes('ENVIADA');
      isSaida ? grupos[dia].totalDia -= valor : grupos[dia].totalDia += valor;
      grupos[dia].transacoes.push(t);
    });

    this.transacoesAgrupadas = Object.keys(grupos).map(dia => ({
      data: dia,
      ...grupos[dia]
    })).reverse();
  }

  aplicarFiltros() {
    this.contaService.buscarExtrato(this.numeroConta).subscribe({
      next: (data) => {
        let filtradas = data;
        if (this.filtroTipo) {
          filtradas = filtradas.filter(t =>
            t.tipo.toUpperCase().includes(this.filtroTipo.toUpperCase())
          );
        }
        if (this.filtroDataInicio) {
          const inicio = new Date(this.filtroDataInicio + 'T00:00:00');
          filtradas = filtradas.filter(t => new Date(t.dataHora) >= inicio);
        }
        if (this.filtroDataFim) {
          const fim = new Date(this.filtroDataFim + 'T23:59:59');
          filtradas = filtradas.filter(t => new Date(t.dataHora) <= fim);
        }
        this.organizarPlanilha(filtradas);
        this.notification.exibirToast('Extrato filtrado!', 'info');
      }
    });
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
    this.aplicarFiltros();
  }

  limparFiltros() {
    this.filtroTipo = '';
    this.filtroDataInicio = '';
    this.filtroDataFim = '';
    this.periodoSelecionado = '7';
    this.atualizarDashboard();
  }
  sair() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}