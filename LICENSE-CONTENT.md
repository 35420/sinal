# Licença do conteúdo

O **código** do SinalSaúde usa a licença MIT (arquivo `LICENSE`).
O **conteúdo** tem regras próprias:

## Pictogramas (`public/pictograms/`)

Pictogramas: Sergio Palao. Origem: ARASAAC (arasaac.org). Licença: CC BY-NC-SA.
Propriedade: Governo de Aragão.

- Uso **não comercial**.
- É preciso dar **atribuição** (o texto acima).
- Obras derivadas usam a **mesma licença** (CC BY-NC-SA).

## Textos de saúde (`src/content/*.json`)

Licença CC BY-NC-SA 4.0, para ficarem compatíveis com os pictogramas.
Todos os itens estão com `review: "pending"`: **aguardam revisão de profissional de saúde**.

## Vídeos em Libras (`public/videos/`)

Ainda não existem. Cada vídeo só entra no projeto com autorização escrita de quem
sinalizou e revisão por pessoas surdas, com o registro em `video.signer` e
`video.reviewedBy`. É proibido usar vídeo gerado por IA ou copiado sem permissão.

## Modelo de sinais (`public/models/libras_signs.onnx`)

Treinado com a base MINDS-Libras: Almeida, S. G. M.; Rezende, T. M.; Almeida, G. T. B.; Toffolo, A. C. R.;
Guimarães, F. G. _MINDS-Libras Dataset_. Zenodo, 2019. DOI 10.5281/zenodo.2667329. Licença CC BY 4.0.

## Modelo de 187 sinais (`public/models/teste/libras_signs.onnx`)

Licença **CC BY-NC-SA 4.0**: uso não comercial, com crédito e a mesma licença. Treinado com:

- MINDS-Libras (crédito acima), CC BY 4.0;
- Libras SignBank, Universidade Federal de Santa Catarina (signbank.libras.ufsc.br), CC BY-NC-SA 4.0;
- Dicionário da Língua Brasileira de Sinais, INES, de Guilherme de Azambuja Lira e Tanya Amara Felipe de Souza;
  organização Acessibilidade Brasil. Licença CC BY-NC-SA 4.0.

Nenhum vídeo, imagem ou ponto do INES ou do SignBank está neste repositório.

## Modelo do alfabeto (`public/models/teste/libras_alphabet.onnx`)

Treinado com "Brazilian Sign Language - Alphabet Landmarks", de gabiru420 (Kaggle, MIT), e "Libras - Brazilian Sign
Language", de Gabriel Braga (Kaggle, ODbL).

## Modelo de pontos do corpo (`public/models/holistic_landmarker.task`)

MediaPipe Holistic Landmarker, do Google, licença Apache 2.0.

## Fotos das mãos do alfabeto (`public/alphabet/`)

Gabriel Braga, "Libras - Brazilian Sign Language" (Kaggle, gabrielbraga2536/libras-brazilian-sign-language),
licença ODbL. Recortadas e com fundo branco. Mudanças nelas seguem a mesma licença.

## Fonte

Atkinson Hyperlegible, do Braille Institute, licença SIL Open Font License 1.1
(pacote `@fontsource/atkinson-hyperlegible`).
