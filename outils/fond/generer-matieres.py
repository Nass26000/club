#!/usr/bin/env python3
"""
Dessine les deux « matières » du design system (D113), par le calcul :
  - aurore.webp  : le faisceau turquoise et l'arc violet du haut des écrans ;
  - pelouse.webp : un carreau d'herbe qui se répète sans couture.

Aucune capture ni image extérieure. À relancer seulement pour les redessiner :
    python3 outils/fond/generer-matieres.py   (demande numpy et Pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image

SORTIE = Path(__file__).resolve().parents[2] / "src/app/design/matieres"


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def aurore(l=900, h=440):
    # Calculée en grand, enregistrée en moitié : des dégradés, rien de net à perdre.
    y, x = np.mgrid[0:h, 0:l].astype(np.float64)
    rvb = np.zeros((h, l, 3))

    # Le faisceau : un axe en biais, du haut (vert d'eau) vers le milieu (cyan, puis bleu).
    ax, ay, bx, by = 668.0, -60.0, 400.0, 215.0
    dx, dy = bx - ax, by - ay
    long = np.hypot(dx, dy)
    t = ((x - ax) * dx + (y - ay) * dy) / long**2
    ecart = ((x - ax) * dy - (y - ay) * dx) / long
    largeur = 50 * (1 - 0.35 * np.clip(t, 0, 1.2))
    force = np.exp(-((ecart / largeur) ** 2)) * (1 - lisse(0.30, 1.18, t)) * lisse(-0.5, 0.15, t)
    voile = np.exp(-((ecart / (largeur * 2.6)) ** 2)) * (1 - lisse(0.1, 1.45, t)) * 0.30
    vert, cyan, bleu = np.array([40, 205, 120.0]), np.array([0, 222, 226.0]), np.array([0, 92, 190.0])
    m1, m2 = lisse(0.0, 0.42, t)[..., None], lisse(0.5, 1.05, t)[..., None]
    teinte = (vert * (1 - m1) + cyan * m1) * (1 - m2) + bleu * m2
    rvb += teinte * (force * 0.78 + voile)[..., None]

    # L'arc : un grand cercle dont on ne voit que le bord du haut, net dessous, fondu dessus.
    cx, cy, r = 800.0, 1010.0, 795.0
    d = np.hypot(x - cx, y - cy) - r
    dehors = np.where(d >= 0, np.exp(-d / 46.0), np.exp(d / 3.2))
    halo = np.where(d >= 0, np.exp(-d / 130.0), np.exp(d / 26.0)) * 0.42
    cote = lisse(470, 880, x)
    arc = (dehors * 0.95 + halo) * cote
    violet, magenta = np.array([112, 22, 232.0]), np.array([214, 40, 246.0])
    m = (lisse(640, 900, x) * np.exp(-np.abs(d) / 40))[..., None]
    rvb += (violet * (1 - m) + magenta * m) * arc[..., None]

    # Un peu de grain : sans lui, un dégradé sombre se voit en bandes.
    rvb += np.random.default_rng(11).normal(0, 0.9, (h, l, 1))
    fondu = (1 - lisse(h * 0.66, h * 0.98, y))[..., None]
    rvb = np.clip(rvb * fondu, 0, 255)
    alpha = np.clip(rvb.max(axis=2), 0, 255)
    plein = rvb / np.maximum(alpha, 1)[..., None] * 255
    image = np.dstack([np.clip(plein, 0, 255), alpha]).astype(np.uint8)
    # La transparence sans perte : comprimée, elle faisait des marches dans la lumière.
    Image.fromarray(image).resize((l // 2, h // 2), Image.LANCZOS).save(
        SORTIE / "aurore.webp", quality=72, alpha_quality=100, method=6
    )


def pelouse(n=256):
    hasard = np.random.default_rng(7)

    def flou(a, sx, sy):
        fx, fy = np.fft.fftfreq(n)[None, :], np.fft.fftfreq(n)[:, None]
        g = np.exp(-2 * np.pi**2 * ((fx * sx) ** 2 + (fy * sy) ** 2))
        b = np.real(np.fft.ifft2(np.fft.fft2(a) * g))
        return (b - b.mean()) / b.std()

    brins = flou(hasard.normal(size=(n, n)), 0.7, 2.4)
    touffes = flou(hasard.normal(size=(n, n)), 5, 7)
    nappes = flou(hasard.normal(size=(n, n)), 26, 26)
    v = 1 + 0.17 * brins + 0.09 * touffes + 0.07 * nappes
    base = np.array([24, 92, 14.0])
    image = base * v[..., None]
    image[..., 0] += 5 * np.clip(brins, 0, 3)
    Image.fromarray(np.clip(image, 0, 255).astype(np.uint8)).save(
        SORTIE / "pelouse.webp", quality=55, method=6
    )


SORTIE.mkdir(parents=True, exist_ok=True)
aurore()
pelouse()
