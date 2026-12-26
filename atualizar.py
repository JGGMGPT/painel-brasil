"""Busca índices públicos e grava docs/dados.json.

Usa só o Python padrão: sem instalação, senha ou chave.
Se uma fonte falhar, a série antiga continua no arquivo e o resto é atualizado.
"""
import csv
import io
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

DESTINO = Path(__file__).parent / "docs" / "dados.json"
HOJE = datetime.now(timezone(timedelta(hours=-3))).date()  # horário de Brasília
INICIO = HOJE - timedelta(days=5 * 365 + 10)


def baixar(url, espera=30):
    for tentativa in range(2):
        try:
            with urllib.request.urlopen(url, timeout=espera) as resposta:
                return resposta.read().decode("utf-8")
        except OSError:
            if tentativa == 1:
                raise
            time.sleep(5)


def banco_central(codigo, inicio=INICIO):
    url = (f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados?formato=json"
           f"&dataInicial={inicio:%d/%m/%Y}&dataFinal={HOJE:%d/%m/%Y}")
    return [[datetime.strptime(i["data"], "%d/%m/%Y").date().isoformat(), float(i["valor"])]
            for i in json.loads(baixar(url)) if i["valor"] not in (None, "")]


def ibovespa():
    filtro = urllib.parse.quote(f"VALDATA ge {INICIO}T00:00:00-03:00")
    caminho = f"www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='GM366_IBVSP366')?$filter={filtro}"
    try:
        texto = baixar("https://" + caminho)
    except OSError:  # o servidor do IPEA às vezes só responde sem https; os dados são públicos
        texto = baixar("http://" + caminho)
    return [[i["VALDATA"][:10], float(i["VALVALOR"])]
            for i in json.loads(texto)["value"] if i["VALVALOR"] and i["VALDATA"][:10] >= INICIO.isoformat()]


def juros_eua():
    texto = baixar(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10&cosd={INICIO}")
    return [[data, float(valor)] for data, valor in list(csv.reader(io.StringIO(texto)))[1:] if valor not in ("", ".")]


def bitcoin(dolar):
    """Preço diário em dólares na Bitstamp, convertido pelo dólar do Banco Central."""
    precos, desde = {}, int(datetime(INICIO.year, INICIO.month, INICIO.day, tzinfo=timezone.utc).timestamp())
    for _ in range(4):  # a Bitstamp devolve no máximo 1000 dias por vez
        url = f"https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=1000&start={desde}"
        velas = json.loads(baixar(url))["data"]["ohlc"]
        for v in velas:
            precos[datetime.fromtimestamp(int(v["timestamp"]), timezone.utc).date().isoformat()] = float(v["close"])
        if len(velas) < 1000:
            break
        desde = int(velas[-1]["timestamp"])
    saida, i = [], 0
    for dia, preco in sorted(precos.items()):
        while i + 1 < len(dolar) and dolar[i + 1][0] <= dia:
            i += 1
        if dolar[i][0] <= dia:
            saida.append([dia, round(preco * dolar[i][1])])
    return saida


def acumular(taxas):
    """Transforma variações em % num índice que começa em 100."""
    valor, saida = 100.0, []
    for dia, taxa in taxas:
        valor *= 1 + taxa / 100
        saida.append([dia, round(valor, 4)])
    return saida


def fim_do_mes(dia):
    """O IPCA vem datado do dia 1º, mas mede o mês inteiro."""
    proximo = datetime.strptime(dia, "%Y-%m-%d").date().replace(day=28) + timedelta(days=4)
    return (proximo.replace(day=1) - timedelta(days=1)).isoformat()


def em_12_meses(taxas):
    return [[taxas[i][0], round((math.prod(1 + t[1] / 100 for t in taxas[i - 11:i + 1]) - 1) * 100, 2)]
            for i in range(11, len(taxas))]


def so_mudancas(pontos):
    saida = [pontos[0]]
    for ponto in pontos[1:]:
        if ponto[1] != saida[-1][1]:
            saida.append(ponto)
    return saida if saida[-1][0] == pontos[-1][0] else saida + [pontos[-1]]


def limpar(pontos):
    unicos = {dia: valor for dia, valor in pontos if dia <= HOJE.isoformat() and math.isfinite(valor)}
    if len(unicos) < 2:
        raise ValueError("a fonte devolveu poucos dados")
    return [list(p) for p in sorted(unicos.items())]


def main():
    try:
        series = json.loads(DESTINO.read_text(encoding="utf-8")).get("series", {})
    except (OSError, ValueError):
        series = {}
    antes = HOJE - timedelta(days=6 * 365 + 40)
    fontes = {  # ordem importa: o bitcoin usa o dólar para virar reais
        "selic": lambda: so_mudancas(banco_central(432)),
        "cdi": lambda: so_mudancas(banco_central(4389)),
        "ipca12": lambda: banco_central(13522),
        "igpm12": lambda: em_12_meses(banco_central(189, antes)),
        "ipca_mes": lambda: banco_central(433),
        "dolar": lambda: banco_central(1),
        "euro": lambda: banco_central(21619),
        "ibov": ibovespa,
        "juros_eua": juros_eua,
        "btc": lambda: bitcoin(series["dolar"]),
        "cdi_indice": lambda: acumular(limpar(banco_central(12))),
        "ipca_indice": lambda: acumular([[fim_do_mes(d), v] for d, v in banco_central(433)]),
    }
    falhas = []
    for nome, buscar in fontes.items():
        try:
            series[nome] = limpar(buscar())
            print(f"{nome}: {len(series[nome])} pontos, último {series[nome][-1]}")
        except Exception as erro:  # uma fonte fora do ar não derruba as outras
            falhas.append(nome)
            print(f"::warning::{nome} não atualizou, mantive o valor anterior ({erro})")
    if len(falhas) > len(fontes) / 2 or any(n not in series for n in fontes):
        sys.exit("Fontes demais falharam. O arquivo antigo foi mantido.")
    dados = {"atualizado_em": HOJE.isoformat(), "falhas": falhas, "series": {n: series[n] for n in fontes}}
    DESTINO.write_text(json.dumps(dados, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
