# Davi — Animation Studio (GitHub Actions)

Este projeto substitui a animação SVG simples por uma estrutura inspirada no **Claude Animation Studio**: renderização quadro a quadro em Chromium, cenas desenhadas em canvas, trilha e narração combinadas, formato vertical 9:16 e saída MP4.

## Como gerar no GitHub

1. Extraia o ZIP e envie **todo o conteúdo** para a raiz do repositório (incluindo `.github` e `engine`).
2. Faça commit e abra **Actions**.
3. Selecione **Renderizar animação de Davi** → **Run workflow**.
4. Ao terminar, abra a execução e baixe `davi-animacao-claude-style`.

## O que muda em relação ao projeto anterior

- Não é mais uma única ilustração SVG com zoom: há cinco momentos visuais e composição desenhada por código.
- A timeline está centralizada em `score.js`; a duração, formato, marcadores e legendas ficam definidos em um único lugar.
- O render usa o motor de quadros do Animation Studio (Chromium headless + FFmpeg).
- A narração em português é gerada por Edge TTS e mixada com uma trilha instrumental original.
- Saída vertical 1080 × 1920, 30 fps, aproximadamente 30 segundos.

## Ajustes rápidos

- Texto narrado: `scripts/generate_audio.py`.
- Duração, capítulos e legendas: `score.js`.
- Arte e animação: `film.js`.
- Workflow: `.github/workflows/render.yml`.

## Requisitos no GitHub Actions

Node.js 22, Python 3.12, Chromium, FFmpeg e acesso à internet para o Edge TTS.

## Observação

O motor do Claude Animation Studio foi incluído como código de engine, mantendo seus arquivos de suporte. O filme de Davi foi refeito como projeto independente sobre esse motor; não é uma cópia de nenhum dos filmes de demonstração.
