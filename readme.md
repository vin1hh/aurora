# Aurora

O conteúdo do diretório `www` do pacote fica na raiz do site.

A cada atualização, incremente o número da build em um nível (`0.2` → `0.3` → `0.4`). Mantenha o selo no cabeçalho de `index.html` e use a mesma versão em `cacheName` de `sw.js` para renovar os arquivos disponíveis offline.

## Ícone

A arte original está em `assets/aurora-icon.png`. Os PNGs públicos usam um recorte central que remove os cantos brancos da imagem. Para recriá-los com o ImageMagick:

```sh
for size in 96 192 512; do
  convert assets/aurora-icon.png -gravity center -crop 1024x1024+0+0 +repage \
    -filter Lanczos -resize "${size}x${size}" -strip "PNG24:icon-${size}.png"
done
```

Ao mudar a arte de instalação, atualize também a versão `?v=` nas referências em `manifest.json`, `index.html` e `sw.js`.
