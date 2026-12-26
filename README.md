# Painel Brasil

Índices do Brasil, simulador de aportes e análise de carteira. De graça, sem cadastro, e cada pessoa usa os próprios dados.

**Abrir:** https://jggmgpt.github.io/painel-brasil/

| Página | O que faz |
|---|---|
| Índices | Selic, juro real, CDI, IPCA, IGP-M, juros dos EUA, dólar, euro, Ibovespa e Bitcoin, com até 5 anos de histórico |
| Simulador | projeta aportes com inflação e imposto, e mostra como teriam ido aportes passados |
| Carteira | compara a sua carteira com as metas que você escolher e divide o próximo aporte, sem vender |

## Usar com os seus dados

**Só usar:** abra a página Carteira, baixe a planilha modelo, preencha e abra o arquivo ali mesmo. Os dados ficam no seu navegador e não são enviados.

**Ter a sua própria cópia:**

1. Clique em **Fork**, no alto desta página.
2. Na sua cópia, vá em **Settings → Pages → Source** e escolha **GitHub Actions**.
3. Vá em **Actions**, ative os workflows e rode **Atualizar painel**.

**Nunca envie sua carteira para o GitHub.** Os arquivos `*carteira*.json` e `*carteira*.csv` são ignorados pelo Git, e os pull requests que os contenham são recusados.

## Rodar no computador

```
python3 atualizar.py
python3 -m http.server -d docs
node --test testes/calculo.test.js
```

Depois abra http://localhost:8000. Não precisa instalar nada além de Python e Node.

## Como funciona

| Arquivo | O que faz |
|---|---|
| `atualizar.py` | busca os índices |
| `docs/dados.json` | guarda os índices |
| `docs/calculo.js` | faz as contas da carteira e do simulador |
| `docs/grafico.js` | desenha os gráficos |
| `.github/workflows/atualizar.yml` | atualiza e publica nos dias úteis |
| `.github/workflows/conferir.yml` | testa cada pull request |

Fontes: Banco Central (SGS), IPEA (Ibovespa), FRED (juros dos EUA) e Bitstamp (Bitcoin). Cada fonte tem as próprias regras de uso. Se uma falhar, a página mantém o último valor e avisa.

## Limites

- Ferramenta de estudo, não recomendação de investimento.
- Os perfis são exemplos. As contas da carteira não incluem impostos nem taxas.
- A combinação de metas, notas e aportes foi inspirada no Diagrama do Cerrado, da AUVP. Critérios e cálculo aqui são próprios, e não há vínculo com a AUVP.

Quer ajudar? Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

Código sob a [licença MIT](LICENSE). Os dados dos índices pertencem às suas fontes e seguem as regras delas.
