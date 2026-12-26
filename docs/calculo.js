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

  // Reescala a série para começar em 100 na data escolhida.
  function base100(pontos, inicio) {
    const s = pontos.filter(p => p[0] >= inicio);
    return s.map(p => [p[0], p[1] / s[0][1] * 100]);
  }

  // Projeção com aportes no fim de cada mês. Taxas em % ao ano; imposto só sobre o ganho.
  function simular({ inicial, mensal, anos, taxa, inflacao, imposto }) {
    const j = (1 + taxa / 100) ** (1 / 12), f = (1 + inflacao / 100) ** (1 / 12), saida = [];
    let bruto = inicial, posto = inicial;
    for (let m = 0; m <= anos * 12; m++) {
      if (m) { bruto = bruto * j + mensal; posto += mensal; }
      const liquido = bruto - Math.max(0, bruto - posto) * imposto / 100;
      saida.push({ mes: m, posto, liquido, real: liquido / f ** m });
    }
    return saida;
  }

  // "E se eu tivesse posto X por mês": compra no primeiro preço de cada mês do histórico.
  function aporteHistorico(pontos, valor, inicio) {
    let cotas = 0, posto = 0, mes = '';
    const saida = [];
    for (const [d, preco] of pontos) {
      if (d < inicio) continue;
      if (d.slice(0, 7) !== mes) { mes = d.slice(0, 7); cotas += valor / preco; posto += valor; }
      saida.push([d, cotas * preco, posto]);
    }
    return saida;
  }

  // Planilha simples: nome;classe;valor (vírgula ou ponto nos centavos).
  function lerCsv(texto) {
    const chave = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const mapa = Object.fromEntries(Object.entries(CLASSES).flatMap(([k, v]) => [[k, k], [chave(v), k]]));
    const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
    const ativos = linhas.map(l => l.split(l.includes(';') ? ';' : '\t').map(c => c.trim().replace(/^"|"$/g, '')))
      .filter((c, i) => !(i === 0 && chave(c[0]) === 'nome'))
      .map(c => { let v = (c[2] || '').replace(/[R$\s]/g, ''); if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return { nome: c[0], classe: mapa[chave(c[1] || '')], valor: v === '' ? NaN : Number(v) }; });
    if (!ativos.length) throw new Error('A planilha está vazia.');
    return { ativos: lerArquivo({ ativos }) };
  }

  const api = { CLASSES, PERFIS, CRITERIOS, analisar, repartir, anual, lerArquivo, lerCsv, base100, simular, aporteHistorico, soma };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calculo = api;
})(this);
