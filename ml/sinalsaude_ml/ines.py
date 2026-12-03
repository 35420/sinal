"""Dicionário de Libras do INES: baixa os sinais de saúde e extrai os pontos.

Fonte: Dicionário da Língua Brasileira de Sinais, INES (dicionario.ines.gov.br).
Autores: Guilherme de Azambuja Lira e Tanya Amara Felipe de Souza; organização
Acessibilidade Brasil. Licença CC BY-NC-SA 4.0, pedida pelo INES ao autorizar o uso
(informado pelo responsável em 2026-12-03). Vídeos e pontos ficam só no disco E:; o que se
publica são os números do modelo.

Cada palavra tem UM vídeo (uma pessoa), 240×176, um sinal isolado começando e
terminando parado. Dois usos:
- "quarta pessoa": sinais que também estão na V-LIBRASIL (mesmo nome);
- "sinal novo": sinais de saúde que faltam na V-LIBRASIL (febre, dor, alergia…).
  Com um vídeo só, não dá para medir o acerto em pessoas novas: ficam guardados
  para quando houver mais exemplos.

Palavras com mais de um sinal (ex.: ALERGIA1 e ALERGIA2): entram TODAS as variantes
com o mesmo significado (são jeitos diferentes de sinalizar a mesma coisa, e o app
aprende os dois). Ficam de fora só as de OUTRO significado, decididas lendo a
definição em português que o próprio INES dá para cada entrada (ver EXCLUDE).

    ml/.venv/Scripts/python -m sinalsaude_ml.ines
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

from .vlibrasil import wanted_signs

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data"))
BASE = DATA / "ines"
VIDEOS, OUT = BASE / "videos", DATA / "ines-landmarks"
WORDS_JS = BASE / "palavras.js"
HOST = "https://dicionario.ines.gov.br/public/media/palavras/videos/"
USER_AGENT = "sinalsaude-ml/1.0 (pesquisa, uso local)"
SIGNER = "INES"
HEALTH, BODY = 28, 27  # assuntos "HIGIENE/SAÚDE" e "CORPO"

# Plural → singular (mesmo sinal). Sinônimos NÃO entram: o sinal pode ser outro.
# Variantes com outro significado (pela definição do INES), que confundiriam o app.
EXCLUDE = {
    "TONTO2": "louco, maluco (o app usa tonto = com tontura)",
    "CAIR2": "queda de um objeto (o app usa a pessoa que cai)",
    "OBRIGADO2": "ter o dever (o app usa grato)",
    "DOENTE2": "gostar muito de algo",
    "OLHO2": "pessoa invejosa",
    "COTOVELO2": "peça de encanamento",
    "OSSO1": "osso de animal para cachorro",
    "EXAME2": "prova de vestibular",
    "EXAME3": "perícia policial",
}

SINGULAR = {"Mãos": "MÃO", "Pulmões": "PULMÃO", "Seios": "SEIO"}

# Sinais de saúde que faltam na V-LIBRASIL (nome no app → palavra no INES). Palavra com
# número = só aquela variante (as outras têm outro sentido). Várias: mesmo significado.
NEW_SIGNS: dict[str, str | tuple[str, ...]] = {
    "Febre": "FEBRE", "Dor": "DOR", "Alergia": "ALERGIA", "Diarreia": "DIARRÉIA",
    "Barriga": "BARRIGA", "Estômago": "ESTÔMAGO", "Injeção": "INJEÇÃO", "Exame": "EXAME",
    "Coceira": "COCEIRA", "Remédio": "REMÉDIO", "Vacina": "VACINA", "Náusea": "NÁUSEA",
    "Vertigem": "VERTIGEM", "Enjoo": "ENJÔO", "Gripe": "GRIPE", "Resfriado": "RESFRIADO",
    "Queimadura": "QUEIMADURA", "Hemorragia": ("HEMORRAGIA", "SANGRAMENTO"), "Câncer": "CÂNCER",
    "Dente": "DENTE", "Asma": "ASMA", "Catarro": "CATARRO", "Cãibra": "CÃIBRA",
    "Calafrio": "CALAFRIO", "Enxaqueca": "ENXAQUECA", "Diabetes": "DIABETE",
    "Pomada": "POMADA", "Farmácia": "FARMÁCIA", "Posto de saúde": "POSTO DE SAÚDE",
    "Pílula": "PÍLULA", "Taquicardia": "TAQUICARDIA", "Derrame": "DERRAME",
    "Fratura": "FRATURAR", "Com sede": "SEDE2", "Preocupação": "PREOCUPAR", "Face (rosto)": "ROSTO",
    # Sinais de alerta
    "Desmaio": "DESMAIAR", "Sufocar": "SUFOCAR", "Inchar": "INCHAR", "Boca": "BOCA", "Fraco": "FRACO",
    "Torto": "TORTO", "Picada": ("PICADA", "PICAR1"), "Cobra": "COBRA", "Escorpião": "ESCORPIÃO",
    "Abelha": "ABELHA", "Cachorro": "CACHORRO", "Aranha": "ARANHA", "Veneno": "VENENO",
    "Grave": "GRAVE", "Perigo": "PERIGO", "Morder": "MORDER", "Morrer": "MORRER", "Suicídio": "SUICIDAR",
    # Os que também estão no SignBank: com duas pessoas dá para medir
    "AIDS": "AIDS", "Ansiedade": ("ANSIEDADE", "ANSIOSO"), "Depressão": "DEPRESSÃO", "Sono": "SONO",
    "Xixi": ("XIXI", "URINA"), "Cocô": ("EVACUAR", "FEZES"), "Dentista": "DENTISTA",
    "Psicologia": "PSICOLOGIA", "Cesárea": "CESARIANA", "Nascer (parto)": "NASCER", "Coluna": "COLUNA",
    "Braço": "BRAÇO", "Orelha": "ORELHA", "Fígado": "FÍGADO", "Drogas": "DROGA2",
    "Beber": ("BEBER2", "BEBER3"),
}


def _words(value: str | tuple[str, ...]) -> tuple[str, ...]:
    return (value,) if isinstance(value, str) else value


def log(message: str) -> None:
    line = f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}"
    print(line, flush=True)
    BASE.mkdir(parents=True, exist_ok=True)
    with (BASE / "pipeline.log").open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def load_words() -> dict[str, list[dict]]:
    text = WORDS_JS.read_text(encoding="utf-8")
    words = json.loads(text[text.index("[") : text.rindex("]") + 1])
    index: dict[str, list[dict]] = {}
    for w in words:
        if w.get("status") == 1 and w.get("video"):
            index.setdefault(re.sub(r"\d+$", "", w["palavra"]).strip(), []).append(w)
    return index


def pick(entries: list[dict]) -> list[dict]:
    """Todas as variantes, menos as de outro significado (EXCLUDE)."""
    return [e for e in entries if e["palavra"].replace(" ", "") not in EXCLUDE]


def selection() -> list[dict]:
    index = load_words()
    chosen, skipped = [], []
    for label in wanted_signs():
        word = SINGULAR.get(label, re.sub(r"\s*\(.*\)", "", label).upper().strip())
        entries = pick(index.get(word, []))
        chosen += [{"label": label, "role": "quarta pessoa", **e} for e in entries]
        if word in index and not entries:
            skipped.append(f"{label} ({len(index[word])} variantes)")
    used = {c["palavra"] for c in chosen}
    for label, value in NEW_SIGNS.items():
        for word in _words(value):
            entries = pick(index.get(re.sub(r"\d+$", "", word), []))
            if word[-1].isdigit():
                entries = [e for e in entries if e["palavra"].replace(" ", "") == word]
            entries = [e for e in entries if e["palavra"] not in used]
            chosen += [{"label": label, "role": "sinal novo", **e} for e in entries]
            if not entries:
                skipped.append(f"{label} ({word})")
    for c in chosen:
        if "/" in c["video"] or "\\" in c["video"] or not c["video"].endswith(".mp4"):
            raise ValueError(f"nome de vídeo inesperado: {c['video']}")
    return chosen, skipped


def download(item: dict) -> Path:
    target = VIDEOS / item["video"]
    if target.exists() and target.stat().st_size > 0:
        return target
    request = urllib.request.Request(HOST + item["video"], headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read()
    if data[4:8] != b"ftyp":
        raise ValueError(f"não é mp4: {item['video']}")
    target.write_bytes(data)
    return target


def out_path(item: dict) -> Path:
    variant = re.sub(r"\D", "", item["palavra"]) or "1"  # ALERGIA2 → 2
    # Palavra extra do mesmo sinal (SANGRAMENTO em Hemorragia): o nome entra no arquivo.
    word = re.sub(r"\d+$", "", item["palavra"]).strip()
    first = re.sub(r"\d+$", "", _words(NEW_SIGNS.get(item["label"], word))[0])
    extra = f"-{word}" if item["role"] == "sinal novo" and (word != first or item["label"] in wanted_signs()) else ""
    return OUT / f"{item['label'].replace(' ', '_')}__{SIGNER}{variant}{extra}.npz"


def _extract(args: tuple[str, str, str, str]) -> str:
    from .landmarks import extract_video  # importa o MediaPipe dentro do processo filho

    video, out, label, source = args
    data = extract_video(Path(video), stride=1)  # 12 quadros/s: usa todos
    np.savez_compressed(out, **data, sign=label, repetition=1, signer=SIGNER, source=source)
    return out


def main() -> int:
    if not WORDS_JS.exists():
        log(f"falta {WORDS_JS} (copie de dicionario.ines.gov.br/public/site/js/palavras.js)")
        return 1
    chosen, skipped = selection()
    VIDEOS.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = [{k: c[k] for k in ("label", "role", "palavra", "video", "descricao", "assunto")} for c in chosen]
    (BASE / "selection.json").write_text(json.dumps({"chosen": meta, "skipped": skipped}, ensure_ascii=False, indent=1),
                                         encoding="utf-8")
    roles = {r: sum(c["role"] == r for c in chosen) for r in ("quarta pessoa", "sinal novo")}
    log(f"INES: {len(chosen)} vídeos ({roles}); fora: {len(skipped)}")
    missing = []
    with ThreadPoolExecutor(4) as pool:
        futures = {pool.submit(download, c): c for c in chosen}
        for future in as_completed(futures):
            try:
                future.result()
            except (OSError, ValueError) as error:  # vídeo que sumiu do site: pula
                missing.append(futures[future]["label"])
                log(f"  sem vídeo: {futures[future]['label']} ({error})")
    jobs = [
        (str(VIDEOS / c["video"]), str(out_path(c)), c["label"], c["video"])
        for c in chosen
        if (VIDEOS / c["video"]).exists() and not out_path(c).exists()
    ]
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as pool:
        for future in as_completed([pool.submit(_extract, j) for j in jobs]):
            future.result()
    log(f"INES pronto: {len(list(OUT.glob('*.npz')))} arquivos de pontos em {OUT}")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
