"""Libras SignBank (UFSC): baixa os sinais de saúde escolhidos e extrai os pontos.

Fonte: https://signbank.libras.ufsc.br (Universidade Federal de Santa Catarina). O site
diz: "Os dados são públicos para uso sob a licença internacional de Creative Commons
BY-NC-SA 4.0" (conferido em 2026-12-02): uso não comercial, citando a fonte e com a mesma
licença. A lista (dataset_libras.json) vem do Kaggle (bernardinello/signbank, marcada por
engano como CC BY; vale a licença da UFSC); os vídeos, do servidor da própria UFSC.

A lista abaixo foi feita lendo a tradução em português de cada sinal. Ficam de fora os de
outro sentido (PRESSIONAR = forçar alguém; SEDE = sede de empresa; LÍNGUA = idioma) e os
ambíguos (CÂNCER, o primeiro, parece ser o signo).

    ml/.venv/Scripts/python -m sinalsaude_ml.signbank
"""

from __future__ import annotations

import json
import os
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data"))
BASE = DATA / "signbank"
VIDEOS, OUT = BASE / "videos", DATA / "signbank-landmarks"
HOSTS = ("https://videos.nals.cce.ufsc.br/", "https://objetos.sites.ufsc.br/")
SIGNER = "SignBank"

# Nome no app → sinais do SignBank com o MESMO significado (variantes entram todas).
SIGNS: dict[str, list[str]] = {
    # Os 20 da MINDS que também estão lá
    "Acontecer": ["ACONTECER", "ACONTECER-2"], "Aluno": ["ALUNO"], "Amarelo": ["AMARELO"],
    "América": ["AMÉRICA"], "Aproveitar": ["APROVEITAR"], "Bala": ["BALA"], "Banco": ["BANCO"],
    "Banheiro": ["BANHEIRO"], "Barulho": ["BARULHO"], "Cinco": ["CINCO", "CINCO-2"],
    "Conhecer": ["CONHECER"], "Espelho": ["ESPELHO"], "Esquina": ["ESQUINA"], "Filho": ["FILHO"],
    "Maçã": ["MAÇÃ"], "Medo": ["MEDO"], "Ruim": ["RUIM"], "Sapo": ["SAPO"], "Vacina": ["VACINA"],
    "Vontade": ["VONTADE"],
    # Sintomas e como a pessoa se sente
    "Dor de cabeça": ["DOR-CABEÇA"], "Doente": ["DOENTE"], "Febre": ["FEBRE"], "Dor": ["DOR"],
    "Tosse": ["TOSSE"], "Vomitar": ["VOMITAR"], "Enjoo": ["ENJOAR"], "Tonto (confuso)": ["TONTEAR"],
    "Coceira": ["COÇAR"], "Cansado": ["CANSAR"], "Suor": ["SUAR"], "Frio": ["FRIO", "FRIO-2"],
    "Quente": ["QUENTE"], "Cair": ["CAIR"], "Acidente": ["ACIDENTE"], "Fome": ["FOME"],
    "Respirar": ["RESPIRAR"], "Sofrer": ["SOFRER"], "Nervoso": ["NERVOSO", "NERVOSO-2"],
    "Triste": ["TRISTE"], "Sono": ["SONO"], "Dormir": ["DORMIR", "DORMIR-2", "DORMIR-3"],
    "Fraco": ["FRACO"], "Ansiedade": ["ANSIEDADE"], "Estresse": ["ESTRESSE"],
    "Depressão": ["DEPRESSÃO", "DEPRESSÃO-2", "DEPRESSÃO-3", "DEPRESSÃO-4", "DEPRESSÃO-5"],
    # Alerta
    "Desmaio": ["DESMAIAR"], "Convulsão": ["CONVULSÃO"], "Veneno": ["VENENO"], "Grave": ["GRAVE"],
    "Perigo": ["PERIGO"], "Urgente": ["URGENTE", "URGENTE-2"], "Morrer": ["MORRER"],
    "Suicídio": ["SUICIDAR"], "Morder": ["MORDER"], "Abelha": ["ABELHA"], "Aranha": ["ARANHA"],
    "Cachorro": ["CACHORRO"], "Cobra": ["COBRA", "COBRA-2", "COBRA-3", "COBRA-4"],
    "Escorpião": ["ESCORPIÃO", "ESCORPIÃO-2"],
    # Saúde da mulher
    "Grávida": ["GRAVIDEZ"], "Menstruar": ["MENSTRUAR", "MENSTRUAR-2", "MENSTRUAR-3", "MENSTRUAR-4"],
    "Aborto": ["ABORTAR", "ABORTAR-2"], "Seios": ["SEIO", "SEIO-2", "SEIO-3"],
    "Nascer (parto)": ["NASCER"], "Cesárea": ["CESÁREA"],
    # Doenças
    "Caxumba": ["CAXUMBA"], "AIDS": ["AIDS"], "Câncer": ["CÂNCER-2", "CÂNCER-3"],
    "Vírus": ["VÍRUS"], "Bactéria": ["BACTÉRIA"],
    # Atendimento
    "Médico (doutor)": ["MÉDICO", "MÉDICO-3"], "Enfermeira": ["ENFERMEIRA", "ENFERMEIRA-2"],
    "Dentista": ["ODONTOLOGIA"], "Psicologia": ["PSICOLOGIA"], "Hospital": ["HOSPITAL"],
    "Farmácia": ["FARMÁCIA"], "SUS": ["SUS"], "Remédio": ["REMÉDIO"], "Termômetro": ["TERMÔMETRO"],
    "Temperatura": ["TEMPERATURA"], "Ultrassom": ["ULTRASSONOGRAFIA"], "Pulsar": ["PULSAR"],
    "Ajudar": ["AJUDAR", "APOIAR"], "Cadeira de rodas": ["CADEIRANTE"],
    "Aparelho auditivo": ["APARELHO-AUDITIVO"], "Surdo": ["SURDO"], "Cego": ["CEGO", "CEGO-2"],
    # Corpo
    "Corpo": ["CORPO"], "Cabeça": ["CABEÇA"], "Face (rosto)": ["ROSTO"], "Nariz": ["NARIZ"],
    "Orelha": ["ORELHA"], "Dente": ["DENTE"], "Garganta": ["GARGANTA"], "Queixo": ["QUEIXO"],
    "Coração": ["CORAÇÃO", "CORAÇÃO-2"], "Barriga": ["BARRIGA"], "Fígado": ["FÍGADO"],
    "Coluna": ["COLUNA"], "Braço": ["BRAÇO"], "Mãos": ["MÃO"], "Xixi": ["XIXI"], "Cocô": ["EVACUAR"],
    # Hábitos
    "Comer": ["COMER", "COMER-2", "COMER-3"], "Beber": ["BEBER"], "Água": ["ÁGUA"],
    "Álcool": ["ÁLCOOL"], "Cigarro": ["CIGARRO"], "Drogas": ["DROGA", "DROGAS", "DROGAS-2"],
    # Conversa básica
    "Sim": ["SIM", "SIM-2"], "Não": ["NÃO", "NÃO-2", "NÃO-3"], "Por favor": ["POR-FAVOR"],
    "Obrigado": ["AGRADECER"], "Oi": ["OI", "OI-2"], "Onde": ["ONDE", "ONDE-2"], "Quantos": ["QUANTO"],
    "Agora": ["AGORA"], "Ontem": ["ONTEM"], "Amanhã": ["AMANHÃ"], "Hora": ["HORA", "HORA-2"],
    "Dia": ["DIA", "DIA-2", "DIA-3"], "Noite": ["NOITE", "NOITE-2"], "Manhã": ["MANHÃ", "MANHÃ-2"],
    "Todo dia": ["TODO-DIA", "TODO-DIA-2"], "Muito": ["MUITO"], "Pouco": ["POUCO", "POUCO-2"],
    "Melhor": ["MELHOR", "MELHOR-2"], "Pior": ["PIOR"], "Bem": ["BEM"], "Nome": ["NOME"],
    "Telefone": ["TELEFONE"], "Família": ["FAMÍLIA"],
    "Mãe": ["MÃE", "MÃE-2", "MÃE-3", "MÃE-4", "MÃE-5", "MÃE-6"],
    "Pai": ["PAI", "PAI-2", "PAI-3", "PAI-4"], "Bebê": ["BEBÊ"],
}


