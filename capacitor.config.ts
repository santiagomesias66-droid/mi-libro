import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nuestrahistoria.app',
  appName: 'Nuestra Historia',
  webDir: 'cap-www',
  // La app abre el libro desde la web publicada: mismo libro y mismos datos
  // que la version web. La carpeta cap-www solo sirve de pagina de respaldo
  // si no hay internet.
  server: {
    url: 'https://mi-libro-nine.vercel.app',
    cleartext: false,
    // Si no hay internet (o la web no responde), se muestra ESTA página
    // guardada dentro de la app — en lugar del feo error del robot verde
    // de Android. Tiene botón de reintentar y se reconecta sola.
    errorPath: 'error.html',
    // Permite navegar dentro de la app (por ejemplo, el futuro inicio de
    // sesion con Google/Facebook/Microsoft).
    allowNavigation: ['*']
  },
  android: {
    backgroundColor: '#0b0416'
  }
};

export default config;
