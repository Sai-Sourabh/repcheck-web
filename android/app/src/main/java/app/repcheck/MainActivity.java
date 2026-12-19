package app.repcheck;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        CrashLog.install(this);
        // Samsung Health is compiled in only when Samsung's SDK is present; find it by name.
        try {
            registerPlugin(Class.forName("app.repcheck.SamsungHealthPlugin").asSubclass(com.getcapacitor.Plugin.class));
        } catch (Throwable ignored) {
            // Built without the Samsung SDK: Health Connect alone.
        }
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