def selection() -> list[dict]:
    entries = {e["id_sinais"]: e for e in json.loads((BASE / "dataset_libras.json").read_text(encoding="utf-8"))}
    chosen, missing = [], []
    for label, ids in SIGNS.items():
        for number, sign_id in enumerate(ids, 1):
            entry = entries.get(sign_id)
            if entry is None:
                missing.append(sign_id)
                continue
            url = entry["media"]["video_url"]
            if not url.startswith(HOSTS):
                raise ValueError(f"endereço inesperado: {url}")
            video = url.rsplit("/", 1)[1]
            if not video.lower().endswith((".mp4", ".mov", ".webm", ".m4v", ".avi")):
                raise ValueError(f"nome de vídeo inesperado: {video}")
            chosen.append({"label": label, "id": sign_id, "variant": number, "video": video, "url": url})
    if missing:
        print("não achei no SignBank:", missing, flush=True)
    return chosen


def download(item: dict) -> Path:
    target = VIDEOS / item["video"]
    if target.exists() and target.stat().st_size > 0:
        return target
    with urllib.request.urlopen(urllib.parse.quote(item["url"], safe=":/"), timeout=180) as response:
        data = response.read()
    if len(data) < 10_000 or data[:1] in (b"<", b"{"):
        raise ValueError("resposta não é vídeo")
    partial = target.with_suffix(target.suffix + ".part")
    partial.write_bytes(data)
    partial.replace(target)
    return target


