package com.louest.parts.local;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
 @Override public void onCreate(Bundle savedInstanceState) {
  registerPlugin(LocalLicensePlugin.class);
  super.onCreate(savedInstanceState);
 }
}
