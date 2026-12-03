"""Gera as poses do mascote em img/mascote/*.webp a partir de ../mascote/*.png.

Uso (na pasta novo-portal):  python scripts/gerar-mascote.py
Duas das imagens trazem duas poses lado a lado; o corte é feito na coluna
mais vazia (menos pixels visíveis) do meio da imagem.
"""
import pathlib
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
ORIGEM = RAIZ.parent / 'mascote'
DESTINO = RAIZ / 'img' / 'mascote'
ALTURA_MAX = 1000

# nome da pose -> (arquivo, parte: 'inteira' | 'esquerda' | 'direita')
POSES = {
    'apontando': ('avatar coper5.png', 'inteira'),
    'relogio': ('avatar coper3.png', 'inteira'),
    'bracos-cruzados': ('avatar coper2.png', 'esquerda'),
    'acenando': ('avatar coper2.png', 'direita'),
    'aplaudindo': ('avatar coper4.png', 'esquerda'),
    'joinha': ('avatar coper4.png', 'direita'),
}


def coluna_vazia(im):
    """Coluna com menos pixels visíveis entre 35% e 65% da largura."""
    alfa = im.getchannel('A')
    w, h = im.size
    px = alfa.load()
    melhor, menor = w // 2, None
    for x in range(int(w * .35), int(w * .65)):
        soma = sum(1 for y in range(0, h, 4) if px[x, y] > 20)
        if menor is None or soma < menor:
            melhor, menor = x, soma
    return melhor


def main():
    DESTINO.mkdir(parents=True, exist_ok=True)
    for nome, (arquivo, parte) in POSES.items():
        im = Image.open(ORIGEM / arquivo).convert('RGBA')
        if parte != 'inteira':
            x = coluna_vazia(im)
            im = im.crop((0, 0, x, im.height) if parte == 'esquerda' else (x, 0, im.width, im.height))
        im = im.crop(im.getchannel('A').getbbox())
        if im.height > ALTURA_MAX:
            im = im.resize((round(im.width * ALTURA_MAX / im.height), ALTURA_MAX), Image.LANCZOS)
        saida = DESTINO / f'{nome}.webp'
        im.save(saida, 'WEBP', quality=82, method=6)
        print(f'{saida.name}: {im.size}, {saida.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
