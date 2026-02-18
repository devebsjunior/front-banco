import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {

  sucesso(mensagem: string) {
    Swal.fire({
      icon: 'success',
      title: 'Sucesso',
      text: mensagem,
      confirmButtonColor: '#004a8d'
    });
  }

  erro(mensagem: string) {
    Swal.fire({
      icon: 'error',
      title: 'Erro',
      text: mensagem,
      confirmButtonColor: '#dc3545'
    });
  }

  exibirToast(mensagem: string, icone: 'success' | 'error' | 'info' = 'success', duracao: number = 3000) {
    const toast = Swal.mixin({
      toast: true,
      position: 'top-end', 
      showConfirmButton: false,
      timer: duracao,
      timerProgressBar: true
    });
    toast.fire({ icon: icone, title: mensagem });
  }


}