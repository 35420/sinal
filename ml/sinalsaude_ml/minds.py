"""MINDS-Libras: baixa, confere, extrai os pontos e apaga os vídeos, uma pessoa por vez.

Base: Almeida, Rezende, Almeida, Toffolo, Guimarães. MINDS-Libras Dataset (2019),
Zenodo, DOI 10.5281/zenodo.2667329, licença CC BY 4.0.

Uso (pode parar e rodar de novo: pula o que já foi feito):

    ml/.venv/Scripts/python -m sinalsaude_ml.minds            # todas as pessoas
    ml/.venv/Scripts/python -m sinalsaude_ml.minds 07 01      # só algumas

Pastas (fora do projeto, no disco E:):
    E:/sinalsaude-data/minds-raw/        zips (apagados depois de processar)
    E:/sinalsaude-data/minds-tmp/        vídeos extraídos (apagados depois)
    E:/sinalsaude-data/minds-landmarks/  pontos (.npz), ~100 MB no total
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import struct
import sys
import time
import unicodedata
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path

import numpy as np

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data"))
RAW, TMP, OUT = DATA / "minds-raw", DATA / "minds-tmp", DATA / "minds-landmarks"
# Um vídeo de cada sinal desta pessoa fica guardado para o teste ponta a ponta do app.
SAMPLES, SAMPLE_SIGNER = DATA / "minds-sample-videos", "07"
LOG = DATA / "minds-pipeline.log"
API = "https://zenodo.org/api/records/2667329/files/{key}/content"

# Tamanhos e MD5 da API do Zenodo (conferidos em 27/11/2026).
FILES = {
    "01": (4430252522, "0259b309d2d5472f20d9842547d94a8c"),
    "02": (4667467406, "e2b8673264ba7fca4cfc071654a099e8"),
    "03": (3709525923, "18996a6bdc404e98a854bfd8a39d0268"),
    "04": (5140642550, "f244c4b3fbc99854b84d3e1c166c9361"),
    "05": (5557231873, "0382984d3bd6b04d1120aebc3e6d637b"),
    "06": (6534136045, "d530e828ab775046f9e1d0938525ab3f"),
    "07": (2531938069, "8e885f5cb6823744a583f206e4d2051c"),
    "08": (5190006794, "635bd029bb1fd59a2a787b8b35e7645a"),
    "09": (5593529653, "07012d697449efccf53783fcc4394a95"),
    "10": (4676002860, "d6012f3e49e95d0cef7f6ec888743baa"),
    "11": (8390328884, "a4653a029f7d4ea90ca4745d8390e133"),
    "12": (8373369418, "fff0716f21025cf8a3739c7e61d70db8"),
}

# Os 20 sinais (nome usado no app, em português).
SIGNS = [
    "Acontecer", "Aluno", "Amarelo", "América", "Aproveitar", "Bala", "Banco", "Banheiro",
    "Barulho", "Cinco", "Conhecer", "Espelho", "Esquina", "Filho", "Maçã", "Medo", "Ruim",
    "Sapo", "Vacina", "Vontade",
]


def log(message: str) -> None:
    line = f"{time.strftime('%Y-%m-%d %H:%M:%S')} {message}"
    print(line, flush=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def _plain(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", text) if unicodedata.category(c) != "Mn").lower()


PLAIN_SIGNS = {_plain(s): s for s in SIGNS}


def parse_video_name(path: Path) -> tuple[str, int] | None:
    """Descobre o sinal e a repetição pelo nome do arquivo (ex.: '...Acontecer...3.mp4').

    O nome do sinal é procurado sem acento e sem diferença de maiúsculas; a
    repetição é o último número do nome. Retorna None se o sinal não for achado.
    """
    stem = _plain(path.stem)
    found = [name for plain, name in PLAIN_SIGNS.items() if plain in stem]
    if len(found) != 1:
        return None
    numbers = re.findall(r"\d+", stem)
    repetition = int(numbers[-1]) if numbers else 0
    return found[0], repetition


def md5_of(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(8 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(signer: str) -> Path:
    size, md5 = FILES[signer]
    RAW.mkdir(parents=True, exist_ok=True)
    final = RAW / f"Sinalizador{signer}.zip"
    checked = final.with_suffix(".md5ok")
    if final.exists() and final.stat().st_size == size:
        # Baixado antes (por este script ou em paralelo): confere o MD5 uma vez.
        if not checked.exists():
            got = md5_of(final)
            if got != md5:
                final.unlink()
                raise RuntimeError(f"[{signer}] MD5 não confere ({got}); arquivo apagado")
            checked.write_text(md5, encoding="utf-8")
            log(f"[{signer}] arquivo já baixado; MD5 ok")
        return final
    part = final.with_suffix(".zip.part")
    if final.exists() and not part.exists():
        final.rename(part)  # arquivo incompleto de uma execução antiga: continua dele
    for attempt in range(1, 21):
        have = part.stat().st_size if part.exists() else 0
        if have >= size:
            break
        request = urllib.request.Request(API.format(key=final.name), headers={"Range": f"bytes={have}-"})
        try:
            with urllib.request.urlopen(request, timeout=60) as response, part.open("ab") as f:
                if have and response.status != 206:
                    raise RuntimeError("servidor não aceitou continuar o download")
                shutil.copyfileobj(response, f, 8 * 1024 * 1024)
        except Exception as error:  # rede instável: tenta de novo, continuando
            log(f"[{signer}] download falhou (tentativa {attempt}): {error}")
            time.sleep(min(60, 5 * attempt))
    if part.stat().st_size != size:
        raise RuntimeError(f"[{signer}] tamanho errado: {part.stat().st_size} != {size}")
    got = md5_of(part)
    if got != md5:
        part.unlink()
        raise RuntimeError(f"[{signer}] MD5 não confere ({got}); arquivo apagado")
    part.rename(final)
    checked.write_text(md5, encoding="utf-8")
    log(f"[{signer}] baixado e conferido (MD5 ok)")
    return final


def _process_one(args: tuple[str, str, str, int, str]) -> dict:
    from .landmarks import extract_video  # importa o MediaPipe dentro do processo filho

    video, out, sign, repetition, signer = args
    started = time.perf_counter()
    data = extract_video(Path(video))
    np.savez_compressed(out, **data, sign=sign, repetition=repetition, signer=signer, source=Path(video).name)
    frames = int(data["pose"].shape[0])
    return {"video": Path(video).name, "sign": sign, "repetition": repetition, "frames": frames,
            "seconds": round(time.perf_counter() - started, 1)}


def repair_offsets(z: zipfile.ZipFile, path: Path) -> int:
    """Conserta as posições dos arquivos em zips de mais de 4 GB feitos no macOS.

    Nesses zips, a posição do índice central passa de 4 GB sem a extensão ZIP64 e
    "dá a volta" nos 32 bits. O Python então acha que há 4 GB de dados antes do zip
    e soma 4 GB a todas as posições. Aqui, para cada arquivo cujo cabeçalho não está
    onde deveria, procuramos o cabeçalho certo (mesmo nome) a ±4 GB e ±8 GB.
    """
    fixed = 0
    with path.open("rb") as f:
        for info in z.infolist():
            f.seek(info.header_offset)
            if f.read(4) == b"PK":
                continue
            for k in (-1, -2, 1, 2):
                offset = info.header_offset + k * 2**32
                if offset < 0:
                    continue
                f.seek(offset)
                head = f.read(30)
                if head[:4] != b"PK":
                    continue
                name_length = struct.unpack("<H", head[26:28])[0]
                if f.read(name_length).decode("utf-8", "replace") == info.filename:
                    info.header_offset = offset
                    fixed += 1
                    break
    if fixed:
        # O Python calculou onde cada arquivo termina com as posições erradas; refaz
        # com as certas (fim = início do próximo cabeçalho), para a checagem de
        # sobreposição continuar valendo.
        infos = sorted(z.infolist(), key=lambda i: i.header_offset)
        ends = [i.header_offset for i in infos[1:]] + [None]
        for info, end in zip(infos, ends):
            info._end_offset = end
    return fixed


def process(signer: str, archive: Path, workers: int) -> None:
    done = OUT / f"Sinalizador{signer}" / "DONE"
    if done.exists():
        log(f"[{signer}] já processado")
        return
    folder = TMP / f"Sinalizador{signer}"
    if folder.exists():
        shutil.rmtree(folder)
    with zipfile.ZipFile(archive) as z:
        repaired = repair_offsets(z, archive)
        if repaired:
            log(f"[{signer}] zip com posições erradas (>4 GB, macOS): {repaired} consertadas")
        # Ignora a pasta __MACOSX e os arquivos "._…" (lixo do macOS, também com .mp4).
        members = [m for m in z.namelist() if "__MACOSX" not in m and not Path(m).name.startswith("._")]
        z.extractall(folder, members=members)
    videos = sorted(
        p for p in folder.rglob("*")
        if p.suffix.lower() in {".mp4", ".avi", ".mov", ".mkv"} and not p.name.startswith("._")
    )
    target = OUT / f"Sinalizador{signer}"
    target.mkdir(parents=True, exist_ok=True)
    jobs, skipped = [], []
    for video in videos:
        parsed = parse_video_name(video)
        if parsed is None:
            skipped.append(video.name)
            continue
        sign, repetition = parsed
        out = target / f"{video.stem}.npz"
        if not out.exists():
            jobs.append((str(video), str(out), sign, repetition, signer))
    if skipped:
        log(f"[{signer}] nomes não reconhecidos ({len(skipped)}): {skipped[:5]}")
    log(f"[{signer}] {len(videos)} vídeos, {len(jobs)} para processar, {workers} processos")
    report = []
    with ProcessPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_process_one, job) for job in jobs]
        for i, future in enumerate(as_completed(futures), 1):
            info = future.result()
            report.append(info)
            if i % 10 == 0 or i == len(futures):
                log(f"[{signer}] {i}/{len(futures)} vídeos")
    (target / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    if signer == SAMPLE_SIGNER:
        SAMPLES.mkdir(parents=True, exist_ok=True)
        kept: set[str] = set()
        for video in videos:
            parsed = parse_video_name(video)
            if parsed and parsed[0] not in kept:
                kept.add(parsed[0])
                shutil.copy2(video, SAMPLES / video.name)
        log(f"[{signer}] {len(kept)} vídeos de amostra guardados em {SAMPLES}")
    shutil.rmtree(folder)
    archive.unlink()
    archive.with_suffix(".md5ok").unlink(missing_ok=True)
    done.write_text(time.strftime("%Y-%m-%d %H:%M:%S"), encoding="utf-8")
    log(f"[{signer}] pronto; vídeos e zip apagados")


def main(signers: list[str], parallel_downloads: int = 4) -> None:
    """Baixa até `parallel_downloads` pessoas ao mesmo tempo (o servidor limita a
    velocidade por conexão) e processa cada uma assim que o download termina."""
    from concurrent.futures import ThreadPoolExecutor

    DATA.mkdir(parents=True, exist_ok=True)
    workers = max(1, min(6, (os.cpu_count() or 4) // 2))
    todo = [s for s in signers if not (OUT / f"Sinalizador{s}" / "DONE").exists()]
    log(f"Início: {todo} ({parallel_downloads} downloads ao mesmo tempo)")
    with ThreadPoolExecutor(max_workers=parallel_downloads) as downloads:
        futures = {downloads.submit(download, signer): signer for signer in todo}
        for future in as_completed(futures):
            signer = futures[future]
            try:
                archive = future.result()
            except Exception as error:
                log(f"[{signer}] ERRO no download: {error}")
                continue
            try:
                process(signer, archive, workers)
            except Exception as error:
                log(f"[{signer}] ERRO no processamento: {error}")
    log("Fim")


if __name__ == "__main__":
    args = [a.zfill(2) for a in sys.argv[1:]] or sorted(FILES)
    main(args)
