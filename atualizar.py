"""Busca dados públicos do Banco Central e grava docs/dados.json.

Não precisa de senha, chave nem instalação: usa só o Python padrão.
Para acrescentar um indicador, ache o código da série em
https://www3.bcb.gov.br/sgspub e inclua em SERIES.
"""
import json
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

SERIES = {
    # nome: (código no Banco Central, quantos dias de histórico)
    "selic": (432, 5 * 365),    # meta da Selic, % ao ano
    "ipca12": (13522, 5 * 365), # IPCA acumulado em 12 meses, %
    "ipca_mes": (433, 5 * 365), # IPCA do mês, %
    "dolar": (1, 365),          # dólar comercial, venda, R$
}
DESTINO = Path(__file__).parent / "docs" / "dados.json"
HOJE = datetime.now(timezone(timedelta(hours=-3))).date()  # horário de Brasília


def buscar(codigo, dias):
    inicio = HOJE - timedelta(days=dias)
    url = (
        f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados"
        f"?formato=json&dataInicial={inicio:%d/%m/%Y}&dataFinal={HOJE:%d/%m/%Y}"
    )
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as resposta:
                bruto = json.load(resposta)
            break
        except (OSError, ValueError):
            if tentativa == 3:
                raise
            time.sleep(5 * (tentativa + 1))
    pontos = []
    for item in bruto:
        dia = datetime.strptime(item["data"], "%d/%m/%Y").date()
        if dia <= HOJE and item["valor"] not in (None, ""):
            pontos.append([dia.isoformat(), float(item["valor"])])
    if not pontos:
        raise RuntimeError(f"A série {codigo} voltou vazia")
    return sorted(pontos)


def so_mudancas(pontos):
    """A Selic vem repetida todo dia; guarda só quando muda, mais o último dia."""
    saida = [pontos[0]]
    for ponto in pontos[1:]:
        if ponto[1] != saida[-1][1]:
            saida.append(ponto)
    if saida[-1][0] != pontos[-1][0]:
        saida.append(pontos[-1])
    return saida


def main():
    # Se qualquer busca falhar, o programa para aqui e o arquivo antigo fica intacto.
    dados = {nome: buscar(*config) for nome, config in SERIES.items()}
    dados["selic"] = so_mudancas(dados["selic"])
    dados["atualizado_em"] = HOJE.isoformat()
    DESTINO.write_text(json.dumps(dados, separators=(",", ":")) + "\n", encoding="utf-8")
    for nome in SERIES:
        print(nome, len(dados[nome]), "pontos; último:", dados[nome][-1])


if __name__ == "__main__":
    main()
