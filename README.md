# Painel Brasil

Selic, inflação e dólar em uma página só, com dados públicos do Banco Central. Atualiza sozinha nos dias úteis, de graça.

**Para que serve:** abrir uma vez por semana e ver o que mudou na economia.

## Como funciona

| Arquivo | O que faz |
|---|---|
| `atualizar.py` | busca os números no Banco Central |
| `docs/dados.json` | guarda os números |
| `docs/index.html` | mostra os números na página |
| `.github/workflows/atualizar.yml` | manda tudo isso rodar sozinho |

## Carteira

`docs/carteira.html` compara uma carteira com as metas escolhidas e divide o próximo aporte, sem vender. As contas ficam em `docs/calculo.js` e os testes em `testes/`.

- O exemplo é fictício. **Nunca coloque sua carteira real nesta pasta**: ela é pública.
- Os dados abertos na página ficam só no navegador da pessoa.
- A ideia de combinar metas, notas e aportes é comum a vários métodos e foi inspirada no Diagrama do Cerrado, da AUVP. Critérios, notas e cálculo aqui são próprios, e não há vínculo com a AUVP.

## Ligar a página (uma vez só)

1. **Settings → Pages → Source**: escolha **GitHub Actions**.
2. **Actions → Atualizar painel → Run workflow**.

## Ver no seu computador

```
python3 atualizar.py
python3 -m http.server -d docs
```

Depois abra http://localhost:8000.

## Detalhes

- Juro real = Selic descontada do IPCA dos últimos 12 meses. É uma conta sobre a inflação passada, não uma previsão.
- Séries do Banco Central (SGS): 432, 13522, 433 e 1.
- Painel informativo, não é recomendação de investimento.
