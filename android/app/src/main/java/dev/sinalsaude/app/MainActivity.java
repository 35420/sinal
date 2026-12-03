package dev.sinalsaude.app;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Antes de o WebView abrir.
        deleteOldServiceWorker();
        // Antes de EdgeToEdge, que já monta a janela: com o tema de abertura, o Android 12+
        // punha uma barra de título vazia em cima do app.
        setTheme(R.style.AppTheme_NoActionBar);
        // Tela inteira em todas as versões do Android (no 15+ já é obrigatório). O CSS do
        // app deixa livre o espaço da barra de hora/notificações e da barra de gestos.
        // O app é sempre claro: ícones escuros nas barras, mesmo com o celular no modo escuro.
        SystemBarStyle bars = SystemBarStyle.light(Color.TRANSPARENT, Color.BLACK);
        EdgeToEdge.enable(this, bars, bars);
        registerPlugin(OfflineSpeechPlugin.class);
        registerPlugin(OfflineListenPlugin.class);
        super.onCreate(savedInstanceState);
    }

    /**
     * APKs antigos guardavam uma cópia do app (service worker) que continuava abrindo a
     * versão velha depois de atualizar. No APK ela não serve para nada: tudo já está nele.
     * Apaga só essa pasta; cartão, respostas e exemplos ficam no IndexedDB, em outra pasta.
     */
    private void deleteOldServiceWorker() {
        File webView = new File(getApplicationInfo().dataDir, "app_webview");
        deleteAll(new File(webView, "Default/Service Worker"));
        deleteAll(new File(webView, "Service Worker")); // WebView antigo
    }

    private static void deleteAll(File file) {
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) deleteAll(child);
        }
        file.delete();
    }
}
