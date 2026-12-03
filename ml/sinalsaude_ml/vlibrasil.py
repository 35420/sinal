"""V-LIBRASIL (UFPE): baixa só os sinais de saúde e extrai os pontos.

Base: Rodrigues, A. J. "V-LIBRASIL: Uma base de dados com sinais na Língua Brasileira
de Sinais (Libras)". Dissertação de mestrado, UFPE, 2021. Portal: libras.cin.ufpe.br.
Condições dos autores: uso em pesquisa e ensino; não redistribuir sem permissão.
Por isso: os vídeos e os pontos ficam só no disco E:, e o modelo treinado com eles
NÃO vai para o app publicado até os autores autorizarem (pedido feito em 2026-12-01).

Os sinais escolhidos estão em ml/vlibrasil_saude.txt. Os endereços dos vídeos vêm
do annotations.csv (lista de metadados) salvo em E:/sinalsaude-data/vlibrasil/.
Os vídeos são baixados do servidor ORIGINAL da UFPE.

Uso (pode parar e rodar de novo: pula o que já foi feito):

    ml/.venv/Scripts/python -m sinalsaude_ml.vlibrasil          # baixa e extrai
    ml/.venv/Scripts/python -m sinalsaude_ml.vlibrasil --check  # só testa o site

Saída: 0 = tudo pronto; 2 = site da UFPE fora do ar (tente mais tarde).
"""

from __future__ import annotations

import csv
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data"))
BASE = DATA / "vlibrasil"
VIDEOS, OUT = BASE / "videos", DATA / "vlibrasil-landmarks"
ANNOTATIONS = BASE / "annotations.csv"
LOG = BASE / "pipeline.log"
SIGN_LIST = Path(__file__).resolve().parents[1] / "vlibrasil_saude.txt"
HOST = "https://libras.cin.ufpe.br/storage/videos/"
USER_AGENT = "sinalsaude-ml/1.0 (pesquisa, uso local)"
# Mesma taxa usada na MINDS e no app: ~15 quadros por segundo.
TARGET_FPS = 15.0


def log(message: str) -> None:
    line = f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}"
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def wanted_signs() -> list[str]:
    lines = SIGN_LIST.read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip() and not line.startswith("#")]


def rows() -> list[dict]:
    """Vídeos dos sinais escolhidos (nome do sinal, articulador, arquivo no servidor)."""
    signs = set(wanted_signs())
    with ANNOTATIONS.open(encoding="utf-8-sig", newline="") as f:
        out = [r for r in csv.DictReader(f) if r["class"] in signs]
    for r in out:
        if not r["url_download"].startswith(HOST) or "/" in r["video_id"] or "\\" in r["video_id"]:
            raise ValueError(f"endereço inesperado: {r['url_download']}")
    return out


def site_up() -> bool:
    request = urllib.request.Request(
        HOST + rows()[0]["video_id"], headers={"User-Agent": USER_AGENT, "Range": "bytes=0-1023"}
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status in (200, 206)
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def download(row: dict) -> Path:
    target = VIDEOS / row["video_id"]
    if target.exists() and target.stat().st_size > 0:
        return target
    part = target.with_suffix(".part")
    request = urllib.request.Request(row["url_download"], headers={"User-Agent": USER_AGENT})
    for attempt in range(1, 4):
        try:
            with urllib.request.urlopen(request, timeout=120) as response, part.open("wb") as f:
                while chunk := response.read(1 << 20):
                    f.write(chunk)
            with part.open("rb") as f:
                if f.read(12)[4:8] != b"ftyp":  # todo .mp4 começa com a caixa "ftyp"
                    raise ValueError("o arquivo baixado não é um vídeo mp4")
            part.replace(target)
            return target
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
            log(f"  falhou ({attempt}/3) {row['video_name']}: {error}")
            time.sleep(5 * attempt)
    part.unlink(missing_ok=True)
    raise RuntimeError(f"não baixou: {row['video_name']}")


def out_path(row: dict) -> Path:
    return OUT / (Path(row["video_name"]).stem.replace(" ", "_") + ".npz")


def _extract(args: tuple[str, str, str, str, str]) -> str:
    import cv2

    from .landmarks import extract_video  # importa o MediaPipe dentro do processo filho

    video, out, sign, signer, source = args
    capture = cv2.VideoCapture(video)
    fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
    capture.release()
    data = extract_video(Path(video), stride=max(1, round(fps / TARGET_FPS)))
    np.savez_compressed(out, **data, sign=sign, repetition=1, signer=signer, source=source)
    return out


def main(argv: list[str]) -> int:
    if not ANNOTATIONS.exists():
        log(f"falta {ANNOTATIONS}")
        return 1
    if not site_up():
        log("site da UFPE fora do ar (libras.cin.ufpe.br). Tente mais tarde.")
        return 2
    if "--check" in argv:
        log("site da UFPE no ar.")
        return 0

    todo = rows()
    log(f"{len(todo)} vídeos de {len(wanted_signs())} sinais")
    VIDEOS.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    failed = 0
    with ThreadPoolExecutor(4) as pool:
        futures = {pool.submit(download, r): r for r in todo}
        for i, future in enumerate(as_completed(futures), 1):
            try:
                future.result()
            except RuntimeError as error:
                failed += 1
                log(str(error))
            if i % 25 == 0:
                log(f"  baixados {i}/{len(todo)}")
    size = sum(p.stat().st_size for p in VIDEOS.glob("*.mp4")) / 1e9
    log(f"download: {len(todo) - failed} ok, {failed} falharam, {size:.2f} GB")

    jobs = [
        (str(VIDEOS / r["video_id"]), str(out_path(r)), r["class"], r["user_id"], r["video_id"])
        for r in todo
        if (VIDEOS / r["video_id"]).exists() and not out_path(r).exists()
    ]
    workers = max(1, (os.cpu_count() or 2) - 2)
    with ProcessPoolExecutor(workers) as pool:
        futures = [pool.submit(_extract, job) for job in jobs]
        for i, future in enumerate(as_completed(futures), 1):
            try:
                future.result()
            except Exception as error:  # um vídeo ruim não para o resto
                failed += 1
                log(f"  erro ao extrair: {error}")
            if i % 25 == 0:
                log(f"  pontos {i}/{len(jobs)}")
    log(f"pronto: {len(list(OUT.glob('*.npz')))} arquivos de pontos em {OUT}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
