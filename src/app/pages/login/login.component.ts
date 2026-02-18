import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  loginData = { login: '', senha: '' };

  constructor(
    private router: Router,
    private authService: AuthService,
    private notification: NotificationService
  ) { }

  realizarLogin() {
    const dadosLimpos = {
      login: this.loginData.login.trim(),
      senha: this.loginData.senha.trim() 
    };

    this.authService.login(this.loginData).subscribe({
      next: (res: any) => {
        const nomeUsuario = res.nome || 'Usuário';
        this.authService.setUsuario(res);
        this.notification.exibirToast(`Bem-vindo, ${nomeUsuario}!`, 'success', 3000);
        if (res.perfil && res.perfil.toLowerCase() === 'admin') {
          this.router.navigate(['/admin-dashboard']);
        } else {
          this.router.navigate(['/user-dashboard']);
        }
      },
      error: (err) => {
        const mensagem = err.error || 'Falha na autenticação! Verifique os dados.';
        this.notification.erro(mensagem);
      }
    });
  }

}