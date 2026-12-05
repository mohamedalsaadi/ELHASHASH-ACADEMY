package ae.dhirwa.app;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.Arrays;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
        // VdoCipher plays through Widevine, which asks the WebView for the protected-media id. Grant it to the player
        // (and the site) only; every other request keeps Capacitor's default handling.
        bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                String host = Uri.parse(request.getOrigin().toString()).getHost();
                boolean trusted = "player.vdocipher.com".equals(host) || "dhirwa.ae".equals(host);
                if (trusted && Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID)) {
                    request.grant(new String[] { PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID });
                    return;
                }
                super.onPermissionRequest(request);
            }
        });
    }
}
