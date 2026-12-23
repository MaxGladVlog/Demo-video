# From words to worlds

[Смотреть демо 1080p60](demo-video.mp4) · [Прямой файл MP4](https://raw.githubusercontent.com/MaxGladVlog/Demo-video/main/demo-video.mp4)

25-секундный ролик 3840×2160, 60 FPS, 120 BPM. Сцены анимируются в HTML/Canvas, кадры снимает Chrome, видео собирает FFmpeg.

## Рендер

Нужны Python 3.10+ и Google Chrome.

```bash
pip install -r requirements.txt
python tools/render.py --workers 7            # весь ролик, dist/film_4k60.mp4
python tools/render.py --scale 1 --workers 7  # версия 1080p, dist/film_1080p60.mp4
python tools/render.py --keep --workers 7     # продолжить прерванный рендер
python tools/render.py --frames 600,960       # отдельные кадры в build/stills
```

Каждый кадр усредняется из 1–28 снимков, это даёт смаз движения. С `--still` смаз отключается.

## Что где менять

- `comp/config.js`: текст запроса, титр, финальная картинка
- `comp/director.js`: сцены, камера, склейки (`CUTS`), слова и цвета сборки (`SHOTS`), материалы (`MATS`)
- `comp/film.js`: интерфейс редактора
- `audio/soundtrack.wav`: готовая дорожка, можно заменить своей (25 с)
- `audio/synth.py`: собирает эту дорожку, нужны FluidSynth и FluidR3_GM.sf2

Своя картинка заменяет только финальный вид: вьюпорт с лесом и последние планы. Падающие детали, смена материалов
и крупные планы текстур привязаны к домику-заглушке (`comp/layers/`), для другой модели их нужно сделать заново.
Анимация титра с буквой «l» работает только для фразы «From words to worlds.».

## Звуки

- Барабаны: [MckSamplePacks](https://github.com/MckAudio/MckSamplePacks), CC0
- Дерево, камень, стекло, клики: [Kenney](https://kenney.nl), CC0
- Инструменты: FluidR3 GM, лицензия MIT
