import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { tap } from 'rxjs/operators';

export interface LoginResponse {
	token: string;
	numeroConta: string;
	perfil: string;
	nome: string;
	saldo: number;
	cliente?: { nome: string };
}

@Injectable({
	providedIn: 'root'
})
export class AuthService {

	private readonly API = environment.apiUrl;
	private http = inject(HttpClient);
	private usuarioLogado = signal<LoginResponse | null>(null);

	login(credenciais: any) {
		return this.http.post<LoginResponse>(`${this.API}/auth/login`, credenciais).pipe(
			tap((dados) => {
				this.setUsuario(dados);
			})
		);
	}

	setUsuario(dados: LoginResponse) {
		this.usuarioLogado.set(dados);
		localStorage.setItem('token', dados.token);
		localStorage.setItem('conta', dados.numeroConta);  
		localStorage.setItem('nome', dados.nome);
		localStorage.setItem('perfil', dados.perfil);
	}

	getUsuario(): LoginResponse | null {
		if (this.usuarioLogado()) {
			return this.usuarioLogado();
		}

		const token = localStorage.getItem('token');
		const conta = localStorage.getItem('conta');  
		const nome = localStorage.getItem('nome');
		const perfil = localStorage.getItem('perfil');

		if (token && conta && conta !== 'undefined') {
			const usuarioPersistido: LoginResponse = {
				token: token,
				numeroConta: conta,
				nome: nome || 'Usuário',
				perfil: perfil || 'usuario',
				saldo: 0
			};
			this.usuarioLogado.set(usuarioPersistido);
			return usuarioPersistido;
		}
		return null;
	}

	getNumeroConta(): string | null {
		return localStorage.getItem('conta');
	}

	getToken(): string | null {
		return localStorage.getItem('token');
	}

	logout() {
		this.usuarioLogado.set(null);
		localStorage.removeItem('token');
		localStorage.removeItem('conta');
		window.location.href = '/login';
	}
}