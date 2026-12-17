package com.nuestrahistoria.app;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* Plugin que cambia el icono del lanzador de Android entre los dos
   diseños (libro rosa / apretón de manos). Funciona con dos
   activity-alias declarados en AndroidManifest.xml: Android permite
   activar y desactivar piezas del arranque sin reinstalar la app,
   y el lanzador muestra el icono de la pieza activa. */
@CapacitorPlugin(name = "IconSwitch")
public class IconSwitchPlugin extends Plugin {

    private static final String PKG = "com.nuestrahistoria.app";

    private void setEnabled(String cls, boolean on) {
        getBridge().getContext()
                .getPackageManager()
                .setComponentEnabledSetting(
                        new ComponentName(PKG, cls),
                        on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                           : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP);
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String name = call.getString("name", "libro");
        boolean manos = "manos".equals(name);
        try {
            // 1) activar primero el icono nuevo, 2) apagar el viejo
            //    (el orden evita quedarse sin ningún lanzador activo)
            setEnabled(PKG + ".MainActivityHands", manos);
            setEnabled(PKG + ".MainActivity", !manos);
            JSObject ret = new JSObject();
            ret.put("icon", manos ? "manos" : "libro");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("No se pudo cambiar el icono: " + e.getMessage());
        }
    }
}
