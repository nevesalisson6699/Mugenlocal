# Sprites PNG Plug-and-Play — MUGEN: BATTLEWORLD (v0.3.0-beta)

Este diretório permite substituir qualquer lutador (ou retrato da tela de seleção) por sprites PNG próprios em segundos, **sem alterar código JavaScript** e **sem gerar erros 404** quando um lutador ainda não tem arquivos externos.

## 1. Estrutura de pastas por personagem

Use exatamente o `id` do lutador em `roster/` (`goku`, `naruto`, `hulk`, `salsicha`):

```text
assets/sprites/
├── manifest.json
├── README.md
└── goku/
    ├── portrait.png    # Retrato da tela de seleção e vitória (ex.: 96×108 px)
    ├── sheet.png       # Sprite sheet horizontal/grade com fundo transparente
    └── meta.json       # Configuração dos quadros e animações
```

## 2. Exemplo de `meta.json`

```json
{
  "frameW": 64,
  "frameH": 64,
  "anchorY": 60,
  "scale": 2.2,
  "animations": {
    "idle":    { "row": 0, "frames": 4, "fps": 8,  "loop": true  },
    "walk":    { "row": 1, "frames": 6, "fps": 12, "loop": true  },
    "jump":    { "row": 2, "frames": 2, "fps": 8,  "loop": false },
    "crouch":  { "row": 3, "frames": 1, "fps": 6,  "loop": true  },
    "light":   { "row": 4, "frames": 3, "fps": 14, "loop": false },
    "heavy":   { "row": 5, "frames": 4, "fps": 12, "loop": false },
    "special": { "row": 6, "frames": 4, "fps": 12, "loop": false },
    "super":   { "row": 7, "frames": 4, "fps": 12, "loop": false },
    "block":   { "row": 8, "frames": 1, "fps": 6,  "loop": true  },
    "hit":     { "row": 9, "frames": 2, "fps": 10, "loop": false },
    "ko":      { "row": 10, "frames": 2, "fps": 6, "loop": false }
  }
}
```

### Campos
- `frameW` / `frameH`: largura e altura (em pixels) de cada quadro na `sheet.png`.
- `anchorY`: linha (em pixels dentro do quadro) que encosta no chão da arena. Se omitido, usa `frameH`.
- `scale`: escala em unidades de mundo (padrão `2.4`).
- `animations`: cada animação aponta para uma linha (`row`, começando em `0`), número de quadros (`frames`), velocidade (`fps`) e repetição (`loop`).

## 3. Registrando no `manifest.json`

Para ativar um personagem, registre seu `id` em `assets/sprites/manifest.json`:

```json
{
  "version": 1,
  "fighters": {
    "goku": {
      "portrait": true,
      "sheet": true,
      "meta": true
    }
  }
}
```

- Se quiser trocar **só o retrato**, use `"portrait": true, "sheet": false, "meta": false`.
- Enquanto um lutador não estiver no `manifest.json`, o jogo **não faz requisição HTTP** para a pasta dele (zero 404) e usa automaticamente os sprites pixel art 16-bit integrados em `engine/charArt.js`.
- O motor aplica **espelhamento horizontal automático** quando o lutador vira para a esquerda, **flash branco sólido de 2 frames** no impacto e **pós-imagem pixelada** no dash/especial.
