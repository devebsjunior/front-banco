export class Formatters {
    static limparNaoNumericos(valor: string): string {
        return valor ? valor.replace(/\D/g, '') : '';
    }

    static formatarCpf(valor: string): string {
        let v = valor.replace(/\D/g, '');
        if (v.length > 11) v = v.substring(0, 11);

        return v
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }

    static isCpfValido(cpf: string): boolean {
        const s = cpf.replace(/\D/g, '');
        if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false;

        for (let t = 9; t < 11; t++) {
            let d = 0, c = 0;
            while (c < t) d += parseInt(s[c]) * ((t + 1) - c++);
            d = ((10 * d) % 11) % 10;
            if (parseInt(s[c]) !== d) return false;
        }
        return true;
    }

}