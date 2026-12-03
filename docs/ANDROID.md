# APK Android de teste (Capacitor)

O app Android é o **mesmo app web** (pasta `dist/`) dentro de um WebView, feito com o
[Capacitor](https://capacitorjs.com) 8.6.2. Serve para testar no celular, inclusive a câmera
da tela **Reconhecer sinais**, sem publicar na internet. Não é a versão da Play Store.

## Instalar no celular

1. Copie [`apk/SinalSaude-teste.apk`](../apk/SinalSaude-teste.apk) para o celular (cabo USB,
   Google Drive ou WhatsApp para você mesmo).
2. No celular, toque no arquivo. Se aparecer o aviso, permita **instalar apps desta fonte**
   (é um APK de teste, assinado com a chave de depuração, não vem da Play Store).
3. Abra o **SinalSaúde** → **Reconhecer sinais** → **Ligar câmera** → **Permitir** câmera.

Requisitos: Android 7.0 (API 24) ou mais novo; o reconhecimento de sinais roda melhor em
aparelhos com WebView/Chrome atualizado.

Com cabo USB e **Depuração USB** ligada, dá para instalar direto do PC:

```powershell
E:\android-dev\sdk\platform-tools\adb.exe install -r android\app\build\outputs\apk\debug\app-debug.apk
```

## Gerar o APK de novo (depois de mudar o app)

Ferramentas instaladas fora do sistema, em `E:\android-dev` (Java 21 Temurin, Android SDK 36,
cache do Gradle). Em um PowerShell, na pasta do projeto:

```powershell
$env:JAVA_HOME='E:\android-dev\jdk-21.0.13.1+2'; $env:ANDROID_HOME='E:\android-dev\sdk'; $env:GRADLE_USER_HOME='E:\android-dev\gradle-home'
npm run build:teste   # 187 sinais; "npm run build" faz a versão de 20
npx cap sync android
cd android; .\gradlew.bat assembleDebug; cd ..
```

## Privacidade e segurança no APK

- Sem servidor: o app abre os arquivos de dentro do APK (endereço interno `https://localhost`).
- A política de segurança (CSP) vai dentro do `index.html` do build, porque no APK não há
  cabeçalhos HTTP. Ela bloqueia qualquer conexão externa, inclusive as estatísticas de uso que
  o MediaPipe tenta mandar ao Google.
- A câmera é analisada em segundo plano (Worker), onde essa CSP não vale: `onlySameOrigin.ts` bloqueia ali
  qualquer pedido para fora do app.
- Permissões: `CAMERA` (só para Reconhecer sinais; pedida na hora de ligar a câmera),
  `RECORD_AUDIO` (só para "Ouvir o profissional"; pedida no toque em **Ouvir**) e
  `INTERNET` (padrão do Capacitor; o app não usa).

- Voz: "Falar a frase" usa o mecanismo de voz do Android só com vozes **já instaladas**
  (`OfflineSpeechPlugin.java`). O `<queries>` do manifesto só deixa o app achar esse mecanismo. Sem voz em
  português, instale em Configurações → Conversão de texto em voz.
- Microfone: "Ouvir o profissional" usa só o reconhecimento de voz **dentro do aparelho**
  (`OfflineListenPlugin.java`, `createOnDeviceSpeechRecognizer`, Android 12 ou mais novo). O reconhecimento
  comum do Android pode mandar o áudio para a internet e nunca é usado. Sem ele, o app avisa e a pessoa
  escreve. Se faltar o português, o app oferece o botão **Baixar o português** (quem baixa é o Android).
  O microfone desliga ao sair da tela ou do app.

## O que anotar no teste

Modelo do celular, versão do Android, **quadros por segundo** mostrados na tela de sinais,
se os avisos (luz, mãos, enquadramento) funcionam e quantos sinais o app acertou. Ver também
[docs/MANUAL_TEST.md](MANUAL_TEST.md) e [docs/SIGN_RECOGNITION.md](SIGN_RECOGNITION.md).
