// Contas da carteira. Sem tela e sem rede: recebe números, devolve números.
(function (raiz) {
  const CLASSES = {
    fixa: 'Renda fixa', acoes: 'Ações do Brasil', imob: 'Fundos imobiliários',
    exterior: 'Exterior', alt: 'Ouro e cripto'
  };
  // Pontos de partida ilustrativos. A pessoa ajusta; não são recomendação.
  const PERFIS = {
    Conservador: { fixa: 80, acoes: 7, imob: 5, exterior: 5, alt: 3 },
    Moderado: { fixa: 55, acoes: 18, imob: 10, exterior: 12, alt: 5 },
    Arrojado: { fixa: 30, acoes: 30, imob: 12, exterior: 20, alt: 8 }
  };
  const CRITERIOS = ['Entendo como rende', 'Aguenta uma crise', 'Custa pouco manter', 'Diversifica o resto'];
  const soma = l => l.reduce((a, b) => a + b, 0);

  // Reparte "valor" entre itens, proporcional ao que falta para cada um chegar ao alvo.
  function repartir(valor, atuais, pesos) {
    const total = soma(atuais) + valor, sp = soma(pesos);
    if (!sp || valor <= 0) return atuais.map(() => 0);
    const falta = atuais.map((a, i) => Math.max(0, total * pesos[i] / sp - a)), sf = soma(falta);
    return falta.map(f => sf ? valor * f / sf : 0);
  }

  function analisar({ ativos, metas, faixa, aporte }) {
    const ids = Object.keys(CLASSES);
    const total = soma(ativos.map(a => a.valor)), futuro = total + aporte;
    const atuais = ids.map(c => soma(ativos.filter(a => a.classe === c).map(a => a.valor)));
    const alvo = ids.map(c => metas[c] || 0);
    const novos = repartir(aporte, atuais, alvo);
    const classes = ids.map((c, i) => {
      const pct = total ? atuais[i] / total * 100 : 0, dif = pct - alvo[i];
      return {
        id: c, nome: CLASSES[c], valor: atuais[i], pct, meta: alvo[i], dif,
        estado: !total ? 'vazia' : dif > faixa ? 'acima' : dif < -faixa ? 'abaixo' : 'dentro',
        aporte: novos[i], depois: futuro ? (atuais[i] + novos[i]) / futuro * 100 : 0
      };
    });
    const plano = [];
    classes.filter(c => c.aporte > 0.005).forEach(c => {
      const lista = ativos.filter(a => a.classe === c.id);
      const pesos = lista.map(a => soma(a.notas));
      if (!soma(pesos)) { plano.push({ classe: c.nome, nome: null, valor: c.aporte }); return; }
      repartir(c.aporte, lista.map(a => a.valor), pesos)
        .forEach((v, i) => { if (v > 0.005) plano.push({ classe: c.nome, nome: lista[i].nome, valor: v }); });
    });
    // Menor quantia nova que põe todas as classes na meta sem vender nada.
    let semVender = 0;
    ids.forEach((c, i) => { if (atuais[i] > 0) semVender = Math.max(semVender, alvo[i] ? atuais[i] / alvo[i] * 100 : Infinity); });
    return { total, classes, plano: plano.sort((a, b) => b.valor - a.valor), semVender: Math.max(0, semVender - total) };
  }

  const anual = mensal => ((1 + mensal / 100) ** 12 - 1) * 100;

  // Aceita o arquivo da carteira e descarta tudo o que não for esperado.
  function lerArquivo(d) {
    if (!d || !Array.isArray(d.ativos)) throw new Error('O arquivo precisa ter uma lista "ativos".');
    return d.ativos.slice(0, 200).map(a => {
      const valor = Number(a.valor);
      if (!a.nome || !(a.classe in CLASSES) || !Number.isFinite(valor) || valor < 0) throw new Error('Ativo com nome, classe ou valor inválido.');
      const notas = CRITERIOS.map((_, i) => { const n = Array.isArray(a.notas) ? Number(a.notas[i]) : 1; return n >= 0 && n <= 3 ? Math.round(n) : 1; });
      return { nome: String(a.nome).slice(0, 60), classe: a.classe, valor, notas };
    });
  }

  const api = { CLASSES, PERFIS, CRITERIOS, analisar, repartir, anual, lerArquivo, soma };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calculo = api;
})(this);
