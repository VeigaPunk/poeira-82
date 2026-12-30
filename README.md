# Poeira 82

Um jogo de corrida com cara de 1982, para Android. Você leva o correio pelo sertão num buggy, ultrapassa para encher o tanque e foge da tempestade de poeira. Sozinho, sem internet, em português ou inglês.

**[Baixar o APK](https://github.com/VeigaPunk/poeira-82/releases/latest)** (Android 8 ou mais novo). Abra o arquivo no celular e permita instalar desta fonte.

*Poeira 82 is a racing game that looks like 1982, for Android: carry the mail across the backlands, overtake to fill the tank and outrun the dust storm. Single player, offline, in Portuguese and English. Download the APK from the link above.*

## Como jogar

- Segure **GÁS** para acelerar e arraste o direcional para os lados. Puxar o direcional para baixo, ou o botão amarelo, freia.
- Cada ultrapassagem põe combustível no tanque. Passar raspando vale mais, e raspadas seguidas multiplicam os pontos.
- Chegue à próxima cidade antes do fim do relógio. São dez etapas, com manhã, sol forte, poeira, pôr do sol, noite e chuva.
- Batidas não quebram o carro, mas a tempestade chega mais perto.
- Teclado: setas ou A e D, espaço acelera, P pausa, L troca o idioma, T muda o filtro da TV.

## Código

HTML, CSS e JavaScript puros, sem bibliotecas nem imagens: os desenhos, as letras e os sons são feitos no código. `index.html` abre o jogo e `js/` tem os módulos. `android/` é o aplicativo, uma WebView com os arquivos deste repositório, sem nenhuma permissão.

```sh
python3 -m http.server                          # jogar no navegador
cd android && ./gradlew assembleDebug           # APK de teste (JDK 17+, Android SDK 36)
```

## Como foi feito

Feito com IA, num celular, no [OPD Code](https://veigapunk.dev): o DeepSeek V4.1 Flash escreveu a primeira versão e o Kimi K3.2 Flash cuidou da arte, da jogabilidade e da revisão.
