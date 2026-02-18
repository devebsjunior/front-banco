import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';
import Swal from 'sweetalert2';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [NotificationService]
    });
    service = TestBed.inject(NotificationService);
  });

  it('Deve ser criado', () => {
    expect(service).toBeTruthy();
  });

  it('Deve chamar Swal.fire com configurações de sucesso', () => {
    const swalSpy = spyOn(Swal, 'fire').and.callFake(() => Promise.resolve({} as any));
    const mensagem = 'Operação realizada!';
    service.sucesso(mensagem);
    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      icon: 'success',
      title: 'Sucesso',
      text: mensagem,
      confirmButtonColor: '#004a8d'
    }));
  });

  it('Deve chamar Swal.fire com configurações de erro', () => {
    const swalSpy = spyOn(Swal, 'fire').and.callFake(() => Promise.resolve({} as any));
    const mensagem = 'Erro no servidor';
    service.erro(mensagem);
    expect(swalSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      icon: 'error',
      title: 'Erro',
      text: mensagem,
      confirmButtonColor: '#dc3545'
    }));
  });

  it('Deve configurar e disparar um Toast corretamente', () => {
    const fakeToast = {
      fire: jasmine.createSpy('fire')
    };
    const mixinSpy = spyOn(Swal, 'mixin').and.returnValue(fakeToast as any);
    service.exibirToast('Alerta Toast', 'info', 5000);
    expect(mixinSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      toast: true,
      position: 'top-end',
      timer: 5000
    }));
    expect(fakeToast.fire).toHaveBeenCalledWith({
      icon: 'info',
      title: 'Alerta Toast'
    });
  });

  it('Deve usar valores padrão para o Toast quando não informados', () => {
    const fakeToast = { fire: jasmine.createSpy('fire') };
    spyOn(Swal, 'mixin').and.returnValue(fakeToast as any);
    service.exibirToast('Toast Padrão');
    expect(fakeToast.fire).toHaveBeenCalledWith({
      icon: 'success',
      title: 'Toast Padrão'
    });
  });
});