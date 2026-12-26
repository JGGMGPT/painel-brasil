const test = require('node:test'), ok = require('node:assert/strict');
const C = require('../docs/calculo.js');
const a = (nome, classe, valor, notas = [2, 2, 2, 2]) => ({ nome, classe, valor, notas });
const perto = (x, y) => ok.ok(Math.abs(x - y) < 0.01, `${x} != ${y}`);

test('os perfis somam 100', () => Object.values(C.PERFIS).forEach(p => ok.equal(C.soma(Object.values(p)), 100)));
test('o plano distribui exatamente o aporte e nunca vende', () => {
  const r = C.analisar({ ativos: [a('X', 'acoes', 900), a('Y', 'fixa', 100)], metas: C.PERFIS.Moderado, faixa: 5, aporte: 500 });
  perto(C.soma(r.plano.map(p => p.valor)), 500);
  ok.ok(r.plano.every(p => p.valor > 0));
  ok.ok(!r.plano.some(p => p.nome === 'X'));
  perto(C.soma(r.classes.map(c => c.depois)), 100);
});
test('nota maior recebe mais dentro da classe', () => {
  const r = C.analisar({ ativos: [a('bom', 'fixa', 0, [3, 3, 3, 3]), a('fraco', 'fixa', 0, [1, 1, 1, 1])], metas: { fixa: 100 }, faixa: 5, aporte: 400 });
  perto(r.plano[0].valor, 300); ok.equal(r.plano[0].nome, 'bom');
});
test('quantia para equilibrar sem vender', () => {
  const r = C.analisar({ ativos: [a('X', 'acoes', 600), a('Y', 'fixa', 400)], metas: { fixa: 50, acoes: 50 }, faixa: 5, aporte: 0 });
  perto(r.semVender, 200);
});
test('carteira vazia, meta zero e juros anuais', () => {
  ok.equal(C.analisar({ ativos: [], metas: C.PERFIS.Moderado, faixa: 5, aporte: 0 }).semVender, 0);
  ok.equal(C.analisar({ ativos: [a('X', 'alt', 10)], metas: { fixa: 100 }, faixa: 5, aporte: 0 }).semVender, Infinity);
  perto(C.anual(1), 12.68);
});
test('arquivo inválido é recusado', () => {
  ok.throws(() => C.lerArquivo({})); ok.throws(() => C.lerArquivo({ ativos: [{ nome: 'X', classe: 'outra', valor: 1 }] }));
  ok.throws(() => C.lerArquivo({ ativos: [{ nome: 'X', classe: 'fixa', valor: -1 }] }));
});
