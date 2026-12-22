
name: Renderizar animação de Davi

on:
  workflow_dispatch:

permissions:
  contents: read

jobs:
  render:
    runs-on: ubuntu-latest
    timeout-minutes: 45

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"

      - name: Instalar ferramentas
        run: |
          sudo apt-get update
          sudo apt-get install -y ffmpeg chromium
          python -m pip install --upgrade pip
          pip install -r requirements.txt

      - name: Verificar ferramentas
        run: |
          which chromium
          chromium --version
          ffmpeg -version
          node --version

      - name: Gerar áudio
        run: |
          python scripts/generate_audio.py
          node song.js

      - name: Renderizar quadros
        env:
          CHROME_PATH: /usr/bin/chromium
        run: node engine/render.js video

      - name: Conferir vídeo silencioso
        run: |
          echo "Arquivos encontrados:"
          find out -maxdepth 2 -type f -print
          test -f out/video.mp4

      - name: Montar MP4
        env:
          CHROME_PATH: /usr/bin/chromium
        run: node engine/render.js mux davi-menino-pastor

      - name: Conferir vídeo final
        run: |
          echo "Arquivos MP4:"
          find out -type f -iname "*.mp4" -print
          test -f out/davi-menino-pastor.mp4
          ffprobe -v error -show_entries format=duration \
            -of default=noprint_wrappers=1 out/davi-menino-pastor.mp4

      - name: Verificar sincronização
        env:
          CHROME_PATH: /usr/bin/chromium
        run: node engine/render.js verify davi-menino-pastor --allow-unclear

      - name: Publicar artefatos
        uses: actions/upload-artifact@v4
        with:
          name: davi-animacao-claude-style
          path: out/davi-menino-pastor.mp4
          if-no-files-found: error
          retention-days: 14
