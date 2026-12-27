package io.github.mashaup.lifeisframed;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CondivisePlugin.class); // va registrato prima che parta la pagina
        super.onCreate(savedInstanceState);
    }
}
