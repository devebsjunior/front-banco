import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
	providedIn: 'root'
})
export class ContaService {
	private readonly API = environment.apiUrl;

	constructor(private http: HttpClient) { }

	buscarPorNumero(numero: string): Observable<any> {
		return this.http.get(`${this.API}/usuarios/contas/${numero}`);
	}

	buscarExtrato(numero: string): Observable<any[]> {
		return this.http.get<any[]>(`${this.API}/usuarios/contas/${numero}/extrato`);
	}

	salvarNovaConta(dados: any): Observable<any> {
		console.log('Enviando dados para o Back:', dados);
		return this.http.post(`${this.API}/admin/contas`, dados).pipe(
			tap(res => console.log('Resposta do Back com sucesso:', res)),
			catchError(err => {
				console.error('ERRO DETALHADO NO FRONT:', err);
				throw err;
			})
		);
	}

	listarUsuariosComuns(): Observable<any[]> {
		return this.http.get<any[]>(`${this.API}/usuarios/contas/admin/usuarios`);
	}

	processarExtratoComSaldos(transacoes: any[]): any[] {
		let saldoAcumulado = 0;
		return [...transacoes]
			.sort((a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime())
			.map(t => {
				const valor = Number(t.valor);
				const isSaida = t.tipo.includes('SAQUE') || t.tipo.includes('SAIDA') || t.tipo.includes('TRANSFERENCIA SAIDA');

				if (isSaida) {
					saldoAcumulado -= valor;
				} else {
					saldoAcumulado += valor;
				}

				return { ...t, saldoParcial: saldoAcumulado };
			})
			.reverse();
	}

	sacar(numero: string, valor: number): Observable<any> {
		return this.http.post(`${this.API}/usuarios/contas/${numero}/saque`, { valor });
	}

	depositar(numero: string, valor: number): Observable<any> {
		return this.http.post(`${this.API}/usuarios/contas/${numero}/deposito`, { valor });
	}

	transferir(origem: string, destino: string, valor: number): Observable<any> {
		const corpo = {
			origem: origem,
			destino: destino,
			valor: valor
		};
		return this.http.post(`${this.API}/usuarios/contas/transferir`, corpo);
	}
}