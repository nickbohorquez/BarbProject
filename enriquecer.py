"""Completa la descripción y el enlace de cada película usando TMDB.

Se ejecuta solo en tu PC. El token se lee de la variable de entorno
TMDB_TOKEN para que nunca quede escrito en el repositorio.
Solo usa la biblioteca estándar: no hay que instalar nada.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://api.themoviedb.org/3"
# La ruta se calcula desde este archivo, así funciona desde cualquier carpeta
RUTA = Path(__file__).with_name("peliculas.json")


def consultar(ruta, token, **parametros):
    """Hace una petición GET a TMDB y devuelve la respuesta como diccionario."""
    url = f"{API}{ruta}?{urllib.parse.urlencode(parametros)}"
    peticion = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(peticion, timeout=15) as respuesta:
        return json.load(respuesta)


def main():
    token = os.environ.get("TMDB_TOKEN", "").strip()
    if not token:
        sys.exit("Falta la variable de entorno TMDB_TOKEN.")

    # utf-8-sig tolera la marca invisible que agregan algunos editores de Windows
    peliculas = json.loads(RUTA.read_text(encoding="utf-8-sig"))

    for peli in peliculas:
        try:
            # "busqueda" es el título en inglés; si falta, se usa el título
            resultados = consultar(
                "/search/movie", token,
                query=peli.get("busqueda") or peli["titulo"],
                year=peli["anio"], language="es-MX",
            )["results"]
            if not resultados:
                print("SIN RESULTADOS:", peli["titulo"])
                continue

            mejor = resultados[0]  # revisa en la salida que sea la correcta
            print(f'{peli["titulo"]}  ->  {mejor["title"]} ({mejor.get("release_date", "?")[:4]})')

            # No pisa las descripciones que ya hayas escrito a mano
            peli["descripcion"] = peli.get("descripcion") or mejor.get("overview", "")

            # Página con las plataformas disponibles en Colombia (datos de JustWatch)
            paises = consultar(f'/movie/{mejor["id"]}/watch/providers', token)["results"]
            peli["enlace"] = paises.get("CO", {}).get("link", "") or peli.get("enlace", "")
        except urllib.error.HTTPError as error:
            if error.code == 401:
                sys.exit("Token rechazado: usa el 'token de acceso de lectura', el largo.")
            print(f'ERROR {error.code} en {peli["titulo"]}')
        except urllib.error.URLError as error:
            print(f'Sin conexión para {peli["titulo"]}: {error.reason}')

    # Se escribe al final, con tildes legibles
    RUTA.write_text(json.dumps(peliculas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Listo: peliculas.json actualizado.")


if __name__ == "__main__":
    main()
