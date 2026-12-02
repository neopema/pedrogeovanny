/**
 * Configuración del editor de posts Markdown (/blog/crear y /blog/editar/:slug).
 * Nota: el archivo original secrets/blog-secret.ts estaba excluido por .gitignore
 * al importar el repositorio desde GitHub, por lo que esta contraseña mantiene
 * el mismo mecanismo de acceso actual y puede cambiarse libremente aquí.
 */
export const BLOG_EDITOR_PASS = 'pedro2026';

export const BLOG_ACCENT_PALETTE: readonly { label: string; hex: string }[] = [
  { label: 'Carmesí', hex: '#c5172e' },
  { label: 'Ámbar', hex: '#ffa55d' },
  { label: 'Solar', hex: '#eab308' },
  { label: 'Esmeralda', hex: '#17c55a' },
  { label: 'Cobalto', hex: '#2563eb' },
  { label: 'Violeta', hex: '#9333ea' },
];