def out_path(item: dict) -> Path:
    return OUT / f"{item['label'].replace(' ', '_')}__{SIGNER}{item['variant']}.npz"


def _extract(args: tuple[str, str, str, str]) -> str:
    import cv2

    from .landmarks import extract_video  # importa o MediaPipe dentro do processo filho

    video, out, label, source = args
    fps = cv2.VideoCapture(video).get(cv2.CAP_PROP_FPS) or 30
    data = extract_video(Path(video), stride=max(1, round(fps / 15)))  # ~15 quadros/s, como a MINDS
    np.savez_compressed(out, **data, sign=label, repetition=1, signer=SIGNER, source=source)
    return out


def main() -> int:
    chosen = selection()
    VIDEOS.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    print(f"SignBank: {len(SIGNS)} sinais, {len(chosen)} vídeos", flush=True)
    with ThreadPoolExecutor(2) as pool:
        futures = {pool.submit(download, c): c for c in chosen}
        for future in as_completed(futures):
            try:
                future.result()
            except (OSError, ValueError) as error:
                print(f"  sem vídeo: {futures[future]['id']} ({error})", flush=True)
    size = sum(f.stat().st_size for f in VIDEOS.iterdir())
    print(f"vídeos baixados: {len(list(VIDEOS.iterdir()))} ({size / 1e6:.0f} MB)", flush=True)
    if "--so-baixar" in sys.argv:
        return 0
    jobs = [(str(VIDEOS / c["video"]), str(out_path(c)), c["label"], c["id"]) for c in chosen
            if (VIDEOS / c["video"]).exists() and not out_path(c).exists()]
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 3)) as pool:
        for future in as_completed([pool.submit(_extract, j) for j in jobs]):
            try:
                future.result()
            except Exception as error:  # noqa: BLE001 — um vídeo ruim não para os outros
                print(f"  falhou: {error}", flush=True)
    print(f"pontos: {len(list(OUT.glob('*.npz')))} arquivos em {OUT}", flush=True)
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
