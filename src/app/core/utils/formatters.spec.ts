import { Formatters } from './formatters';

describe('Formatters', () => {

  describe('limparNaoNumericos', () => {
    it('Deve remover letras e símbolos deixando apenas números', () => {
      const resultado = Formatters.limparNaoNumericos('123.abc-456_7');
      expect(resultado).toBe('1234567');
    });

    it('Deve retornar string vazia se o valor for nulo ou vazio', () => {
      expect(Formatters.limparNaoNumericos('')).toBe('');
      expect(Formatters.limparNaoNumericos(null as any)).toBe('');
    });
  });

  describe('formatarCpf', () => {
    it('Deve aplicar a máscara de CPF corretamente', () => {
      const resultado = Formatters.formatarCpf('12345678901');
      expect(resultado).toBe('123.456.789-01');
    });

    it('Deve limitar o CPF a 11 caracteres mesmo que venha maior', () => {
      const resultado = Formatters.formatarCpf('1234567890199999');
      expect(resultado).toBe('123.456.789-01');
    });

    it('Deve formatar parcialmente enquanto o usuário digita', () => {
      expect(Formatters.formatarCpf('1234')).toBe('123.4');
      expect(Formatters.formatarCpf('1234567')).toBe('123.456.7');
    });
  });

  describe('isCpfValido', () => {
    it('Deve retornar TRUE para um CPF válido real', () => {
      expect(Formatters.isCpfValido('111.444.777-35')).toBeTrue();
    });

    it('Deve retornar FALSE para CPFs com todos os números iguais (bloqueio do algoritmo)', () => {
      expect(Formatters.isCpfValido('11111111111')).toBeFalse();
      expect(Formatters.isCpfValido('00000000000')).toBeFalse();
    });

    it('Deve retornar FALSE para CPFs com tamanho errado', () => {
      expect(Formatters.isCpfValido('123')).toBeFalse();
      expect(Formatters.isCpfValido('1234567890123')).toBeFalse();
    });

    it('Deve retornar FALSE para CPFs matematicamente inválidos', () => {
      expect(Formatters.isCpfValido('123.456.789-00')).toBeFalse();
    });

    it('Deve validar corretamente o segundo dígito verificador', () => {
      expect(Formatters.isCpfValido('05333333352')).toBeFalse();
    });
  });

});