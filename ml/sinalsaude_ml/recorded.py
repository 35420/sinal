"""Exemplos gravados no app (modo "gravar exemplos" do APK de teste).

O app exporta um .json com os PONTOS (nunca imagem) de pessoas fazendo sinais.
Coloque os arquivos recebidos em E:/sinalsaude-data/gravados/ e rode o treino
(test_model.py): cada pessoa (código P1, P2…) entra como mais uma pessoa.

Formato: {"versao": 1, "exemplos": [{"pessoa", "sinal", "aspect", "quando",
"quadros": [{"pose": [[x,y,z,v]×33] | null, "leftHand": [[x,y,z]×21] | null,
"rightHand": [[x,y,z]×21] | null}]}]} — o mesmo formato de quadro de preprocess.py.

    ml/.venv/Scripts/python -m sinalsaude_ml.recorded   # resumo do que chegou
"""

from __future__ import annotations

import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

DATA = Path(os.environ.get("SINALSAUDE_DATA", "E:/sinalsaude-data"))
FOLDER = DATA / "gravados"
CODE = re.compile(r"^[A-Z0-9-]{1,12}$")


def _points(value, size: int, width: int):
    """Confere o formato de uma lista de pontos; devolve None se vazia ou errada."""
    if not isinstance(value, list) or len(value) != size:
        return None
    if not all(isinstance(p, list) and len(p) == width and all(isinstance(v, (int, float)) for v in p) for p in value):
        return None
    return value


def load() -> list[dict]:
    """Todos os exemplos válidos: {"pessoa", "sinal", "aspect", "frames"}. Ignora o que estiver fora do formato."""
    out, seen = [], set()
    for path in sorted(FOLDER.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            print(f"ignorado (não é JSON): {path.name}", file=sys.stderr)
            continue
        for ex in data.get("exemplos", []) if isinstance(data, dict) else []:
            if not isinstance(ex, dict):
                continue
            person, sign, aspect = str(ex.get("pessoa", "")).upper(), ex.get("sinal"), ex.get("aspect")
            key = (person, sign, ex.get("quando"))
            if key in seen or not CODE.match(person) or not isinstance(sign, str) or not isinstance(aspect, (int, float)):
                continue
            seen.add(key)  # o mesmo exemplo enviado duas vezes conta uma vez
            frames = [
                {
                    "pose": _points(q.get("pose"), 33, 4),
                    "leftHand": _points(q.get("leftHand"), 21, 3),
                    "rightHand": _points(q.get("rightHand"), 21, 3),
                }
                for q in ex.get("quadros", [])
                if isinstance(q, dict)
            ]
            if len(frames) >= 8:
                out.append({"pessoa": person, "sinal": sign, "aspect": float(aspect), "frames": frames})
    return out


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    examples = load()
    people = Counter(e["pessoa"] for e in examples)
    signs = Counter(e["sinal"] for e in examples)
    print(f"{len(examples)} exemplos de {len(people)} pessoas em {FOLDER}")
    print("por pessoa:", dict(people))
    print("sinais com mais exemplos:", signs.most_common(10))
