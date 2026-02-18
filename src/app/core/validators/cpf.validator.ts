import { AbstractControl, ValidationErrors } from '@angular/forms';
import { Formatters } from '../utils/formatters';

export function cpfValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) return null;

  const valido = Formatters.isCpfValido(value);
  return !valido ? { cpfInvalido: true } : null;
}