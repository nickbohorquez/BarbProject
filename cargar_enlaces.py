import json
from pathlib import Path

json_path = Path("peliculas.json")
txt_path = Path("enlaces.txt")

peliculas = json.loads(json_path.read_text(encoding="utf-8"))
por_id = {p["id"]: p for p in peliculas}

actualizados = 0
for linea in txt_path.read_text(encoding="utf-8").splitlines():
    linea = linea.strip()
    if not linea or linea.startswith("#") or "=" not in linea:
        continue
    movie_id, url = [parte.strip() for parte in linea.split("=", 1)]
    if movie_id not in por_id:
        print(f"Aviso: id '{movie_id}' no existe en peliculas.json")
        continue
    por_id[movie_id]["youtube"] = url
    actualizados += 1

json_path.write_text(
    json.dumps(peliculas, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)
print(f"Listo: {actualizados} entradas actualizadas.")