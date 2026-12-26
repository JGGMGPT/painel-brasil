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
test('base 100 começa em 100', () => ok.deepEqual(C.base100([['2026-01-01', 5], ['2026-01-02', 10], ['2026-01-03', 15]], '2026-01-02'), [['2026-01-02', 100], ['2026-01-03', 150]]));
test('simulação: taxa zero soma os aportes; imposto só no ganho; inflação reduz o valor real', () => {
  const z = C.simular({ inicial: 100, mensal: 10, anos: 1, taxa: 0, inflacao: 0, imposto: 15 }).at(-1);
  perto(z.liquido, 220); perto(z.real, 220);
  const j = C.simular({ inicial: 1000, mensal: 0, anos: 1, taxa: 10, inflacao: 10, imposto: 0 }).at(-1);
  perto(j.liquido, 1100); perto(j.real, 1000);
  perto(C.simular({ inicial: 1000, mensal: 0, anos: 1, taxa: 10, inflacao: 0, imposto: 15 }).at(-1).liquido, 1085);
});
test('aporte histórico compra uma vez por mês', () => {
  const r = C.aporteHistorico([['2026-01-02', 10], ['2026-01-20', 20], ['2026-02-02', 20]], 100, '2026-01-01');
  perto(r.at(-1)[1], 300); ok.equal(r.at(-1)[2], 200);
});
test('planilha em português', () => {
  const r = C.lerCsv('nome;classe;valor\nTesouro;Renda fixa;1.234,56\nFundo;Ações do Brasil;R$ 10');
  ok.equal(r.ativos[0].valor, 1234.56); ok.equal(r.ativos[1].classe, 'acoes');
  ok.throws(() => C.lerCsv('Tesouro;Outra;10')); ok.throws(() => C.lerCsv('Tesouro;Renda fixa;'));
});
