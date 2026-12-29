package io.github.mashaup.lifeisframed;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Vanno registrati prima che parta la pagina
        registerPlugin(CondivisePlugin.class);
        registerPlugin(TelefonoPlugin.class);
        registerPlugin(AggiornaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
